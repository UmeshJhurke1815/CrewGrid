import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Button from '../../components/common/Button.jsx'
import DataTable from '../../components/common/DataTable.jsx'
import PageHeader from '../../components/common/PageHeader.jsx'
import { EmptyPanel, ErrorPanel, LoadingPanel } from '../../components/common/StatePanel.jsx'
import CreateRosterForm from '../../components/roster/CreateRosterForm.jsx'
import RosterStatusBadge from '../../components/roster/RosterStatusBadge.jsx'
import { createRoster, listRostersByMonth } from '../../services/rosterService.js'
import AdminLayout from './AdminLayout.jsx'

const shiftPeriod = (month, year, delta) => { const date = new Date(Date.UTC(year, month - 1 + delta, 1)); return { month: date.getUTCMonth() + 1, year: date.getUTCFullYear() } }
const labelFor = (month, year) => new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(year, month - 1, 1)))

export default function RostersPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [period, setPeriod] = useState(() => { const now = new Date(); return { month: Number(searchParams.get('month')) || now.getMonth() + 1, year: Number(searchParams.get('year')) || now.getFullYear() } }); const [rosters, setRosters] = useState([]); const [isLoading, setIsLoading] = useState(true); const [error, setError] = useState(''); const [showCreate, setShowCreate] = useState(false); const [isCreating, setIsCreating] = useState(false); const [formError, setFormError] = useState(''); const [notice, setNotice] = useState('')
  const setMonth = (next) => { setPeriod(next); setSearchParams({ month: String(next.month), year: String(next.year) }) }
  const load = useCallback(async () => { try { const data = await listRostersByMonth(period.month, period.year); setRosters(data); setError('') } catch (requestError) { setError(requestError.message) } finally { setIsLoading(false) } }, [period.month, period.year])
  useEffect(() => { const timer = window.setTimeout(load, 0); return () => window.clearTimeout(timer) }, [load])
  const create = async (values) => { setIsCreating(true); setFormError(''); try { const response = await createRoster(values); setNotice(response.message || 'Roster created successfully.'); setShowCreate(false); setMonth({ month: values.month, year: values.year }); if (values.month === period.month && values.year === period.year) await load() } catch (requestError) { setFormError(requestError.message) } finally { setIsCreating(false) } }
  return <AdminLayout title="Rosters"><PageHeader title="Monthly rosters" description="Create and manage versioned monthly rosters. A new roster begins as a draft; generating entries is a separate Engine 1 action." action={<Button onClick={() => { setShowCreate(true); setFormError('') }}><Plus size={17} />Create roster</Button>} />{notice && <p className="mb-5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800" role="status">{notice}</p>}{showCreate && <CreateRosterForm month={period.month} year={period.year} onCancel={() => setShowCreate(false)} onCreate={create} isSaving={isCreating} error={formError} />}<div className="mb-5 flex items-center justify-between rounded-card border border-border bg-surface p-3 shadow-card"><Button variant="secondary" onClick={() => setMonth(shiftPeriod(period.month, period.year, -1))} aria-label="Previous month"><ChevronLeft size={18} /></Button><h3 className="font-semibold">{labelFor(period.month, period.year)}</h3><Button variant="secondary" onClick={() => setMonth(shiftPeriod(period.month, period.year, 1))} aria-label="Next month"><ChevronRight size={18} /></Button></div>{isLoading ? <LoadingPanel label="Loading monthly rosters" /> : error ? <ErrorPanel message={error} onRetry={load} /> : rosters.length === 0 ? <EmptyPanel title="No rosters for this month" description="Create a draft roster for this period to begin scheduling." /> : <DataTable columns={['Roster', 'Version', 'Status', 'Revision', 'Created by', '']} rows={rosters} renderRow={(roster) => <tr key={roster._id}><td className="px-5 py-4 font-medium text-ink">{roster.rosterName}</td><td className="px-5 py-4">v{roster.version}</td><td className="px-5 py-4"><RosterStatusBadge status={roster.status} /></td><td className="px-5 py-4">{roster.revision}</td><td className="px-5 py-4">{roster.generatedBy?.name || 'Unavailable'}</td><td className="px-5 py-4"><Link className="font-semibold text-brand-600 hover:underline" to={`/admin/rosters/${roster._id}`}>Open</Link></td></tr>} />}</AdminLayout>
}
