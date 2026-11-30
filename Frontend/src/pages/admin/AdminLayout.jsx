import AppShell from '../../components/layout/AppShell.jsx'
import { adminNavigation } from './adminNavigation.js'

export default function AdminLayout({ title, children }) {
  return <AppShell eyebrow="Administrator" title={title} navigation={adminNavigation}>{children}</AppShell>
}
