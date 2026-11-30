import { ArrowRight, Play } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Button from '../common/Button.jsx'
import Card from '../common/Card.jsx'
import ConfirmDialog from '../common/ConfirmDialog.jsx'
import PageHeader from '../common/PageHeader.jsx'
import { EmptyPanel, ErrorPanel, LoadingPanel } from '../common/StatePanel.jsx'
import { listChangeRequests, processChangeRequest } from '../../services/changeRequestService.js'
import { formatDate } from '../../utils/validation.js'
import { RequestStatusBadge } from './StatusBadge.jsx'

const canProcess = (role) => role === 'admin' || role === 'pod_lead'

export default function ChangeRequestWorkspace({ role, basePath }) {
  const [requests, setRequests] = useState([]); const [isLoading, setIsLoading] = useState(true); const [error, setError] = useState(''); const [notice, setNotice] = useState(''); const [pending, setPending] = useState(null); const [isProcessing, setIsProcessing] = useState(false)
  const load = useCallback(async () => { try { setRequests(await listChangeRequests()); setError('') } catch (requestError) { setError(requestError.message) } finally { setIsLoading(false) } }, [])
  useEffect(() => { const timer = window.setTimeout(load, 0); return () => window.clearTimeout(timer) }, [load])
  const process = async () => { if (!pending) return; setIsProcessing(true); try { const result = await processChangeRequest(pending._id); setNotice(result.message || 'Change request processed.'); setPending(null); await load() } catch (requestError) { setError(requestError.message); setPending(null) } finally { setIsProcessing(false) } }
  return <><PageHeader title="Change Requests" description="Requests and replacement plans are created by the backend availability workflow. The records below are already limited to your authorized scope." />{notice && <p className="mb-5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800" role="status">{notice}</p>}{isLoading ? <LoadingPanel label="Loading change requests" /> : error && !requests.length ? <ErrorPanel message={error} onRetry={load} /> : requests.length === 0 ? <EmptyPanel title="No change requests" description="The backend has not returned any Engine 2 requests in your permitted scope." /> : <div className="space-y-3">{error && <ErrorPanel message={error} onRetry={load} />}{requests.map((request) => <Card key={request._id}><div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between"><div><div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold capitalize">{String(request.changeType).replaceAll('_', ' ')}</h3><RequestStatusBadge status={request.status} /></div><p className="mt-2 text-sm text-muted">{request.reason}</p><p className="mt-2 text-xs text-muted">Created {formatDate(request.createdAt)} · {request.affectedEntryIds?.length || 0} affected roster entr{request.affectedEntryIds?.length === 1 ? 'y' : 'ies'}</p>{request.failureReason && <p className="mt-2 text-sm text-red-700">{request.failureReason}</p>}</div><div className="flex shrink-0 flex-wrap gap-2"><Link className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-semibold text-ink hover:bg-slate-50" to={`${basePath}/change-requests/${request._id}`}>Details <ArrowRight size={16} /></Link>{canProcess(role) && request.status === 'pending' && <Button variant="secondary" onClick={() => setPending(request)}><Play size={16} />Generate plans</Button>}</div></div></Card>)}</div>}<ConfirmDialog open={Boolean(pending)} title="Generate replacement plans?" description="The backend will evaluate eligible candidates and create plans only if it can produce complete valid replacements." confirmLabel="Generate plans" isSubmitting={isProcessing} onCancel={() => setPending(null)} onConfirm={process} /></>
}
