import RoleDashboard from '../RoleDashboard.jsx'
import { podLeadNavigation } from './podLeadNavigation.js'

const sections = ['Overview', 'My Pod', 'Employees', 'Roster', 'Availability', 'Change Requests']

export default function PodLeadDashboard() { return <RoleDashboard role="Pod Lead" title="Pod workspace" navigation={podLeadNavigation} sections={sections} /> }
