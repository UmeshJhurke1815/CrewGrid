import { useParams } from 'react-router-dom'
import ChangeRequestDetails from '../../components/changeRequests/ChangeRequestDetails.jsx'
import EmployeeLayout from './EmployeeLayout.jsx'
export default function ChangeRequestDetailsPage() { const { changeRequestId } = useParams(); return <EmployeeLayout title="Change Request"><ChangeRequestDetails id={changeRequestId} role="employee" basePath="/employee" /></EmployeeLayout> }
