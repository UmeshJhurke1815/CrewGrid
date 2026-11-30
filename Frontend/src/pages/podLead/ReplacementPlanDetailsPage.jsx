import { useParams } from 'react-router-dom'
import ReplacementPlanDetails from '../../components/changeRequests/ReplacementPlanDetails.jsx'
import PodLeadLayout from './PodLeadLayout.jsx'
export default function ReplacementPlanDetailsPage() { const { planId } = useParams(); return <PodLeadLayout title="Replacement plan"><ReplacementPlanDetails id={planId} role="pod_lead" basePath="/pod-lead" /></PodLeadLayout> }
