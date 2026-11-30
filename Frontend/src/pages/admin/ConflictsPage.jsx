import { AlertTriangle, RefreshCw } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import Button from '../../components/common/Button.jsx'
import Card from '../../components/common/Card.jsx'
import PageHeader from '../../components/common/PageHeader.jsx'
import { EmptyPanel, ErrorPanel, LoadingPanel } from '../../components/common/StatePanel.jsx'
import Pagination, { pageSlice } from '../../components/common/Pagination.jsx'
import { listRosterConflicts } from '../../services/configurationService.js'
import { formatDate } from '../../utils/validation.js'
import AdminLayout from './AdminLayout.jsx'

const severityStyle = { critical: 'bg-red-100 text-red-800', high: 'bg-orange-100 text-orange-800', medium: 'bg-amber-100 text-amber-800', low: 'bg-slate-100 text-slate-700' }
const label = (value) => String(value || 'unknown').replaceAll('_', ' ')
const nameOf = (value, field) => value && typeof value === 'object' ? value[field] || 'Not available' : 'Not available'

export default function ConflictsPage() {
  const [conflicts, setConflicts] = useState([]); const [isLoading, setIsLoading] = useState(true); const [error, setError] = useState(''); const [page, setPage] = useState(1)
  const load = useCallback(async () => { setIsLoading(true); try { const data = await listRosterConflicts(); if (!Array.isArray(data)) throw new Error('The server returned an invalid conflict list.'); setConflicts(data); setPage(1); setError('') } catch (requestError) { setError(requestError.message || 'Roster conflicts could not be loaded.') } finally { setIsLoading(false) } }, [])
  useEffect(() => { const timer = window.setTimeout(load, 0); return () => window.clearTimeout(timer) }, [load])
  return <AdminLayout title="Roster conflicts"><PageHeader title="Roster conflicts" description="Hard constraints must be resolved before publishing. Soft-constraint issues remain visible so operations can make an informed decision." action={<Button variant="secondary" onClick={load} disabled={isLoading}><RefreshCw size={17} />Refresh</Button>} />{isLoading ? <LoadingPanel label="Loading roster conflicts" /> : error ? <ErrorPanel message={error} onRetry={load} /> : conflicts.length === 0 ? <EmptyPanel title="No roster conflicts" description="No persisted coverage, availability, overlap, capacity, or preference issues were returned." /> : <><div className="space-y-4">{pageSlice(conflicts, page).map((conflict) => <Card key={conflict._id} className={conflict.constraintType === 'hard' ? 'border-red-200' : ''}><div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between"><div><div className="flex flex-wrap items-center gap-2"><AlertTriangle size={18} className={conflict.constraintType === 'hard' ? 'text-red-700' : 'text-amber-700'} /><h2 className="font-semibold capitalize">{label(conflict.conflictType)}</h2><span className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${severityStyle[conflict.severity] || severityStyle.low}`}>{conflict.severity}</span><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold capitalize text-slate-700">{conflict.constraintType} constraint</span><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs capitalize text-slate-700">{label(conflict.status)}</span></div><p className="mt-3 text-sm text-slate-700">{conflict.description}</p>{conflict.suggestedResolution && <p className="mt-2 text-sm text-muted"><span className="font-semibold text-ink">Suggested resolution:</span> {conflict.suggestedResolution}</p>}</div><dl className="grid shrink-0 grid-cols-2 gap-x-5 gap-y-2 text-sm sm:block"><div><dt className="text-muted">Date</dt><dd className="font-medium">{formatDate(conflict.conflictDate)}</dd></div><div><dt className="text-muted">Brand / process</dt><dd className="font-medium">{nameOf(conflict.brandId, 'brandName')} / {nameOf(conflict.processId, 'processName')}</dd></div><div><dt className="text-muted">Employee</dt><dd className="font-medium">{nameOf(conflict.employeeId, 'fullName')}</dd></div></dl></div></Card>)}</div><Pagination page={page} totalItems={conflicts.length} onPageChange={setPage} /></>}</AdminLayout>
}
