export default function Field({ label, hint, error, children }) {
  return <label className="block text-sm font-medium text-ink"><span>{label}</span>{children}{hint && <span className="mt-1 block text-xs font-normal leading-5 text-muted">{hint}</span>}{error && <span className="mt-1 block text-xs font-medium text-red-700">{error}</span>}</label>
}
