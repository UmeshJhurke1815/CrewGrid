import { useParams } from 'react-router-dom'
import ReplacementPlanDetails from '../../components/changeRequests/ReplacementPlanDetails.jsx'
import EmployeeLayout from './EmployeeLayout.jsx'
export default function ReplacementPlanDetailsPage() { const { planId } = useParams(); return <EmployeeLayout title="Replacement Plan"><ReplacementPlanDetails id={planId} role="employee" basePath="/employee" /></EmployeeLayout> }
