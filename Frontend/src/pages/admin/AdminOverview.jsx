import { ArrowRight, Boxes, BriefcaseBusiness, Building2, Users } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Card from '../../components/common/Card.jsx'
import PageHeader from '../../components/common/PageHeader.jsx'
import { ErrorPanel, LoadingPanel } from '../../components/common/StatePanel.jsx'
import { useAuth } from '../../context/authContext.js'
import { listAssignments } from '../../services/assignmentService.js'
import { listBrands } from '../../services/brandService.js'
import { listPods } from '../../services/podService.js'
import { listProcesses } from '../../services/processService.js'
import AdminLayout from './AdminLayout.jsx'

const cards = [
  { key: 'brands', label: 'Brands', icon: Building2, href: '/admin/brands' },
  { key: 'processes', label: 'Processes', icon: Boxes, href: '/admin/processes' },
  { key: 'pods', label: 'Pods', icon: Users, href: '/admin/pods' },
  { key: 'assignments', label: 'Assignments', icon: BriefcaseBusiness, href: '/admin/assignments' },
]

export default function AdminOverview() {
  const { user } = useAuth()
  const [counts, setCounts] = useState(null)
  const [error, setError] = useState('')
  const load = useCallback(async () => {
    try {
      const results = await Promise.all([listBrands(), listProcesses(), listPods(), listAssignments()])
      setError('')
      setCounts({ brands: results[0].length, processes: results[1].length, pods: results[2].length, assignments: results[3].length })
    } catch (requestError) { setError(requestError.message) }
  }, [])
  useEffect(() => { const timer = window.setTimeout(load, 0); return () => window.clearTimeout(timer) }, [load])

  return <AdminLayout title="Operations overview"><PageHeader title={`Welcome, ${user?.name || 'Administrator'}`} description="Manage the master data that powers roster planning. Each count below is loaded from the corresponding backend list endpoint." />{error ? <ErrorPanel message={error} onRetry={load} /> : !counts ? <LoadingPanel label="Loading available overview data" /> : <><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{cards.map(({ key, label, icon: Icon, href }) => <Link key={key} to={href} className="rounded-card border border-border bg-surface p-5 shadow-card transition hover:border-brand-500"><div className="flex items-start justify-between"><span className="grid size-10 place-items-center rounded-xl bg-brand-50 text-brand-600"><Icon size={20} /></span><ArrowRight className="text-muted" size={18} /></div><p className="mt-6 text-3xl font-bold text-ink">{counts[key]}</p><p className="mt-1 text-sm font-medium text-muted">{label}</p></Link>)}</div><Card className="mt-6"><h3 className="font-semibold">Admin workspace</h3><p className="mt-2 max-w-2xl text-sm leading-6 text-muted">Use the shortcuts above to create and maintain master data. Employee management is create-only because the current backend has no employee read or update endpoints.</p><div className="mt-5 flex flex-wrap gap-3"><Link className="rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-500" to="/admin/brands">Manage brands</Link><Link className="rounded-lg border border-border px-4 py-2.5 text-sm font-semibold text-ink hover:bg-slate-50" to="/admin/employees">Create employee</Link></div></Card></>}</AdminLayout>
}
