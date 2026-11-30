import { Inbox, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import AppShell from '../components/layout/AppShell.jsx'
import Card from '../components/common/Card.jsx'
import { useAuth } from '../context/authContext.js'

export default function RoleDashboard({ role, title, navigation, sections }) {
  const { user } = useAuth()
  const [activeSection, setActiveSection] = useState(sections[0])
  return <AppShell eyebrow={role} title={title} navigation={navigation}><div className="grid gap-5 xl:grid-cols-[15rem_1fr]"><Card className="h-fit p-3"><p className="px-3 pb-2 text-xs font-semibold uppercase tracking-wider text-muted">Workspace</p><nav className="space-y-1">{sections.map((section) => <button key={section} onClick={() => setActiveSection(section)} className={`w-full rounded-lg px-3 py-2.5 text-left text-sm font-medium ${activeSection === section ? 'bg-brand-50 text-brand-600' : 'text-slate-600 hover:bg-slate-50'}`}>{section}</button>)}</nav></Card><div className="space-y-5"><Card><div className="flex items-start gap-4"><div className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600"><ShieldCheck size={21} /></div><div><h2 className="text-lg font-semibold">Welcome, {user?.name}</h2><p className="mt-1 text-sm leading-6 text-muted">You are signed in as a {role.toLowerCase()}. Backend permissions remain authoritative for every request.</p></div></div></Card><Card className="grid min-h-64 place-items-center text-center"><div><div className="mx-auto grid size-12 place-items-center rounded-full bg-slate-100 text-muted"><Inbox size={22} /></div><h2 className="mt-4 font-semibold">{activeSection} is ready for its next module</h2><p className="mt-2 max-w-md text-sm leading-6 text-muted">This landing page intentionally does not display invented metrics or records.</p></div></Card></div></div></AppShell>
}
