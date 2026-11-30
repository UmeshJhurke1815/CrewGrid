export default function Button({ className = '', variant = 'primary', ...props }) {
  const variants = { primary: 'bg-brand-600 text-white hover:bg-brand-500 focus-visible:ring-brand-500', secondary: 'border border-border bg-white text-ink hover:bg-slate-50 focus-visible:ring-slate-400' }
  return <button className={`rounded-lg px-4 py-2.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${className}`} {...props} />
}
