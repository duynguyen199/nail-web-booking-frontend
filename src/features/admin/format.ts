export function whenEt(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  const formatted = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date)
  return `${formatted} ET`
}

export function accountLabel(status: string): string {
  if (status === 'ACTIVE') return 'Active'
  if (status === 'SUSPENDED') return 'Suspended'
  if (status === 'DISABLED') return 'Disabled'
  return status
}

export function reportLabel(status: string): string {
  if (status === 'OPEN') return 'Open'
  if (status === 'DISMISSED') return 'Dismissed'
  if (status === 'REMOVED') return 'Removed'
  return status
}

const actions: Record<string, string> = {
  TECHNICIAN_APPROVED: 'Technician approved',
  TECHNICIAN_REJECTED: 'Technician rejected',
  TECHNICIAN_SUSPENDED: 'Technician suspended',
  TECHNICIAN_STATUS_CHANGED: 'Technician status changed',
  ACCOUNT_SUSPENDED: 'Account suspended',
  ACCOUNT_REACTIVATED: 'Account reactivated',
  ACCOUNT_DISABLED: 'Account disabled',
  ROLE_CHANGED: 'Role changed',
  CATEGORY_CREATED: 'Category created',
  CATEGORY_UPDATED: 'Category updated',
  CATEGORY_DELETED: 'Category deleted',
  SERVICE_CATEGORY_ASSIGNED: 'Service category assigned',
  DESIGN_REPORTED: 'Design reported',
  DESIGN_REPORT_DISMISSED: 'Report dismissed',
  DESIGN_REMOVED: 'Design removed',
  ADMIN_PROVISIONED: 'Administrator provisioned',
}

export function actionLabel(action: string): string {
  return actions[action] ?? action
}
