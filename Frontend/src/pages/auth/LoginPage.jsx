import { LockKeyhole, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import Button from '../../components/common/Button.jsx'
import Card from '../../components/common/Card.jsx'
import { useAuth } from '../../context/authContext.js'
import { dashboardPathFor } from '../../utils/roles.js'

export default function LoginPage() {
  const { isInitializing, isAuthenticated, user, login } = useAuth()
  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()

  if (!isInitializing && isAuthenticated) return <Navigate to={dashboardPathFor(user.role)} replace />

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    if (!form.email.trim() || !form.password) { setError('Enter your email address and password.'); return }
    setIsSubmitting(true)
    try {
      const authenticatedUser = await login({ email: form.email.trim(), password: form.password })
      const requestedPath = location.state?.from?.pathname
      const destination = requestedPath === dashboardPathFor(authenticatedUser.role) ? requestedPath : dashboardPathFor(authenticatedUser.role)
      navigate(destination, { replace: true })
    } catch (requestError) {
      setError(requestError.message || 'Sign-in could not be completed.')
    } finally { setIsSubmitting(false) }
  }

  return <main className="grid min-h-screen place-items-center bg-linear-to-br from-slate-950 via-slate-900 to-brand-600 p-5"><Card className="w-full max-w-md p-7 sm:p-8"><div className="mb-7 grid size-12 place-items-center rounded-xl bg-brand-50 text-brand-600"><LockKeyhole size={22} /></div><p className="mb-2 text-sm font-semibold text-brand-600">SMART ROSTER MANAGEMENT</p><h1 className="text-3xl font-bold tracking-tight">Welcome back</h1><p className="mt-3 leading-6 text-muted">Sign in with your SRMS account to continue.</p><form className="mt-7 space-y-5" onSubmit={submit}><label className="block text-sm font-medium text-ink">Email address<input className="mt-2 w-full rounded-lg border border-border bg-white px-3 py-2.5 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20" autoComplete="email" type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} disabled={isSubmitting} required /></label><label className="block text-sm font-medium text-ink">Password<input className="mt-2 w-full rounded-lg border border-border bg-white px-3 py-2.5 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20" autoComplete="current-password" type="password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} disabled={isSubmitting} required /></label>{error && <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700" role="alert">{error}</p>}<Button className="w-full" type="submit" disabled={isSubmitting || isInitializing}>{isSubmitting ? 'Signing in…' : 'Sign in'}</Button></form><div className="mt-7 flex items-center gap-3 rounded-lg border border-border bg-slate-50 p-4 text-sm text-slate-600"><ShieldCheck className="shrink-0 text-brand-600" size={20} />Your access is verified by the backend for every protected request.</div></Card></main>
}
