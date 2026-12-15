import { authorizedJson } from '../auth/api'
import type { PublicUser } from '../auth/types'
import type { AuditEntry, DesignReport, Page, ServiceCategory, ServicePage, UserQuery } from './types'

function queryString(values: Record<string, string | number | undefined>): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined || value === '') continue
    params.set(key, String(value))
  }
  const text = params.toString()
  return text ? `?${text}` : ''
}

export function searchUsers(query: UserQuery): Promise<Page<PublicUser>> {
  return authorizedJson<Page<PublicUser>>('GET', `/admin/users${queryString(query)}`)
}

export function approveTechnician(userId: string, note?: string): Promise<PublicUser> {
  return authorizedJson<PublicUser>('POST', `/admin/technicians/${encodeURIComponent(userId)}/approve`, noteBody(note))
}

export function rejectTechnician(userId: string, note?: string): Promise<PublicUser> {
  return authorizedJson<PublicUser>('POST', `/admin/technicians/${encodeURIComponent(userId)}/reject`, noteBody(note))
}

export function suspendAccount(userId: string, note?: string): Promise<PublicUser> {
  return authorizedJson<PublicUser>('POST', `/admin/users/${encodeURIComponent(userId)}/suspend`, noteBody(note))
}

export function reactivateAccount(userId: string, note?: string): Promise<PublicUser> {
  return authorizedJson<PublicUser>('POST', `/admin/users/${encodeURIComponent(userId)}/reactivate`, noteBody(note))
}

export function setRole(userId: string, role: string): Promise<PublicUser> {
  return authorizedJson<PublicUser>('PATCH', `/auth/users/${encodeURIComponent(userId)}/role`, { role })
}

export function listCategories(page = 1): Promise<Page<ServiceCategory>> {
  return authorizedJson<Page<ServiceCategory>>('GET', `/admin/service-categories?page=${page}&limit=20`)
}

export function createCategory(input: { name: string; description?: string }): Promise<ServiceCategory> {
  return authorizedJson<ServiceCategory>('POST', '/admin/service-categories', input)
}

export function updateCategory(
  id: string,
  patch: { name?: string; description?: string | null; isActive?: boolean },
): Promise<ServiceCategory> {
  return authorizedJson<ServiceCategory>('PATCH', `/admin/service-categories/${encodeURIComponent(id)}`, patch)
}

export function deleteCategory(id: string): Promise<{ id: string }> {
  return authorizedJson<{ id: string }>('DELETE', `/admin/service-categories/${encodeURIComponent(id)}`)
}

export function assignCategory(serviceId: string, categoryId: string | null): Promise<{ serviceId: string; categoryId: string | null }> {
  return authorizedJson('PATCH', `/admin/services/${encodeURIComponent(serviceId)}/category`, { categoryId })
}

export function listServices(page = 1): Promise<ServicePage> {
  return authorizedJson<ServicePage>('GET', `/services?page=${page}&limit=50`)
}

export function listReports(status?: string, page = 1): Promise<Page<DesignReport>> {
  return authorizedJson<Page<DesignReport>>('GET', `/admin/design-reports${queryString({ status, page, limit: 20 })}`)
}

export function dismissReport(id: string): Promise<DesignReport> {
  return authorizedJson<DesignReport>('POST', `/admin/design-reports/${encodeURIComponent(id)}/dismiss`, {})
}

export function removeReportedDesign(id: string): Promise<{ reportId: string; designId: string }> {
  return authorizedJson('POST', `/admin/design-reports/${encodeURIComponent(id)}/remove`, {})
}

export function listAudit(action?: string, page = 1): Promise<Page<AuditEntry>> {
  return authorizedJson<Page<AuditEntry>>('GET', `/admin/audit-logs${queryString({ action, page, limit: 20 })}`)
}

function noteBody(note?: string): { note?: string } {
  const trimmed = note?.trim()
  return trimmed ? { note: trimmed } : {}
}
