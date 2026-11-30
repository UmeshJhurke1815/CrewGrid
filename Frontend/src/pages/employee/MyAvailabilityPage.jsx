import { Plus } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import Button from '../../components/common/Button.jsx'
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx'
import PageHeader from '../../components/common/PageHeader.jsx'
import { EmptyPanel, ErrorPanel, LoadingPanel } from '../../components/common/StatePanel.jsx'
import AvailabilityForm from '../../components/employee/AvailabilityForm.jsx'
import AvailabilityRequestList from '../../components/employee/AvailabilityRequestList.jsx'
import { cancelAvailability, createAvailability, listMyAvailability, updateAvailability } from '../../services/availabilityService.js'
import EmployeeLayout from './EmployeeLayout.jsx'

export default function MyAvailabilityPage() {
  const [records, setRecords] = useState([]); const [isLoading, setIsLoading] = useState(true); const [error, setError] = useState(''); const [formMode, setFormMode] = useState(null); const [isSaving, setIsSaving] = useState(false); const [formError, setFormError] = useState(''); const [notice, setNotice] = useState(''); const [pendingCancel, setPendingCancel] = useState(null); const [isCancelling, setIsCancelling] = useState(false)
  const load = useCallback(async () => { try { setRecords(await listMyAvailability()); setError('') } catch (requestError) { setError(requestError.message) } finally { setIsLoading(false) } }, [])
  useEffect(() => { const timer = window.setTimeout(load, 0); return () => window.clearTimeout(timer) }, [load])
  const save = async (payload) => { setIsSaving(true); setFormError(''); try { const response = formMode?.record ? await updateAvailability(formMode.record._id, payload) : await createAvailability(payload); setNotice(response.message || 'Availability request saved successfully.'); setFormMode(null); await load() } catch (requestError) { setFormError(requestError.message) } finally { setIsSaving(false) } }
  const cancel = async () => { if (!pendingCancel) return; setIsCancelling(true); try { const response = await cancelAvailability(pendingCancel._id); setNotice(response.message || 'Availability request cancelled successfully.'); setPendingCancel(null); await load() } catch (requestError) { setError(requestError.message); setPendingCancel(null) } finally { setIsCancelling(false) } }
  return <EmployeeLayout title="My Availability"><PageHeader title="My Availability" description="Submit and manage your own availability. The backend derives your employee profile from the authenticated session." action={<Button onClick={() => { setFormMode({ record: null }); setFormError('') }}><Plus size={17} />Request availability</Button>} />{notice && <p className="mb-5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800" role="status">{notice}</p>}{formMode && <AvailabilityForm key={formMode.record?._id || 'create'} record={formMode.record} onCancel={() => setFormMode(null)} onSubmit={save} isSaving={isSaving} error={formError} />}{isLoading ? <LoadingPanel label="Loading your availability" /> : error ? <ErrorPanel message={error} onRetry={load} /> : records.length === 0 ? <EmptyPanel title="No availability requests" description="Create a request when you need to record availability or time away." /> : <AvailabilityRequestList records={records} onEdit={(record) => { setFormMode({ record }); setFormError('') }} onCancel={setPendingCancel} isCancelling={isCancelling} />}<ConfirmDialog open={Boolean(pendingCancel)} title="Cancel this availability request?" description="The backend will mark it as cancelled. It will remain in your request history." confirmLabel="Cancel request" isSubmitting={isCancelling} onCancel={() => setPendingCancel(null)} onConfirm={cancel} /></EmployeeLayout>
}
