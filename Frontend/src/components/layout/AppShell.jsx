import { LogOut, Menu, X } from 'lucide-react'
import { useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import Button from '../common/Button.jsx'
import { useAuth } from '../../context/authContext.js'

function Sidebar({ navigation, user, onClose, onSignOut }) {
  return <aside className="flex h-full flex-col bg-sky-600 px-4 py-5 text-sky-50"><div className="mb-8 flex items-center gap-3 px-2"><span className="grid size-9 place-items-center rounded-xl bg-white text-sm font-bold text-sky-700">SR</span><span className="font-semibold tracking-tight">Smart Roster</span></div><nav className="space-y-1">{navigation.map(({ to, label, icon: Icon, end }) => <NavLink end={end} onClick={onClose} key={to} to={to} className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${isActive ? 'bg-white text-sky-700 shadow-sm' : 'text-sky-100 hover:bg-sky-500 hover:text-white'}`}><Icon size={18} />{label}</NavLink>)}</nav><div className="mt-auto border-t border-sky-400/60 pt-4"><p className="truncate px-3 text-sm font-medium text-white">{user?.name}</p><p className="px-3 pt-1 text-xs capitalize text-sky-100">{user?.role?.replace('_', ' ')}</p><button onClick={onSignOut} className="mt-4 flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-sky-100 transition hover:bg-sky-500 hover:text-white"><LogOut size={18} />Sign out</button></div></aside>
}

export default function AppShell({ children, title, eyebrow, navigation }) {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const closeMenu = () => setIsMenuOpen(false)
  const signOut = () => { logout(); navigate('/login', { replace: true }) }
  return <div className="min-h-screen bg-canvas lg:flex"><div className="hidden min-h-screen w-64 lg:block"><Sidebar navigation={navigation} user={user} onClose={closeMenu} onSignOut={signOut} /></div>{isMenuOpen && <div className="fixed inset-0 z-40 bg-slate-950/40 lg:hidden" onClick={closeMenu}><div className="h-full w-72" onClick={(event) => event.stopPropagation()}><Sidebar navigation={navigation} user={user} onClose={closeMenu} onSignOut={signOut} /></div></div>}<main className="min-w-0 flex-1"><header className="flex items-center justify-between border-b border-border bg-white px-5 py-4 sm:px-8"><div><p className="mb-1 text-sm font-semibold text-brand-600">{eyebrow}</p><h1 className="text-xl font-bold tracking-tight text-ink sm:text-2xl">{title}</h1></div><div className="flex items-center gap-3"><p className="hidden text-right text-sm text-muted sm:block"><span className="block font-medium text-ink">{user?.name}</span>{user?.email}</p><Button variant="secondary" className="lg:hidden" onClick={() => setIsMenuOpen(!isMenuOpen)} aria-label="Toggle navigation">{isMenuOpen ? <X size={18} /> : <Menu size={18} />}</Button></div></header><div className="p-5 sm:p-8">{children}</div></main></div>
}
