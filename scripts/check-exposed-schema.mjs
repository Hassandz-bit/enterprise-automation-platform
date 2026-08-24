import { readdir, readFile } from "node:fs/promises";
import { join, relative, resolve } from "node:path";
import process from "node:process";

const root = resolve(new URL("..", import.meta.url).pathname);
const migrationsRoot = join(root, "supabase", "migrations");
const configPath = join(root, "supabase", "config.toml");

function stripSqlComments(sql) {
  return sql.replace(/--[^\n]*/g, "");
}

function parseExposedSchemas(config) {
  const match = config.match(/^schemas\s*=\s*\[([^\]]*)\]/m);
  if (!match) {
    throw new Error("supabase/config.toml must declare [api].schemas");
  }

  return [...match[1].matchAll(/"([a-zA-Z_][a-zA-Z0-9_]*)"/g)].map(
    ([, schema]) => schema,
  );
}

async function collectSqlFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const entryPath = join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await collectSqlFiles(entryPath)));
    } else if (entry.isFile() && entry.name.endsWith(".sql")) {
      files.push(entryPath);
    }
  }

  return files.sort();
}

const config = await readFile(configPath, "utf8");
const exposedSchemas = new Set(parseExposedSchemas(config));
const sqlFiles = await collectSqlFiles(migrationsRoot);
const combinedSql = stripSqlComments(
  await Promise.all(sqlFiles.map((file) => readFile(file, "utf8"))).then((parts) =>
    parts.join("\n"),
  ),
);

const tableMatches = [
  ...combinedSql.matchAll(
    /create\s+table\s+(?:if\s+not\s+exists\s+)?((?:[a-zA-Z_][a-zA-Z0-9_]*))\.([a-zA-Z_][a-zA-Z0-9_]*)/gi,
  ),
];
const tables = [...new Set(tableMatches.map(([, schema, table]) => `${schema}.${table}`))]
  .filter((qualifiedName) => exposedSchemas.has(qualifiedName.split(".")[0].toLowerCase()))
  .sort();

if (tables.length === 0) {
  console.error("Security check failed: no tables were discovered in exposed schemas.");
  process.exit(1);
}

const failures = [];
for (const qualifiedName of tables) {
  const [schema, table] = qualifiedName.split(".");
  const qualifiedPattern = `${schema}\\.${table}`;

  if (
    !new RegExp(
      `alter\\s+table\\s+${qualifiedPattern}\\s+enable\\s+row\\s+level\\s+security`,
      "i",
    ).test(combinedSql)
  ) {
    failures.push(`${qualifiedName}: missing ENABLE ROW LEVEL SECURITY`);
  }

  if (
    !new RegExp(
      `alter\\s+table\\s+${qualifiedPattern}\\s+force\\s+row\\s+level\\s+security`,
      "i",
    ).test(combinedSql)
  ) {
    failures.push(`${qualifiedName}: missing FORCE ROW LEVEL SECURITY`);
  }

  if (
    !new RegExp(
      `create\\s+policy\\s+[a-zA-Z_][a-zA-Z0-9_]*\\s+on\\s+${qualifiedPattern}`,
      "i",
    ).test(combinedSql)
  ) {
    failures.push(`${qualifiedName}: missing explicit RLS policy`);
  }

  if (
    !new RegExp(
      `revoke\\s+all\\s+on\\s+table\\s+${qualifiedPattern}\\s+from\\s+anon\\s*,\\s*authenticated`,
      "i",
    ).test(combinedSql)
  ) {
    failures.push(`${qualifiedName}: missing REVOKE ALL from anon, authenticated`);
  }

  if (
    new RegExp(
      `grant\\s+[^;]*\\s+on\\s+table\\s+${qualifiedPattern}\\s+to\\s+anon`,
      "i",
    ).test(combinedSql)
  ) {
    failures.push(`${qualifiedName}: anonymous grant is not allowed by the Phase 0 contract`);
  }
}

if (failures.length > 0) {
  console.error("Exposed-schema security check failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log(
  `Exposed-schema security check passed for ${tables.length} table(s): ${tables.join(", ")}`,
);
console.log(
  `Scanned ${sqlFiles.length} SQL migration file(s) under ${relative(root, migrationsRoot)}.`,
);
