import { Navigate, Route, Routes } from 'react-router-dom'
import LoginPage from '../pages/auth/LoginPage.jsx'
import AdminDashboard from '../pages/admin/AdminDashboard.jsx'
import BrandsPage from '../pages/admin/BrandsPage.jsx'
import ProcessesPage from '../pages/admin/ProcessesPage.jsx'
import PodsPage from '../pages/admin/PodsPage.jsx'
import EmployeesPage from '../pages/admin/EmployeesPage.jsx'
import AssignmentsPage from '../pages/admin/AssignmentsPage.jsx'
import SchedulingRulesPage from '../pages/admin/SchedulingRulesPage.jsx'
import ConflictsPage from '../pages/admin/ConflictsPage.jsx'
import RostersPage from '../pages/admin/RostersPage.jsx'
import RosterDetailsPage from '../pages/admin/RosterDetailsPage.jsx'
import PodLeadDashboard from '../pages/podLead/PodLeadDashboard.jsx'
import PodLeadChangeRequestsPage from '../pages/podLead/ChangeRequestsPage.jsx'
import PodLeadChangeRequestDetailsPage from '../pages/podLead/ChangeRequestDetailsPage.jsx'
import PodLeadReplacementPlanDetailsPage from '../pages/podLead/ReplacementPlanDetailsPage.jsx'
import EmployeeDashboard from '../pages/employee/EmployeeDashboard.jsx'
import MySchedulePage from '../pages/employee/MySchedulePage.jsx'
import MyAvailabilityPage from '../pages/employee/MyAvailabilityPage.jsx'
import MyRequestsPage from '../pages/employee/MyRequestsPage.jsx'
import EmployeeChangeRequestsPage from '../pages/employee/ChangeRequestsPage.jsx'
import EmployeeChangeRequestDetailsPage from '../pages/employee/ChangeRequestDetailsPage.jsx'
import EmployeeReplacementPlanDetailsPage from '../pages/employee/ReplacementPlanDetailsPage.jsx'
import ChangeRequestsPage from '../pages/admin/ChangeRequestsPage.jsx'
import ChangeRequestDetailsPage from '../pages/admin/ChangeRequestDetailsPage.jsx'
import ReplacementPlanDetailsPage from '../pages/admin/ReplacementPlanDetailsPage.jsx'
import AvailabilityApprovalsPage from '../pages/admin/AvailabilityApprovalsPage.jsx'
import ProtectedRoute from './ProtectedRoute.jsx'

export default function AppRoutes() {
  return <Routes>
    <Route path="/login" element={<LoginPage />} />
    <Route path="/admin" element={<ProtectedRoute allowedRoles={['admin']}><AdminDashboard /></ProtectedRoute>} />
    <Route path="/admin/brands" element={<ProtectedRoute allowedRoles={['admin']}><BrandsPage /></ProtectedRoute>} />
    <Route path="/admin/processes" element={<ProtectedRoute allowedRoles={['admin']}><ProcessesPage /></ProtectedRoute>} />
    <Route path="/admin/pods" element={<ProtectedRoute allowedRoles={['admin']}><PodsPage /></ProtectedRoute>} />
    <Route path="/admin/employees" element={<ProtectedRoute allowedRoles={['admin']}><EmployeesPage /></ProtectedRoute>} />
    <Route path="/admin/assignments" element={<ProtectedRoute allowedRoles={['admin']}><AssignmentsPage /></ProtectedRoute>} />
    <Route path="/admin/scheduling-rules" element={<ProtectedRoute allowedRoles={['admin']}><SchedulingRulesPage /></ProtectedRoute>} />
    <Route path="/admin/conflicts" element={<ProtectedRoute allowedRoles={['admin']}><ConflictsPage /></ProtectedRoute>} />
    <Route path="/admin/rosters" element={<ProtectedRoute allowedRoles={['admin']}><RostersPage /></ProtectedRoute>} />
    <Route path="/admin/rosters/:rosterId" element={<ProtectedRoute allowedRoles={['admin']}><RosterDetailsPage /></ProtectedRoute>} />
    <Route path="/admin/availability-approvals" element={<ProtectedRoute allowedRoles={['admin']}><AvailabilityApprovalsPage /></ProtectedRoute>} />
    <Route path="/admin/change-requests" element={<ProtectedRoute allowedRoles={['admin']}><ChangeRequestsPage /></ProtectedRoute>} />
    <Route path="/admin/change-requests/:changeRequestId" element={<ProtectedRoute allowedRoles={['admin']}><ChangeRequestDetailsPage /></ProtectedRoute>} />
    <Route path="/admin/replacement-plans/:planId" element={<ProtectedRoute allowedRoles={['admin']}><ReplacementPlanDetailsPage /></ProtectedRoute>} />
    <Route path="/pod-lead" element={<ProtectedRoute allowedRoles={['pod_lead']}><PodLeadDashboard /></ProtectedRoute>} />
    <Route path="/pod-lead/change-requests" element={<ProtectedRoute allowedRoles={['pod_lead']}><PodLeadChangeRequestsPage /></ProtectedRoute>} />
    <Route path="/pod-lead/change-requests/:changeRequestId" element={<ProtectedRoute allowedRoles={['pod_lead']}><PodLeadChangeRequestDetailsPage /></ProtectedRoute>} />
    <Route path="/pod-lead/replacement-plans/:planId" element={<ProtectedRoute allowedRoles={['pod_lead']}><PodLeadReplacementPlanDetailsPage /></ProtectedRoute>} />
    <Route path="/employee" element={<ProtectedRoute allowedRoles={['employee']}><EmployeeDashboard /></ProtectedRoute>} />
    <Route path="/employee/schedule" element={<ProtectedRoute allowedRoles={['employee']}><MySchedulePage /></ProtectedRoute>} />
    <Route path="/employee/availability" element={<ProtectedRoute allowedRoles={['employee']}><MyAvailabilityPage /></ProtectedRoute>} />
    <Route path="/employee/requests" element={<ProtectedRoute allowedRoles={['employee']}><MyRequestsPage /></ProtectedRoute>} />
    <Route path="/employee/change-requests" element={<ProtectedRoute allowedRoles={['employee']}><EmployeeChangeRequestsPage /></ProtectedRoute>} />
    <Route path="/employee/change-requests/:changeRequestId" element={<ProtectedRoute allowedRoles={['employee']}><EmployeeChangeRequestDetailsPage /></ProtectedRoute>} />
    <Route path="/employee/replacement-plans/:planId" element={<ProtectedRoute allowedRoles={['employee']}><EmployeeReplacementPlanDetailsPage /></ProtectedRoute>} />
    <Route path="*" element={<Navigate to="/login" replace />} />
  </Routes>
}
