import { ChevronLeft, ChevronRight } from 'lucide-react'
import Button from '../common/Button.jsx'
import RosterEntryCard from './RosterEntryCard.jsx'

const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const dateKey = (value) => new Date(value).toISOString().slice(0, 10)
const getMonthLabel = (year, month) => new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(year, month - 1, 1)))

export default function RosterCalendar({ year, month, entries, onSelectEntry, onPreviousMonth, onNextMonth }) {
  const firstDay = new Date(Date.UTC(year, month - 1, 1)).getUTCDay()
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const entryByDate = entries.reduce((groups, entry) => { const key = dateKey(entry.workDate); groups[key] = [...(groups[key] || []), entry]; return groups }, {})
  const cells = Array.from({ length: Math.ceil((firstDay + daysInMonth) / 7) * 7 }, (_, index) => index - firstDay + 1)
  return <section><div className="mb-4 flex items-center justify-between gap-3"><Button variant="secondary" onClick={onPreviousMonth} aria-label="Previous month"><ChevronLeft size={18} /></Button><h3 className="font-semibold text-ink">{getMonthLabel(year, month)}</h3><Button variant="secondary" onClick={onNextMonth} aria-label="Next month"><ChevronRight size={18} /></Button></div><div className="overflow-x-auto rounded-card border border-border bg-surface shadow-card"><div className="min-w-[720px]"><div className="grid grid-cols-7 border-b border-border bg-slate-50">{weekdays.map((day) => <div key={day} className="px-3 py-2.5 text-center text-xs font-semibold uppercase tracking-wide text-muted">{day}</div>)}</div><div className="grid grid-cols-7">{cells.map((day, index) => { const key = day > 0 && day <= daysInMonth ? `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}` : `blank-${index}`; const entriesForDay = entryByDate[key] || []; return <div key={key} className={`min-h-32 border-b border-r border-border p-2 ${day <= 0 || day > daysInMonth ? 'bg-slate-50/70' : ''}`}><span className="text-xs font-semibold text-muted">{day > 0 && day <= daysInMonth ? day : ''}</span><div className="mt-1.5 space-y-1">{entriesForDay.map((entry) => <RosterEntryCard key={entry._id} entry={entry} onSelect={onSelectEntry} />)}</div></div> })}</div></div></div></section>
}
