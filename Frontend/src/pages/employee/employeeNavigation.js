import { CalendarDays, ClipboardList, LayoutDashboard, Repeat2, Umbrella } from 'lucide-react'

export const employeeNavigation = [
  { to: '/employee', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/employee/schedule', label: 'My Schedule', icon: CalendarDays },
  { to: '/employee/availability', label: 'My Availability', icon: Umbrella },
  { to: '/employee/requests', label: 'My Requests', icon: ClipboardList },
  { to: '/employee/change-requests', label: 'Change Requests', icon: Repeat2 },
]
