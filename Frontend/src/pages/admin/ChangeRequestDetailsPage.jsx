import { useParams } from 'react-router-dom'
import ChangeRequestDetails from '../../components/changeRequests/ChangeRequestDetails.jsx'
import AdminLayout from './AdminLayout.jsx'
export default function ChangeRequestDetailsPage() { const { changeRequestId } = useParams(); return <AdminLayout title="Change request"><ChangeRequestDetails id={changeRequestId} role="admin" basePath="/admin" /></AdminLayout> }
