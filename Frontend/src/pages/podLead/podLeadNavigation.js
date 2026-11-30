import { ClipboardList, LayoutDashboard } from 'lucide-react'

export const podLeadNavigation = [
  { to: '/pod-lead', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/pod-lead/change-requests', label: 'Change Requests', icon: ClipboardList },
]
