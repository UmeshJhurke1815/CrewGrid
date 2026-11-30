import { Edit3, XCircle } from 'lucide-react'
import Button from '../common/Button.jsx'
import Card from '../common/Card.jsx'
import { formatDate } from '../../utils/validation.js'
import AvailabilityStatusBadge from './AvailabilityStatusBadge.jsx'

const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export default function AvailabilityRequestList({ records, onEdit, onCancel, isCancelling }) {
  return <div className="space-y-3">{records.map((record) => <Card key={record._id} className="p-5"><div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between"><div><div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold capitalize text-ink">{record.availabilityType.replace('_', ' ')}</h3><AvailabilityStatusBadge status={record.status} /></div><p className="mt-2 text-sm text-muted">{formatDate(record.startDate)} to {formatDate(record.endDate)}{record.isFullDay === false ? ` · ${record.startTime}–${record.endTime}` : ' · Full day'}</p>{record.availabilityType === 'weekly_off' && <p className="mt-1 text-sm text-muted">Weekly off: {(record.daysOfWeek || []).map((day) => dayNames[day]).join(', ')}</p>}{record.reason && <p className="mt-2 text-sm text-slate-700">{record.reason}</p>}<p className="mt-2 text-xs text-muted">Submitted {formatDate(record.createdAt)}</p></div><div className="flex shrink-0 gap-2">{record.status === 'pending' && onEdit && <Button variant="secondary" onClick={() => onEdit(record)}><Edit3 size={16} />Edit</Button>}{!['cancelled', 'rejected'].includes(record.status) && onCancel && <Button variant="secondary" onClick={() => onCancel(record)} disabled={isCancelling}><XCircle size={16} />Cancel</Button>}</div></div></Card>)}</div>
}
