export const roleDashboardPaths = {
  admin: '/admin',
  pod_lead: '/pod-lead',
  employee: '/employee',
}

export const isSupportedRole = (role) => Object.hasOwn(roleDashboardPaths, role)
export const dashboardPathFor = (role) => roleDashboardPaths[role] || '/login'
