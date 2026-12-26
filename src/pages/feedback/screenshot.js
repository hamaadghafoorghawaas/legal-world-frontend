export const canCapture = () => typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getDisplayMedia)

/** One picture of this tab. The browser asks the person first; "Cancel" there gives null. */
export async function captureScreen() {
  const root = document.documentElement
  let stream
  try {
    stream = await navigator.mediaDevices.getDisplayMedia({ video: { displaySurface: 'browser' }, audio: false, preferCurrentTab: true, selfBrowserSurface: 'include' })
  } catch (error) {
    if (error.name === 'NotAllowedError' || error.name === 'AbortError') return null
    throw error
  }
  try {
    const video = document.createElement('video')
    video.muted = true
    video.srcObject = stream
    await video.play()
    // The panel is hidden while the picture is taken.
    root.dataset.capturing = 'true'
    await new Promise((resolve) => { setTimeout(resolve, 500) })
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    canvas.getContext('2d').drawImage(video, 0, 0)
    const blob = await new Promise((resolve) => { canvas.toBlob(resolve, 'image/png') })
    if (!blob) throw new Error('No picture')
    return new File([blob], `screenshot-${Date.now()}.png`, { type: 'image/png' })
  } finally {
    delete root.dataset.capturing
    stream.getTracks().forEach((track) => track.stop())
  }
}
