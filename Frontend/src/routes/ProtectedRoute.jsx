import { Navigate, useLocation } from 'react-router-dom'
import LoadingState from '../components/common/LoadingState.jsx'
import { useAuth } from '../context/authContext.js'
import { dashboardPathFor } from '../utils/roles.js'

export default function ProtectedRoute({ children, allowedRoles }) {
  const { isInitializing, isAuthenticated, user } = useAuth()
  const location = useLocation()
  if (isInitializing) return <main className="grid min-h-screen place-items-center"><LoadingState label="Validating your session" /></main>
  if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: location }} />
  if (allowedRoles && !allowedRoles.includes(user.role)) return <Navigate to={dashboardPathFor(user.role)} replace />
  return children
}
