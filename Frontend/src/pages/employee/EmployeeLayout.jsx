import AppShell from '../../components/layout/AppShell.jsx'
import { employeeNavigation } from './employeeNavigation.js'

export default function EmployeeLayout({ title, children }) {
  return <AppShell eyebrow="Employee" title={title} navigation={employeeNavigation}>{children}</AppShell>
}
