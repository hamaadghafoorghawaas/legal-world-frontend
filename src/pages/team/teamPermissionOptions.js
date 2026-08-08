export function normalizeRolePermissions(role) {
  return Array.isArray(role?.permissions) ? role.permissions : []
}
