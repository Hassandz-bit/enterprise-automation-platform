export default function PlatformLoading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-live="polite">
      <div className="h-8 w-48 animate-pulse rounded bg-slate-200" />
      <div className="h-24 animate-pulse rounded-2xl bg-white shadow-sm" />
      <div className="h-24 animate-pulse rounded-2xl bg-white shadow-sm" />
    </div>
  );
}
