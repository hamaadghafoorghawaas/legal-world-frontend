import { authHeaders, baseUrl } from '../@utils/constants'


async function request(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders.headers,
      ...options.headers,
    },
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.detail || 'Unable to load notifications.')
  return data
}


export function fetchNotifications(limit = 10) {
  return request(`/notifications/?limit=${limit}`)
}


export function markNotificationRead(notificationId) {
  return request(`/notifications/${notificationId}/read/`, { method: 'PATCH' })
}


export function markAllNotificationsRead() {
  return request('/notifications/read-all/', { method: 'POST' })
}



export function fetchNotificationPreferences() {
  return request('/notifications/preferences/')
}


export function updateNotificationPreferences(payload) {
  return request('/notifications/preferences/', { method: 'PATCH', body: JSON.stringify(payload) })
}


export function sendTestReminder() {
  return request('/notifications/preferences/test/', { method: 'POST' })
}
