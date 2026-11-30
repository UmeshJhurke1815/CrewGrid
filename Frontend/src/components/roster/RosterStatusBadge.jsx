const statusStyles = { draft: 'bg-amber-50 text-amber-800', published: 'bg-emerald-50 text-emerald-700', archived: 'bg-slate-200 text-slate-700' }

export default function RosterStatusBadge({ status }) {
  return <span className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${statusStyles[status] || 'bg-slate-100 text-slate-700'}`}>{status || 'Unknown'}</span>
}
