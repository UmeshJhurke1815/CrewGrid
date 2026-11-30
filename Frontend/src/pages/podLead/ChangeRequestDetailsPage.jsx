import { useParams } from 'react-router-dom'
import ChangeRequestDetails from '../../components/changeRequests/ChangeRequestDetails.jsx'
import PodLeadLayout from './PodLeadLayout.jsx'
export default function ChangeRequestDetailsPage() { const { changeRequestId } = useParams(); return <PodLeadLayout title="Change request"><ChangeRequestDetails id={changeRequestId} role="pod_lead" basePath="/pod-lead" /></PodLeadLayout> }
