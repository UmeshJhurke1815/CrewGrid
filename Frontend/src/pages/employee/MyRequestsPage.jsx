import { useCallback, useEffect, useState } from 'react'
import PageHeader from '../../components/common/PageHeader.jsx'
import { EmptyPanel, ErrorPanel, LoadingPanel } from '../../components/common/StatePanel.jsx'
import AvailabilityRequestList from '../../components/employee/AvailabilityRequestList.jsx'
import { listMyAvailability } from '../../services/availabilityService.js'
import EmployeeLayout from './EmployeeLayout.jsx'

export default function MyRequestsPage() {
  const [records, setRecords] = useState([]); const [isLoading, setIsLoading] = useState(true); const [error, setError] = useState('')
  const load = useCallback(async () => { try { setRecords(await listMyAvailability()); setError('') } catch (requestError) { setError(requestError.message) } finally { setIsLoading(false) } }, [])
  useEffect(() => { const timer = window.setTimeout(load, 0); return () => window.clearTimeout(timer) }, [load])
  return <EmployeeLayout title="My Requests"><PageHeader title="My Requests" description="This history uses the same backend-scoped availability records as My Availability. Status is returned by the backend." />{isLoading ? <LoadingPanel label="Loading your request history" /> : error ? <ErrorPanel message={error} onRetry={load} /> : records.length === 0 ? <EmptyPanel title="No request history" description="Availability requests you submit will appear here." /> : <AvailabilityRequestList records={records} />}</EmployeeLayout>
}
