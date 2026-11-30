import { Boxes, BriefcaseBusiness, Building2, CalendarCheck, CalendarDays, ClipboardList, LayoutDashboard, Settings2, TriangleAlert, Users } from 'lucide-react'

export const adminNavigation = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/brands', label: 'Brands', icon: Building2 },
  { to: '/admin/processes', label: 'Processes', icon: Boxes },
  { to: '/admin/pods', label: 'Pods', icon: Users },
  { to: '/admin/employees', label: 'Employees', icon: Users },
  { to: '/admin/assignments', label: 'Assignments', icon: BriefcaseBusiness },
  { to: '/admin/scheduling-rules', label: 'Scheduling Rules', icon: Settings2 },
  { to: '/admin/conflicts', label: 'Roster Conflicts', icon: TriangleAlert },
  { to: '/admin/rosters', label: 'Rosters', icon: CalendarDays },
  { to: '/admin/availability-approvals', label: 'Availability Approvals', icon: CalendarCheck },
  { to: '/admin/change-requests', label: 'Change Requests', icon: ClipboardList },
]
