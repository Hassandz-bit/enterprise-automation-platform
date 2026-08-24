const publicEnvNames = {
  url: "NEXT_PUBLIC_SUPABASE_URL",
  publishableKey: "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
} as const;

export function getSupabasePublicEnv() {
  const url = process.env[publicEnvNames.url];
  const publishableKey = process.env[publicEnvNames.publishableKey];

  if (!url || !publishableKey) {
    throw new Error(
      `Missing Supabase public environment variables: ${Object.values(publicEnvNames).join(", ")}`,
    );
  }

  return { url, publishableKey };
}
