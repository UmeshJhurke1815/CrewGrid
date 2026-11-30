import { useParams } from 'react-router-dom'
import ReplacementPlanDetails from '../../components/changeRequests/ReplacementPlanDetails.jsx'
import AdminLayout from './AdminLayout.jsx'
export default function ReplacementPlanDetailsPage() { const { planId } = useParams(); return <AdminLayout title="Replacement plan"><ReplacementPlanDetails id={planId} role="admin" basePath="/admin" /></AdminLayout> }
