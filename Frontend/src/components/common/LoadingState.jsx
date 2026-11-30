export default function LoadingState({ label = 'Loading' }) {
  return <div className="flex items-center gap-3 p-6 text-sm text-muted"><span className="size-4 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" />{label}…</div>
}
