/**
 * The one Briefcase upload policy, as the server enforces it
 * (GET /briefcase/upload-policy/). Every upload screen uses these values for
 * its file picker, its help line and its check before sending, so a file the
 * server would refuse is refused up front with the same message.
 */
import { useEffect, useState } from 'react'
import { baseUrl, isLoggedIn } from '../@utils/constants'

export const DEFAULT_UPLOAD_POLICY = {
  extensions: ['.pdf', '.doc', '.docx', '.xls', '.xlsx', '.png', '.jpg', '.jpeg', '.txt'],
  accept: '.pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.txt',
  max_size_bytes: 20 * 1024 * 1024,
  max_size_label: '20 MB',
  help_text: 'PDF, DOC, DOCX, XLS, XLSX, PNG, JPG, JPEG, TXT · up to 20 MB per file',
}

let policyRequest = null

export function loadUploadPolicy() {
  if (!policyRequest) {
    policyRequest = fetch(`${baseUrl}/briefcase/upload-policy/`, { headers: { Authorization: `Bearer ${isLoggedIn()}` } })
      .then((response) => (response.ok ? response.json() : DEFAULT_UPLOAD_POLICY))
      .then((policy) => ({ ...DEFAULT_UPLOAD_POLICY, ...policy }))
      .catch(() => { policyRequest = null; return DEFAULT_UPLOAD_POLICY })
  }
  return policyRequest
}

/** "512 B", "48 KB", "3.4 MB": small files in KB, never "0.01 MB". */
export function formatFileSize(bytes) {
  const size = Number(bytes) || 0
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`
  return `${(size / (1024 * 1024)).toFixed(1).replace(/\.0$/, '')} MB`
}

/** The problems with these files under the policy (same wording as the server). */
export function uploadProblems(files, policy = DEFAULT_UPLOAD_POLICY) {
  return Array.from(files || []).flatMap((file) => {
    const name = file?.name || 'This file'
    const dot = name.lastIndexOf('.')
    const extension = dot > 0 ? name.slice(dot).toLowerCase() : ''
    if (!policy.extensions.includes(extension)) {
      return [`“${name}” can’t be uploaded: ${extension || 'files without an extension'} is not supported. Allowed: ${policy.help_text}.`]
    }
    if (!file.size) return [`“${name}” is empty.`]
    if (file.size > policy.max_size_bytes) {
      return [`“${name}” is too large (${formatFileSize(file.size)}). The limit is ${policy.max_size_label} per file.`]
    }
    return []
  })
}

/** A server error body as one readable line ({"file": ["…", "…"]} included). */
export function uploadErrorMessage(data, fallback = 'Unable to upload this file.') {
  if (!data) return fallback
  if (typeof data === 'string') return data
  const fileErrors = data.file || data.files
  if (Array.isArray(fileErrors) && fileErrors.length) return fileErrors.join(' ')
  if (typeof fileErrors === 'string') return fileErrors
  return data.detail || data.message || fallback
}

/** The policy for a screen's file picker and help line (defaults until loaded). */
export function useUploadPolicy() {
  const [policy, setPolicy] = useState(DEFAULT_UPLOAD_POLICY)
  useEffect(() => {
    let active = true
    loadUploadPolicy().then((loaded) => { if (active) setPolicy(loaded) })
    return () => { active = false }
  }, [])
  return policy
}
