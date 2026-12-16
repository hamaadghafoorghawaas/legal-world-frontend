/**
 * Folder names are not unique, so every folder list and chooser shows the
 * folder's client and case with its name ("Evidence — Ali Raza · Rent appeal").
 */
export function folderContext(folder) {
  const parts = [folder?.client_name, folder?.case_name || folder?.linked_case].filter(Boolean)
  return parts.join(' · ')
}

/** One-line label for a <select> option. */
export function folderOptionLabel(folder, name = folder?.name) {
  const context = folderContext(folder)
  return context ? `${name} — ${context}` : name
}

/** The server's duplicate-name warning, if this error is one ("" otherwise). */
export function duplicateFolderWarning(error) {
  const warning = error?.data?.duplicate_name
  return Array.isArray(warning) ? warning[0] || '' : warning || ''
}
