import { Check, RefreshCw, X } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import AvailabilityStatusBadge from '../../components/employee/AvailabilityStatusBadge.jsx'
import Button from '../../components/common/Button.jsx'
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx'
import DataTable from '../../components/common/DataTable.jsx'
import PageHeader from '../../components/common/PageHeader.jsx'
import { EmptyPanel, ErrorPanel, LoadingPanel } from '../../components/common/StatePanel.jsx'
import { approveAvailability, listAvailability, rejectAvailability } from '../../services/availabilityService.js'
import { formatDate } from '../../utils/validation.js'
import AdminLayout from './AdminLayout.jsx'

const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const typeLabel = (type) => String(type || 'unknown').replaceAll('_', ' ')
const employeeName = (employee) => employee && typeof employee === 'object'
  ? `${employee.fullName || 'Unknown employee'}${employee.employeeCode ? ` (${employee.employeeCode})` : ''}`
  : 'Employee unavailable'
const dateRange = (record) => `${formatDate(record.startDate)} to ${formatDate(record.endDate)}`

export default function AvailabilityApprovalsPage() {
  const [records, setRecords] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [decision, setDecision] = useState(null)
  const [isDeciding, setIsDeciding] = useState(false)

  const load = useCallback(async () => {
    setIsLoading(true)
    try {
      const data = await listAvailability()
      if (!Array.isArray(data)) throw new Error('The server returned an invalid availability list.')
      setRecords(data)
      setError('')
    } catch (requestError) {
      setError(requestError.message || 'Availability requests could not be loaded.')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => { const timer = window.setTimeout(load, 0); return () => window.clearTimeout(timer) }, [load])

  const submitDecision = async () => {
    if (!decision) return
    setIsDeciding(true)
    setNotice('')
    try {
      const response = decision.kind === 'approve'
        ? await approveAvailability(decision.record._id)
        : await rejectAvailability(decision.record._id)
      setNotice(response.message || `Availability request ${decision.kind === 'approve' ? 'approved' : 'rejected'} successfully.`)
      setDecision(null)
      await load()
    } catch (requestError) {
      setError(requestError.message || 'The availability request could not be updated.')
      setDecision(null)
    } finally {
      setIsDeciding(false)
    }
  }

  const pending = records.filter((record) => record.status === 'pending')
  const previous = records.filter((record) => record.status !== 'pending')
  const rows = [...pending, ...previous]
  const isApproval = decision?.kind === 'approve'

  return <AdminLayout title="Availability approvals">
    <PageHeader
      title="Availability approvals"
      description="Review employee leave, unavailability, comp-off, and weekly-off requests. Approval immediately activates the request and checks affected roster entries for controlled Engine 2 change requests."
      action={<Button variant="secondary" onClick={load} disabled={isLoading}><RefreshCw size={17} />Refresh</Button>}
    />
    {notice && <p className="mb-5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800" role="status">{notice}</p>}
    {!isLoading && !error && <p className="mb-5 text-sm text-muted"><span className="font-semibold text-ink">{pending.length}</span> pending {pending.length === 1 ? 'request' : 'requests'} requiring a decision.</p>}
    {isLoading ? <LoadingPanel label="Loading availability requests" /> : error ? <ErrorPanel message={error} onRetry={load} /> : rows.length === 0 ? <EmptyPanel title="No availability requests" description="Employee availability requests will appear here for approval or rejection." /> : <DataTable
      columns={['Employee', 'Request', 'Dates', 'Details', 'Status', '']}
      rows={rows}
      renderRow={(record) => <tr key={record._id} className={record.status === 'pending' ? 'bg-amber-50/30' : ''}>
        <td className="px-5 py-4 font-medium">{employeeName(record.employeeId)}</td>
        <td className="px-5 py-4 capitalize">{typeLabel(record.availabilityType)}</td>
        <td className="whitespace-nowrap px-5 py-4">{dateRange(record)}</td>
        <td className="max-w-xs px-5 py-4 text-sm text-muted"><p>{record.isFullDay === false ? `${record.startTime}–${record.endTime}` : 'Full day'}</p>{record.availabilityType === 'weekly_off' && <p className="mt-1">Weekly off: {(record.daysOfWeek || []).map((day) => dayNames[day]).join(', ')}</p>}{record.reason && <p className="mt-1 text-slate-700">{record.reason}</p>}</td>
        <td className="px-5 py-4"><AvailabilityStatusBadge status={record.status} /></td>
        <td className="px-5 py-4">{record.status === 'pending' && <div className="flex gap-2"><Button className="px-3 py-2" onClick={() => setDecision({ kind: 'approve', record })}><Check size={16} />Approve</Button><Button className="border-red-200 px-3 py-2 text-red-700 hover:bg-red-50" variant="secondary" onClick={() => setDecision({ kind: 'reject', record })}><X size={16} />Reject</Button></div>}</td>
      </tr>}
    />}
    <ConfirmDialog
      open={Boolean(decision)}
      title={isApproval ? 'Approve this availability request?' : 'Reject this availability request?'}
      description={isApproval ? 'Approval makes the request active. Any affected roster entries are sent to the Engine 2 change-request workflow.' : 'The employee request will be marked rejected and will not block roster allocation.'}
      confirmLabel={isApproval ? 'Approve request' : 'Reject request'}
      isSubmitting={isDeciding}
      onCancel={() => setDecision(null)}
      onConfirm={submitDecision}
    />
  </AdminLayout>
}
