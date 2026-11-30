const nameOf = (value, name, code) => typeof value === 'object' ? `${value[name]} (${value[code]})` : 'Unavailable'

export default function RosterEntryCard({ entry, onSelect }) {
  const isCancelled = entry.status === 'cancelled'
  return <button onClick={() => onSelect(entry)} className={`w-full rounded-md border p-2 text-left text-xs transition ${isCancelled ? 'border-slate-200 bg-slate-100 text-slate-500 line-through' : 'border-brand-100 bg-brand-50 text-slate-700 hover:border-brand-500'}`}><span className="block font-semibold">{entry.startTime}–{entry.endTime}</span><span className="mt-0.5 block truncate">{nameOf(entry.employeeId, 'fullName', 'employeeCode')}</span><span className="block truncate">{nameOf(entry.brandId, 'brandName', 'brandCode')}</span><span className="block truncate">{entry.shiftName}</span></button>
}
