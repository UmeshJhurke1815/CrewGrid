import { X } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import Button from '../../components/common/Button.jsx'
import Card from '../../components/common/Card.jsx'
import PageHeader from '../../components/common/PageHeader.jsx'
import { EmptyPanel, ErrorPanel, LoadingPanel } from '../../components/common/StatePanel.jsx'
import RosterCalendar from '../../components/roster/RosterCalendar.jsx'
import { getMyRosterEntry, listMyRosterEntries } from '../../services/employeeRosterService.js'
import { formatDate } from '../../utils/validation.js'
import EmployeeLayout from './EmployeeLayout.jsx'

const nameOf = (value, name, code) => typeof value === 'object' ? `${value[name]} (${value[code]})` : 'Unavailable'
const shiftPeriod = (month, year, delta) => { const date = new Date(Date.UTC(year, month - 1 + delta, 1)); return { month: date.getUTCMonth() + 1, year: date.getUTCFullYear() } }

export default function MySchedulePage() {
  const [entries, setEntries] = useState([]); const [isLoading, setIsLoading] = useState(true); const [error, setError] = useState(''); const [selected, setSelected] = useState(null); const [isEntryLoading, setIsEntryLoading] = useState(false); const [period, setPeriod] = useState(() => { const now = new Date(); return { month: now.getMonth() + 1, year: now.getFullYear() } })
  const load = useCallback(async () => { try { setEntries(await listMyRosterEntries()); setError('') } catch (requestError) { setError(requestError.message) } finally { setIsLoading(false) } }, [])
  useEffect(() => { const timer = window.setTimeout(load, 0); return () => window.clearTimeout(timer) }, [load])
  const select = async (entry) => { setIsEntryLoading(true); try { setSelected(await getMyRosterEntry(entry._id)); setError('') } catch (requestError) { setError(requestError.message) } finally { setIsEntryLoading(false) } }
  return <EmployeeLayout title="My Schedule"><PageHeader title="My Schedule" description="Roster entries are retrieved from the backend without sending an employee ID. The backend returns only entries you are authorized to view." />{isLoading ? <LoadingPanel label="Loading your schedule" /> : error && !entries.length ? <ErrorPanel message={error} onRetry={load} /> : entries.length === 0 ? <EmptyPanel title="No roster entries" description="No personal roster entries were returned for your account." /> : <><RosterCalendar year={period.year} month={period.month} entries={entries} onSelectEntry={select} onPreviousMonth={() => setPeriod(shiftPeriod(period.month, period.year, -1))} onNextMonth={() => setPeriod(shiftPeriod(period.month, period.year, 1))} />{isEntryLoading && <p className="mt-5 text-sm text-muted">Loading entry details...</p>}{error && <p className="mt-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}{selected && <Card className="mt-5"><div className="flex items-start justify-between gap-4"><div><h2 className="text-lg font-semibold">{selected.shiftName}</h2><p className="mt-1 text-sm text-muted">{formatDate(selected.workDate)} · {selected.startTime}–{selected.endTime}</p></div><Button variant="secondary" onClick={() => setSelected(null)} aria-label="Close entry details"><X size={17} /></Button></div><dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2"><div><dt className="text-muted">Brand</dt><dd className="mt-1 font-medium">{nameOf(selected.brandId, 'brandName', 'brandCode')}</dd></div><div><dt className="text-muted">Process</dt><dd className="mt-1 font-medium">{nameOf(selected.processId, 'processName', 'processCode')}</dd></div><div><dt className="text-muted">Allocation type</dt><dd className="mt-1 font-medium capitalize">{selected.allocationType}</dd></div><div><dt className="text-muted">Status</dt><dd className={`mt-1 font-medium capitalize ${selected.status === 'cancelled' ? 'text-slate-500 line-through' : ''}`}>{selected.status}</dd></div>{selected.notes && <div className="sm:col-span-2"><dt className="text-muted">Notes</dt><dd className="mt-1 font-medium">{selected.notes}</dd></div>}</dl></Card>}</>}</EmployeeLayout>
}
