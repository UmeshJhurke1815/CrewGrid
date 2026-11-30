import { useState } from 'react'
import Button from '../common/Button.jsx'
import Card from '../common/Card.jsx'
import Field from '../common/Field.jsx'

const months = Array.from({ length: 12 }, (_, index) => ({ value: index + 1, label: new Intl.DateTimeFormat(undefined, { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, index, 1)))}))
const inputClass = 'mt-2 w-full rounded-lg border border-border bg-white px-3 py-2.5 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20'

export default function CreateRosterForm({ month, year, onCancel, onCreate, isSaving, error }) {
  const [values, setValues] = useState({ rosterName: '', month: String(month), year: String(year) })
  const submit = (event) => { event.preventDefault(); const nextMonth = Number(values.month); const nextYear = Number(values.year); if (!values.rosterName.trim() || !Number.isInteger(nextMonth) || nextMonth < 1 || nextMonth > 12 || !Number.isInteger(nextYear) || nextYear < 2000) return; onCreate({ rosterName: values.rosterName.trim(), month: nextMonth, year: nextYear }) }
  return <Card className="mb-6"><div className="flex items-center justify-between gap-4"><div><h3 className="text-lg font-semibold">Create monthly roster</h3><p className="mt-1 text-sm text-muted">Creation makes a draft roster only. Generate entries separately with Engine 1.</p></div><Button variant="secondary" onClick={onCancel}>Cancel</Button></div><form onSubmit={submit} className="mt-5 grid gap-5 md:grid-cols-3"><Field label="Roster name"><input className={inputClass} value={values.rosterName} onChange={(event) => setValues({ ...values, rosterName: event.target.value })} required disabled={isSaving} /></Field><Field label="Month"><select className={inputClass} value={values.month} onChange={(event) => setValues({ ...values, month: event.target.value })} disabled={isSaving}>{months.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></Field><Field label="Year"><input className={inputClass} type="number" min="2000" step="1" value={values.year} onChange={(event) => setValues({ ...values, year: event.target.value })} required disabled={isSaving} /></Field>{error && <p className="md:col-span-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700" role="alert">{error}</p>}<div className="md:col-span-3"><Button type="submit" disabled={isSaving}>{isSaving ? 'Creating...' : 'Create draft roster'}</Button></div></form></Card>
}
