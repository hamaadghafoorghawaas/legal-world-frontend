import {
  Archive,
  ArrowLeft,
  AudioLines,
  Bot,
  BriefcaseBusiness,
  Check,
  Copy,
  AlertTriangle,
  FileCheck2,
  FileDown,
  FolderPlus,
  Info,
  Mic,
  Maximize2,
  MoreHorizontal,
  Minimize2,
  Paperclip,
  PencilLine,
  Pin,
  PinOff,
  Search,
  Send,
  ShieldCheck,
  Square,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  RotateCcw,
  Volume2,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import remarkGfm from 'remark-gfm'
import { baseUrl, isLoggedIn, socketUrl } from '../../@utils/constants'

const modes = [
  ['Legal Research', 'Search statutes, case law, precedents, and regulations.', Search],
  ['Drafting', 'Generate petitions, contracts, notices, agreements, replies, and applications.', PencilLine],
  ['Document Review', 'Review documents, identify risks, summarize content, and extract clauses.', FileCheck2],
  ['Legal Strategy', 'Analyze facts and generate legal arguments, defenses, and litigation strategies.', ShieldCheck],
]

const getAuthHeaders = () => ({
  'Content-Type': 'application/json',
  Authorization: `Bearer ${isLoggedIn()}`,
})

const getFileAuthHeaders = () => ({
  Authorization: `Bearer ${isLoggedIn()}`,
})

const audioExtensionByType = {
  'audio/mp4': 'm4a',
  'audio/mpeg': 'mp3',
  'audio/ogg': 'ogg',
  'audio/wav': 'wav',
  'audio/webm': 'webm',
}

const composerMaxHeight = 120

const dislikeReasons = [
  ['incorrect_legal_information', 'Incorrect legal information'],
  ['incorrect_or_missing_citations', 'Incorrect or missing citations'],
  ['did_not_answer', "Didn't answer my question"],
  ['incomplete_response', 'Incomplete response'],
  ['outdated_information', 'Outdated information'],
  ['other', 'Other'],
]

const UNVERIFIED_CAVEAT =
  'Not database-verified — answered from general knowledge. Confirm any section number, case or date before relying on it.'

/**
 * What a reply was grounded on, as one line beside the response actions.
 *
 * The warning used to be a paragraph on top of the answer, and for a while
 * two of them: one written by this code and one the model had been told to
 * write. Every reply read like a disclaimer with an answer attached. The
 * backend now reports it as a status instead, so it can be shown once, in a
 * fixed place, in the same shape whether the answer was grounded or not.
 *
 * A greeting is not an answer and gets nothing: "Source: …" under "Hello" is
 * noise, and noise is what stops people reading the line that matters.
 */
function sourceIndicator(message) {
  if (message.is_question) return null
  const metadata = message.metadata || {}
  const sources = Array.isArray(metadata.sources) ? metadata.sources : []
  if (sources.length) {
    return { tone: 'verified', label: 'Source: Legal World Knowledge Base', count: sources.length }
  }
  if (metadata.status === 'general_knowledge') {
    return { tone: 'unverified', label: 'Source: AI General Knowledge · Not database-verified' }
  }
  if (metadata.status === 'no_verified_evidence') {
    return { tone: 'unverified', label: 'Source: none · no verified material matched this question' }
  }
  return null
}

function ResponseActionButton({ children, className = '', label, ...props }) {
  return (
    <button
      aria-label={label}
      className={`lex-response-action ${className}`.trim()}
      data-tooltip={label}
      type="button"
      {...props}
    >
      {children}
    </button>
  )
}

const getSupportedAudioMimeType = () => {
  if (!window.MediaRecorder?.isTypeSupported) return ''
  return ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus']
    .find((type) => window.MediaRecorder.isTypeSupported(type)) || ''
}

const getErrorMessage = (payload, fallback) => {
  if (typeof payload?.detail === 'string') return payload.detail
  if (Array.isArray(payload?.detail)) return payload.detail.join(' ')
  if (typeof payload?.message === 'string') return payload.message
  const firstError = Object.values(payload || {}).flat().find(Boolean)
  return typeof firstError === 'string' ? firstError : fallback
}

const normalizeList = (payload) => {
  if (Array.isArray(payload)) return payload
  if (Array.isArray(payload?.results)) return payload.results
  if (Array.isArray(payload?.data)) return payload.data
  return []
}

const formatChatTime = (value) => {
  if (!value) return 'Just now'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Just now'
  return date.toLocaleString('en-PK', {
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    month: 'short',
  })
}

function MarkdownText({ text = '' }) {
  return (
    <div className="lex-markdown">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{String(text)}</ReactMarkdown>
    </div>
  )
}

function AskLexAI() {
  const location = useLocation()
  const navigate = useNavigate()
  const [activeChatId, setActiveChatId] = useState(null)
  const [archiveMode, setArchiveMode] = useState(false)
  const [attachments, setAttachments] = useState([])
  const [cases, setCases] = useState([])
  const [chatHistory, setChatHistory] = useState([])
  const [copiedId, setCopiedId] = useState(null)
  const [feedbackDetails, setFeedbackDetails] = useState('')
  const [feedbackReasons, setFeedbackReasons] = useState([])
  const [feedbackSaving, setFeedbackSaving] = useState(false)
  const [feedbackTarget, setFeedbackTarget] = useState(null)
  const [expandedResponseId, setExpandedResponseId] = useState('')
  const [isRecording, setIsRecording] = useState(false)
  const [isHistoryOpen, setIsHistoryOpen] = useState(false)
  const [loadingChat, setLoadingChat] = useState(false)
  const [loadingHistory, setLoadingHistory] = useState(false)
  const [messages, setMessages] = useState([])
  const [notice, setNotice] = useState('')
  const [prompt, setPrompt] = useState('')
  const [recordingTime, setRecordingTime] = useState(0)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCaseId, setSelectedCaseId] = useState('')
  const [saveTarget, setSaveTarget] = useState(null)
  const [saveFileName, setSaveFileName] = useState('')
  const [loadingCaseOptions, setLoadingCaseOptions] = useState(false)
  const [downloadingMessageId, setDownloadingMessageId] = useState('')
  const [savingMessageId, setSavingMessageId] = useState('')
  const [speakingMessageId, setSpeakingMessageId] = useState('')
  const [streaming, setStreaming] = useState(false)
  const [streamingStage, setStreamingStage] = useState('')
  const [uploading, setUploading] = useState(false)
  const [voiceTranscribing, setVoiceTranscribing] = useState(false)

  const fileInputRef = useRef(null)
  const mediaRecorderRef = useRef(null)
  const messagesEndRef = useRef(null)
  const promptRef = useRef(null)
  const timerRef = useRef(null)
  const wsRef = useRef(null)
  const importedBriefcaseAttachmentRef = useRef('')

  const hasToken = Boolean(isLoggedIn())
  const visibleHistory = useMemo(() => chatHistory.filter((item) => item?.id), [chatHistory])

  const showNotice = (text) => {
    setNotice(text)
    window.setTimeout(() => setNotice(''), 2600)
  }

  const resizePrompt = (element = promptRef.current) => {
    if (!element) return
    element.style.height = 'auto'
    element.style.height = `${Math.min(element.scrollHeight, composerMaxHeight)}px`
    window.requestAnimationFrame(() => {
      const panel = element.closest('.lex-command-main')
      if (panel) panel.scrollTop = panel.scrollHeight
    })
  }

  const apiRequest = async (path, options = {}) => {
    if (!isLoggedIn()) throw new Error('Please sign in to use Ask Lex AI.')

    const response = await fetch(`${baseUrl}${path}`, {
      ...options,
      headers: {
        ...getAuthHeaders(),
        ...(options.headers || {}),
      },
    })
    const data = await response.json().catch(() => ({}))

    if (!response.ok) {
      throw new Error(data.detail || data.message || data.error || 'Ask Lex AI request failed.')
    }

    return data
  }

  const refreshHistory = async (query = searchQuery, isArchive = archiveMode) => {
    if (!isLoggedIn()) return

    setLoadingHistory(true)
    try {
      const params = new URLSearchParams({ is_archive: String(Boolean(isArchive)) })
      if (query.trim()) params.set('search', query.trim())
      const history = await apiRequest(`/ai/chat/?${params.toString()}`)
      const caseList = await apiRequest('/lexai/cases/').catch(() => [])
      setChatHistory(normalizeList(history))
      setCases(normalizeList(caseList))
    } catch (error) {
      showNotice(error.message)
    } finally {
      setLoadingHistory(false)
    }
  }

  const createChatId = async () => {
    const data = await apiRequest('/ai/chat/get/id/', { method: 'POST', body: JSON.stringify({}) })
    return data.id
  }

  const openChat = async (chatId) => {
    if (!chatId) return

    setIsHistoryOpen(false)
    setActiveChatId(chatId)
    setLoadingChat(true)
    setMessages([])
    try {
      const data = await apiRequest(`/ai/chat/${chatId}/`)
      setMessages(normalizeList(data.ai_sub_chat || data.messages || data))
    } catch (error) {
      showNotice(error.message)
    } finally {
      setLoadingChat(false)
    }
  }

  const startNewChat = async () => {
    if (!hasToken) {
      showNotice('Please sign in to start a Lex AI chat.')
      return
    }

    setPrompt('')
    setMessages([])
    setAttachments([])
    setActiveChatId(null)
    try {
      const chatId = await createChatId()
      setActiveChatId(chatId)
    } catch (error) {
      showNotice(error.message)
    }
  }

  const uploadFiles = async (files) => {
    if (!files?.length) return
    if (!hasToken) {
      showNotice('Please sign in before attaching files.')
      return
    }

    setUploading(true)
    try {
      const uploaded = await Promise.all(Array.from(files).map(async (file) => {
        const payload = new FormData()
        payload.append('folder', 'lex_attachments/')
        payload.append('file', file)
        const response = await fetch(`${baseUrl}/account/uploadfile/`, {
          body: payload,
          headers: getFileAuthHeaders(),
          method: 'POST',
        })
        const data = await response.json().catch(() => ({}))
        if (!response.ok) throw new Error(data.detail || data.message || `Upload failed for ${file.name}`)
        return { file: data.full_url || data.file || data.url, name: file.name, type: file.type }
      }))
      setAttachments((current) => [...current, ...uploaded.filter((item) => item.file)])
    } catch (error) {
      showNotice(error.message)
    } finally {
      setUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const importBriefcaseAttachment = async (document) => {
    if (!document?.id) return
    if (!hasToken) {
      showNotice('Please sign in before analyzing a document.')
      return
    }

    setUploading(true)
    try {
      const response = await fetch(`${baseUrl}/briefcase/files/${document.id}/download/`, { headers: getFileAuthHeaders() })
      if (!response.ok) throw new Error('Unable to prepare this briefcase document for Ask Lex AI.')
      const blob = await response.blob()
      const file = new File([blob], document.name || 'briefcase-document', { type: document.type || blob.type || 'application/octet-stream' })
      const payload = new FormData()
      payload.append('folder', 'lex_attachments/')
      payload.append('file', file)
      const uploadResponse = await fetch(`${baseUrl}/account/uploadfile/`, { body: payload, headers: getFileAuthHeaders(), method: 'POST' })
      const data = await uploadResponse.json().catch(() => ({}))
      if (!uploadResponse.ok) throw new Error(data.detail || data.message || 'Unable to attach this document to Ask Lex AI.')
      setAttachments((current) => [...current, { file: data.full_url || data.file || data.url, name: file.name, type: file.type }].filter((item) => item.file))
      showNotice(`${file.name} is attached. Ask Lex AI a question when you're ready.`)
    } catch (error) {
      showNotice(error.message || 'Unable to attach this briefcase document.')
    } finally {
      setUploading(false)
    }
  }

  const uploadAudio = async (blob) => {
    setUploading(true)
    setVoiceTranscribing(true)
    try {
      const payload = new FormData()
      const mimeType = blob.type || 'audio/webm'
      const extension = audioExtensionByType[mimeType.split(';')[0]] || 'webm'
      payload.append('voice_file', new File([blob], `voice_recording.${extension}`, { type: mimeType }))
      const response = await fetch(`${baseUrl}/lexai/voice-to-text/`, {
        body: payload,
        headers: getFileAuthHeaders(),
        method: 'POST',
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(getErrorMessage(data, 'Voice transcription failed.'))
      setPrompt((current) => `${current}${current ? ' ' : ''}${data.transcript || ''}`.trimStart())
    } catch (error) {
      showNotice(error.message)
    } finally {
      setUploading(false)
      setVoiceTranscribing(false)
    }
  }

  const startRecording = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      showNotice('Voice recording is not supported in this browser.')
      return
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mimeType = getSupportedAudioMimeType()
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
      const chunks = []
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data)
      }
      recorder.onstop = () => {
        if (chunks.length) uploadAudio(new Blob(chunks, { type: recorder.mimeType || mimeType || 'audio/webm' }))
        stream.getTracks().forEach((track) => track.stop())
      }
      recorder.start()
      mediaRecorderRef.current = recorder
      setIsRecording(true)
      setRecordingTime(0)
      timerRef.current = window.setInterval(() => setRecordingTime((current) => current + 1), 1000)
    } catch {
      showNotice('Microphone access was blocked.')
    }
  }

  const stopRecording = () => {
    mediaRecorderRef.current?.stop()
    setIsRecording(false)
    window.clearInterval(timerRef.current)
  }

  const cancelRecording = () => {
    if (mediaRecorderRef.current) {
      mediaRecorderRef.current.onstop = null
      mediaRecorderRef.current.stop()
      mediaRecorderRef.current.stream?.getTracks().forEach((track) => track.stop())
    }
    setIsRecording(false)
    window.clearInterval(timerRef.current)
  }

  const sendPrompt = async ({ question = prompt, attachments: promptAttachments = attachments } = {}) => {
    const cleanPrompt = String(question || '').trim()

    if (!cleanPrompt && !promptAttachments.length) {
      showNotice('Please enter a prompt or attach a document.')
      return
    }
    if (!hasToken) {
      showNotice('Please sign in to use Ask Lex AI.')
      return
    }

    try {
      let chatId = activeChatId
      if (!chatId) {
        chatId = await createChatId()
        setActiveChatId(chatId)
      }

      if (!messages.length && cleanPrompt) {
        apiRequest(`/ai/chat/${chatId}/`, {
          body: JSON.stringify({ name: cleanPrompt.slice(0, 80) }),
          method: 'PUT',
        }).catch(() => {})
      }

      setPrompt('')
      setAttachments([])
      setStreaming(true)

      const payload = {
        attachments: promptAttachments.map((item) => ({ file: item.file })),
        question: cleanPrompt,
        sender: '',
      }

      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify(payload))
      } else {
        showNotice('Connecting to Lex AI. Please send again in a moment.')
        setStreaming(false)
      }
    } catch (error) {
      setStreaming(false)
      showNotice(error.message)
    }
  }

  const submitPrompt = (event) => {
    event.preventDefault()
    return sendPrompt()
  }

  const archiveChat = async (item) => {
    try {
      await apiRequest(`/ai/chat/${item.id}/archive/`, {
        body: JSON.stringify({ status: !item.is_archive }),
        method: 'POST',
      })
      showNotice(item.is_archive ? 'Chat restored.' : 'Chat archived.')
      if (activeChatId === item.id) setActiveChatId(null)
      refreshHistory()
    } catch (error) {
      showNotice(error.message)
    }
  }

  const pinChat = async (item) => {
    try {
      await apiRequest(`/ai/chat/${item.id}/pin/`, {
        body: JSON.stringify({ is_pinned: !item.is_pinned }),
        method: 'POST',
      })
      refreshHistory()
    } catch (error) {
      showNotice(error.message)
    }
  }

  const deleteChat = async (item) => {
    try {
      await apiRequest(`/ai/chat/${item.id}/?is_archive=${Boolean(archiveMode)}`, { method: 'DELETE' })
      if (activeChatId === item.id) {
        setActiveChatId(null)
        setMessages([])
      }
      showNotice('Chat deleted.')
      refreshHistory()
    } catch (error) {
      showNotice(error.message)
    }
  }

  const reactToMessage = async (message, status) => {
    if (!message.id || String(message.id).length < 8) return
    try {
      await apiRequest(`/ai/ask/chat/${message.id}/react/`, {
        body: JSON.stringify({ status }),
        method: 'POST',
      })
      setMessages((current) => current.map((item) => item.id === message.id ? { ...item, react: status } : item))
    } catch (error) {
      showNotice(error.message)
    }
  }

  const openDislikeFeedback = (message) => {
    if (!message.id || String(message.id).length < 8) return
    setFeedbackTarget(message)
    setFeedbackReasons(message.feedback?.reasons || [])
    setFeedbackDetails(message.feedback?.details || '')
  }

  const toggleFeedbackReason = (reason) => {
    setFeedbackReasons((current) => current.includes(reason) ? current.filter((item) => item !== reason) : [...current, reason])
  }

  const submitDislikeFeedback = async (event) => {
    event.preventDefault()
    if (!feedbackTarget || (!feedbackReasons.length && !feedbackDetails.trim())) return
    setFeedbackSaving(true)
    try {
      const feedback = await apiRequest(`/ai/ask/chat/${feedbackTarget.id}/feedback/`, { method: 'POST', body: JSON.stringify({ reasons: feedbackReasons, details: feedbackDetails.trim() }) })
      await reactToMessage(feedbackTarget, 'Dislike')
      setMessages((current) => current.map((item) => item.id === feedbackTarget.id ? { ...item, feedback, react: 'Dislike' } : item))
      setFeedbackTarget(null)
      showNotice('Thanks — your feedback will help improve Lex AI.')
    } catch (error) {
      showNotice(error.message)
    } finally {
      setFeedbackSaving(false)
    }
  }

  // A draft is only finished work once it leaves the chat as a document, so the
  // download comes from the stored answer rather than being regenerated.
  const isDraftMessage = (message) => Boolean(
    message?.metadata?.selected_template
    || message?.metadata?.intent === 'legal_drafting'
    || message?.metadata?.mode === 'draft',
  )

  const citatorFlagsFor = (message) => {
    const sources = message?.metadata?.sources
    if (!Array.isArray(sources)) return []
    return sources.flatMap((source, index) => (Array.isArray(source.citator_flags) ? source.citator_flags : []).map(
      (flag) => ({ ...flag, marker: source.marker || `S${index + 1}`, title: source.title }),
    ))
  }

  const downloadDraftDocx = async (message) => {
    if (!isLoggedIn()) {
      showNotice('Please sign in to download this draft.')
      return
    }
    setDownloadingMessageId(message.id)
    try {
      const response = await fetch(`${baseUrl}/lex-copilot/draft/docx/`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ message_id: message.id }),
      })
      if (!response.ok) {
        const detail = await response.json().catch(() => ({}))
        throw new Error(detail.detail || 'The draft could not be exported.')
      }
      const blob = await response.blob()
      const header = response.headers.get('Content-Disposition') || ''
      const matched = /filename="?([^";]+)"?/i.exec(header)
      const objectUrl = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = objectUrl
      link.download = matched ? matched[1] : 'legal-draft.docx'
      document.body.append(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(objectUrl)
      showNotice('Draft downloaded as a Word document.')
    } catch (error) {
      showNotice(error.message || 'The draft could not be exported.')
    } finally {
      setDownloadingMessageId('')
    }
  }

  const copyMessage = async (message, renderedElement) => {
    const body = message.token || message.data || ''
    const unverified = sourceIndicator(message)?.tone === 'unverified'
    // The page can show the status beside the buttons; a paste into a court
    // submission or an email cannot. The caveat travels with the text.
    const text = unverified ? `${UNVERIFIED_CAVEAT}\n\n${body}` : body

    const copyPlainText = async () => {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text)
        return
      }

      const copyTarget = document.createElement('textarea')
      copyTarget.value = text
      copyTarget.setAttribute('readonly', '')
      copyTarget.style.cssText = 'position:fixed;opacity:0;pointer-events:none;'
      document.body.append(copyTarget)
      copyTarget.select()
      const copied = document.execCommand('copy')
      copyTarget.remove()
      if (!copied) throw new Error('Copy was blocked by this browser.')
    }

    try {
      const html = renderedElement?.innerHTML
      if (html && navigator.clipboard?.write && window.ClipboardItem) {
        try {
          const richHtml = unverified
            ? `<p><strong>${UNVERIFIED_CAVEAT}</strong></p>${html}`
            : html
          await navigator.clipboard.write([new window.ClipboardItem({
            'text/html': new Blob([richHtml], { type: 'text/html' }),
            'text/plain': new Blob([text], { type: 'text/plain' }),
          })])
        } catch {
          await copyPlainText()
        }
      } else {
        await copyPlainText()
      }
      setCopiedId(message.id)
      showNotice('Copied')
      window.setTimeout(() => setCopiedId(null), 1500)
    } catch (error) {
      showNotice(error.message || 'Unable to copy this response.')
    }
  }

  const readMessageAloud = (message) => {
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
      showNotice('Read aloud is not supported in this browser.')
      return
    }

    if (speakingMessageId === message.id) {
      window.speechSynthesis.cancel()
      setSpeakingMessageId('')
      return
    }

    window.speechSynthesis.cancel()
    const speech = new SpeechSynthesisUtterance(message.token || message.data || '')
    speech.onend = () => setSpeakingMessageId('')
    speech.onerror = () => setSpeakingMessageId('')
    setSpeakingMessageId(message.id)
    window.speechSynthesis.speak(speech)
  }

  const regenerateMessage = (message) => {
    if (!message?.id || message.is_question) return
    if (!hasToken || !activeChatId) {
      showNotice('Please sign in to regenerate this response.')
      return
    }
    if (wsRef.current?.readyState !== WebSocket.OPEN) {
      showNotice('Connecting to Lex AI. Please try again in a moment.')
      return
    }

    // Regeneration is intentionally a distinct socket action. Re-sending the
    // question through sendPrompt would persist and render a duplicate user
    // message instead of replacing this answer.
    setStreaming(true)
    setStreamingStage('Regenerating response…')
    wsRef.current.send(JSON.stringify({ regenerate_message_id: message.id }))
  }

  const saveMessageToCase = async (message) => {
    setLoadingCaseOptions(true)
    try {
      // Refresh the case list when the action is opened so the modal always
      // offers the user's current workspace cases, including newly created ones.
      const caseList = await apiRequest('/lexai/cases/')
      const availableCases = normalizeList(caseList)
      setCases(availableCases)
      const selectedStillExists = availableCases.some((item) => String(item.id) === String(selectedCaseId))
      const targetCaseId = selectedStillExists ? selectedCaseId : ''
      const targetCase = availableCases.find((item) => String(item.id) === String(targetCaseId))
      setSaveTarget({
        message,
        caseId: targetCaseId,
        caseName: targetCase?.name || targetCase?.case_number || '',
      })
      setSaveFileName(`Lex AI response ${new Date().toLocaleDateString('en-PK').replaceAll('/', '-')}`)
    } catch (error) {
      showNotice(error.message || 'Unable to load your cases.')
    } finally {
      setLoadingCaseOptions(false)
    }
  }

  const submitSaveToCase = async (event) => {
    event.preventDefault()
    const fileName = saveFileName.trim()
    if (!saveTarget?.caseId) {
      showNotice('Select an existing case first.')
      return
    }
    if (!fileName) return

    const { message, caseId } = saveTarget
    setSavingMessageId(message.id)
    try {
      await apiRequest(`/case-management/cases/${caseId}/documents/from-ai/`, {
        method: 'POST',
        body: JSON.stringify({
          title: fileName,
          file_name: fileName,
          content: message.token || message.data || '',
        }),
      })
      setSaveTarget(null)
      setSaveFileName('')
      showNotice('AI output saved as a document in the selected case.')
    } catch (error) {
      showNotice(error.message)
    } finally {
      setSavingMessageId('')
    }
  }

  useEffect(() => {
    refreshHistory()
  }, [])

  useEffect(() => {
    const document = location.state?.briefcaseAttachment
    const attachmentKey = document?.id ? String(document.id) : ''
    if (!attachmentKey || importedBriefcaseAttachmentRef.current === attachmentKey) return
    if (!hasToken) return
    importedBriefcaseAttachmentRef.current = attachmentKey
    navigate('/ask-lex-ai', { replace: true, state: null })
    startNewChat().then(() => importBriefcaseAttachment(document))
  }, [location.state, navigate, hasToken])

  useEffect(() => {
    if (!hasToken || activeChatId) return

    createChatId()
      .then((chatId) => setActiveChatId(chatId))
      .catch(() => {})
  }, [hasToken, activeChatId])

  useEffect(() => {
    if (!activeChatId || !isLoggedIn()) return undefined

    const socket = new WebSocket(`${socketUrl}/ws/api/ai/ask/chat/${activeChatId}/?token=${isLoggedIn()}`)
    wsRef.current = socket

    socket.onmessage = (event) => {
      const incoming = JSON.parse(event.data)
      if (incoming.status === 'Working') {
        setStreaming(true)
        setStreamingStage(incoming.stage || 'Lex AI is thinking...')
        if (incoming.regenerate_message_id) {
          const regeneratingId = String(incoming.regenerate_message_id)
          setMessages((current) => current.map((item) => (
            String(item.id) === regeneratingId
              ? { ...item, token: '', data: '', metadata: {} }
              : item
          )))
        }
      }
      if (incoming.token) {
        setMessages((current) => {
          const existingIndex = current.findIndex((item) => item.id === incoming.id)
          if (existingIndex === -1) {
            return [...current, { ...incoming, created_at: new Date().toISOString() }]
          }

          const next = [...current]
          next[existingIndex] = {
            ...next[existingIndex],
            token: `${next[existingIndex].token || ''}${incoming.token}`,
            metadata: { ...next[existingIndex].metadata, ...incoming.metadata },
          }
          return next
        })
      }
      if (incoming.status === 'Done') {
        setStreaming(false)
        setStreamingStage('')
        refreshHistory()
      }
      if (incoming.status === 'Error') {
        setStreaming(false)
        setStreamingStage('')
        showNotice(incoming.detail || 'Lex AI could not complete this request.')
      }
    }
    socket.onerror = () => {
      setStreaming(false)
      setStreamingStage('')
      showNotice('Lex AI connection was interrupted.')
    }

    return () => socket.close()
  }, [activeChatId])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, streaming])

  useEffect(() => {
    resizePrompt()
  }, [prompt])

  useEffect(() => () => window.speechSynthesis?.cancel(), [])

  useEffect(() => {
    const timeout = window.setTimeout(() => refreshHistory(searchQuery), 350)
    return () => window.clearTimeout(timeout)
  }, [searchQuery, archiveMode])

  const recordingLabel = `${Math.floor(recordingTime / 60)}:${String(recordingTime % 60).padStart(2, '0')}`
  const toggleArchiveChats = () => {
    const nextArchiveMode = !archiveMode
    setArchiveMode(nextArchiveMode)
    setActiveChatId(null)
    setMessages([])
    refreshHistory(searchQuery, nextArchiveMode)
  }

  return (
    <section className="lex-command-page lex-integrated-page" aria-label="Ask Lex AI workspace">
      <main className="lex-command-main">
        <div className="lex-mobile-topline">
          <Link className="add-case-back page-header-back lex-back-link" state={{ preserveListState: true }} to="/dashboard"><ArrowLeft size={14} />Back to Dashboard</Link>
          <button aria-expanded={isHistoryOpen} className="lex-mobile-history-toggle" onClick={() => setIsHistoryOpen(true)} type="button"><Archive size={16} />Chats</button>
        </div>

        <section className={`lex-command-hero ${messages.length ? 'has-chat' : ''}`} aria-label="Ask Lex AI command center">
          {!messages.length && !loadingChat && (
            <>
              <div className="lex-brand-mark">
                <img alt="Legal World" src="/legal-world-logo.jpg" />
              </div>
              <h1>Ask Lex AI</h1>
              <p>AI Legal Research, Drafting &amp; Case Intelligence Assistant</p>

              <div className="lex-action-grid" aria-label="Ask Lex AI actions">
                {modes.map(([title, description, Icon]) => (
                  <button
                    className="lex-action-card local-action-flow"
                    key={title}
                    type="button"
                  >
                    <span><Icon aria-hidden="true" size={26} /></span>
                    <strong>{title}</strong>
                    <small>{description}</small>
                  </button>
                ))}
              </div>
            </>
          )}

          <div className="lex-live-chat" aria-live="polite">
            {loadingChat ? (
              <div className="lex-empty-state"><Bot size={42} /><strong>Loading Chat</strong><p>Fetching your Lex AI conversation.</p></div>
            ) : messages.length ? (
              messages.map((message) => {
                const responseId = String(message.id || `${message.created_at}-${message.token}`)
                const isLongResponse = !message.is_question && String(message.token || message.data || '').trim().length >= 900
                const isExpanded = expandedResponseId === responseId
                return <article className={`lex-chat-message ${message.is_question ? 'is-user' : 'is-ai'}${isExpanded ? ' is-response-expanded' : ''}`} key={responseId}>
                  <span className="lex-chat-avatar">{message.is_question ? 'You' : <Bot size={18} />}</span>
                  <div>
                    <div className="lex-chat-meta">
                      <strong>{message.is_question ? 'You' : 'Lex AI'}</strong>
                      <time>{formatChatTime(message.created_at)}</time>
                    </div>
                    <div className="lex-chat-bubble">
                      {isLongResponse && <button aria-label={isExpanded ? 'Restore response view' : 'Expand response view'} className="lex-response-expand-control" onClick={() => setExpandedResponseId(isExpanded ? '' : responseId)} title={isExpanded ? 'Restore view' : 'Expand view'} type="button">{isExpanded ? <Minimize2 size={18} /> : <Maximize2 size={18} />}</button>}
                      {message.is_question ? (
                        <p className="lex-plain-text">{message.token || message.data}</p>
                      ) : (
                        <MarkdownText text={message.token || message.data} />
                      )}
                      {!message.is_question && citatorFlagsFor(message).length > 0 && (
                        <div
                          className={`lex-citator-notice ${message.metadata?.citator_severity === 'negative' ? 'is-negative' : 'is-caution'}`}
                          role="note"
                        >
                          <strong><AlertTriangle size={14} />Citator check</strong>
                          <ul>
                            {citatorFlagsFor(message).map((flag, index) => (
                              <li key={`${flag.marker}-${index}`}>
                                <span className="lex-citator-marker">{flag.marker}</span>
                                {flag.message}
                              </li>
                            ))}
                          </ul>
                          <small>Verify the standing of any flagged authority before relying on it.</small>
                        </div>
                      )}
                      {!message.is_question
                        && ['no_verified_evidence', 'general_knowledge'].includes(message.metadata?.status)
                        && message.metadata?.near_misses?.length > 0 && (
                        <div className="lex-near-misses" role="note">
                          <strong><Info size={14} />Related records not yet usable as evidence</strong>
                          <ul>
                            {message.metadata.near_misses.map((item, index) => (
                              <li key={`${item.document_id || index}`}>
                                {item.title}
                                {item.citation ? ` (${item.citation})` : ''}
                                <em> — {item.reason}</em>
                              </li>
                            ))}
                          </ul>
                          <small>This gap has been logged for the review team.</small>
                        </div>
                      )}
                      {!message.is_question && message.metadata?.sources?.length > 0 && (
                        <div className="lex-answer-sources" aria-label="Legal sources used">
                          <strong>Sources</strong>
                          {message.metadata.sources.map((source, index) => {
                            const detail = source.citation || source.provision || source.case_number || source.record_type
                            const label = `${source.marker || `S${index + 1}`} · ${source.title || 'Legal record'}${detail ? ` — ${detail}` : ''}`
                            return source.source_url ? (
                              <a href={source.source_url} key={`${source.document_id || index}-${index}`} rel="noreferrer" target="_blank">{label}</a>
                            ) : (
                              <span key={`${source.document_id || index}-${index}`}>{label}</span>
                            )
                          })}
                        </div>
                      )}
                      {message.attachments?.length > 0 && (
                        <div className="lex-message-files">
                          {message.attachments.map((item, index) => <span key={`${item.file}-${index}`}><Paperclip size={13} />{item.name || item.file}</span>)}
                        </div>
                      )}
                    </div>
                    {!message.is_question && (
                      <div className="lex-message-actions">
                        <ResponseActionButton
                          label={copiedId === message.id ? 'Copied' : 'Copy response'}
                          onClick={(event) => copyMessage(message, event.currentTarget.closest('.lex-chat-message')?.querySelector('.lex-markdown'))}
                        >
                          {copiedId === message.id ? <Check size={15} /> : <Copy size={15} />}
                        </ResponseActionButton>
                        <ResponseActionButton label="Good response" className={message.react === 'Like' ? 'is-active' : ''} onClick={() => reactToMessage(message, 'Like')}><ThumbsUp size={15} /></ResponseActionButton>
                        <ResponseActionButton label={message.feedback ? 'Revise feedback' : 'Bad response'} className={message.react === 'Dislike' ? 'is-active' : ''} onClick={() => openDislikeFeedback(message)}><ThumbsDown size={15} /></ResponseActionButton>
                        <ResponseActionButton label="Read aloud" className={speakingMessageId === message.id ? 'is-active' : ''} onClick={() => readMessageAloud(message)}><Volume2 size={15} /></ResponseActionButton>
                        {isDraftMessage(message) && (
                          <ResponseActionButton
                            label={downloadingMessageId === message.id ? 'Preparing Word file' : 'Download as Word (.docx)'}
                            disabled={downloadingMessageId === message.id}
                            onClick={() => downloadDraftDocx(message)}
                          >
                            <FileDown size={15} />
                          </ResponseActionButton>
                        )}
                        <ResponseActionButton label="Regenerate response" disabled={streaming} onClick={() => regenerateMessage(message)}><RotateCcw size={15} /></ResponseActionButton>
                        <ResponseActionButton label="Save to case" disabled={savingMessageId === message.id || loadingCaseOptions} onClick={() => saveMessageToCase(message)}>{savingMessageId === message.id ? <Square size={15} /> : <FolderPlus size={15} />}</ResponseActionButton>
                        {sourceIndicator(message) && (
                          <span className={`lex-source-tag lex-source-${sourceIndicator(message).tone}`}>
                            {sourceIndicator(message).tone === 'unverified'
                              ? <AlertTriangle size={13} />
                              : <ShieldCheck size={13} />}
                            {sourceIndicator(message).label}
                            {sourceIndicator(message).count
                              ? ` · ${sourceIndicator(message).count} record${sourceIndicator(message).count === 1 ? '' : 's'}`
                              : ''}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </article>
              })
            ) : (
              hasToken ? null : <div className="lex-empty-state"><Bot size={42} /><strong>Sign In Required</strong><p>Login first so Lex AI can access your chat workspace.</p></div>
            )}
            {streaming && <div className="lex-streaming-line"><AudioLines size={16} />{streamingStage || 'Lex AI is thinking...'}</div>}
            <div ref={messagesEndRef} />
          </div>

          <form className={`lex-premium-composer ${isRecording ? 'is-recording' : ''}`} onSubmit={submitPrompt}>
            {voiceTranscribing && <div className="lex-voice-transcribing" role="status"><AudioLines size={15} />Transcribing recording…</div>}
            <textarea
              aria-label="Ask Lex AI prompt"
              disabled={uploading || isRecording}
              onChange={(event) => {
                setPrompt(event.target.value)
                resizePrompt(event.currentTarget)
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) submitPrompt(event)
              }}
              placeholder={uploading ? 'Uploading...' : isRecording ? `Recording ${recordingLabel}` : 'Ask anything about law, statutes, judgments, drafting, contracts, compliance, litigation, or legal strategy...'}
              ref={promptRef}
              rows={1}
              value={prompt}
            />
            <div className="lex-composer-tools">
              <label className="lex-attach-control">
                <Paperclip size={18} />Attach
                <input
                  accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.jpg,.jpeg,.png,image/*"
                  multiple
                  onChange={(event) => uploadFiles(event.target.files)}
                  ref={fileInputRef}
                  type="file"
                />
              </label>
              {attachments.length > 0 && (
                <div className="lex-composer-attachments" aria-label="Attached files">
                  {attachments.map((file, index) => (
                    <span className="lex-composer-attachment" key={`${file.file}-${index}`}>
                      <Paperclip size={14} />
                      <b>{file.name || 'Attachment'}</b>
                      <Check aria-label="Attached" className="lex-attachment-check" size={15} />
                      <button aria-label={`Remove ${file.name || 'attachment'}`} onClick={() => setAttachments((current) => current.filter((_, itemIndex) => itemIndex !== index))} type="button"><X size={13} /></button>
                    </span>
                  ))}
                </div>
              )}
              {isRecording ? (
                <>
                  <div className="lex-voice-recording" role="status">
                    <span className="lex-voice-pulse" aria-hidden="true"><i /><i /><i /><i /></span>
                    <AudioLines size={17} />
                    <strong>Listening</strong>
                    <time>{recordingLabel}</time>
                  </div>
                  <button aria-label="Cancel recording" className="voice-cancel" onClick={cancelRecording} title="Cancel recording" type="button"><X size={18} /></button>
                  <button aria-label="Stop and transcribe recording" className="voice-stop" onClick={stopRecording} title="Stop and transcribe" type="button"><Square size={15} /><span>Done</span></button>
                </>
              ) : (
                <button aria-label="Start voice input" className="voice-start" disabled={uploading} onClick={startRecording} title="Start voice input" type="button"><Mic size={18} /></button>
              )}
              <button aria-label="Send prompt" className="send" disabled={uploading || isRecording || streaming || (!prompt.trim() && !attachments.length)} type="submit"><Send size={18} /></button>
            </div>
          </form>
        </section>
      </main>

      <aside className={`lex-command-sidebar ${isHistoryOpen ? 'is-open' : ''}`} aria-label="Ask Lex AI sidebar">
        {/* <section>
          <h2>Get Started</h2>
          <button className="lex-side-card" onClick={startNewChat} type="button"><MessageSquareText size={22} /><span><strong>New Chat</strong><small>Start a new legal conversation</small></span></button>
          <label className="lex-sidebar-search">
            <Search size={16} />
            <input onChange={(event) => setSearchQuery(event.target.value)} placeholder="Search chats..." value={searchQuery} />
          </label>
          <button className="lex-side-card" onClick={() => setArchiveMode((current) => !current)} type="button"><Archive size={21} /><span><strong>{archiveMode ? 'All Chats' : 'Archive'}</strong><small>{archiveMode ? 'Return to active chats' : 'View archived chats'}</small></span></button>
        </section> */}

        {/* <section>
          <h2>Cases</h2>
          <label className="lex-sidebar-search">
            <BriefcaseBusiness size={16} />
            <select onChange={(event) => setSelectedCaseId(event.target.value)} value={selectedCaseId}>
              <option value="">Select case for saved AI output</option>
              {cases.map((item) => <option key={item.id} value={item.id}>{item.name || item.case_number || `Case ${item.id}`}</option>)}
            </select>
          </label>
          <Link className="lex-side-card" to="/cases/new"><FolderPlus size={22} /><span><strong>New Case</strong><small>Create a new legal matter</small></span></Link>
          <Link className="lex-side-card" to="/cases"><BriefcaseBusiness size={22} /><span><strong>Recent Cases</strong><small>{cases.length ? `${cases.length} AI cases loaded` : 'View active matters'}</small></span></Link>
        </section> */}

        <section>
          <div className="lex-side-heading">
            <h2>{archiveMode ? 'Archived Chats' : 'Chats'}</h2>
            <div className="lex-chat-list-actions">
              {/* <button aria-label="Close chats" className="lex-mobile-history-close" onClick={() => setIsHistoryOpen(false)} type="button"><X size={16} /></button> */}
              <button aria-label={archiveMode ? 'Active chats' : 'Archived chats'} className={archiveMode ? 'is-active' : ''} onClick={toggleArchiveChats} title={'Archived chats'} type="button"><Archive size={16} /></button>
              <button aria-label="Reset chats" onClick={() => refreshHistory()} title="Reset chats" type="button"><RotateCcw size={15} className={loadingHistory ? 'is-spinning' : ''} /></button>
            </div>
          </div>
          <label className="lex-sidebar-search">
            <Search size={16} />
            <input onChange={(event) => setSearchQuery(event.target.value)} placeholder={archiveMode ? 'Search archived chats...' : 'Search chats...'} value={searchQuery} />
          </label>
          {visibleHistory.length ? (
            <div className="lex-conversation-list">
              {visibleHistory.map((item) => (
                <div className={`lex-conversation-row ${activeChatId === item.id ? 'is-active' : ''}`} key={item.id}>
                  <button className="lex-conversation" onClick={() => openChat(item.id)} type="button">
                    <span className="lex-conversation-title">
                      {item.name
                        ? item.name.length > 23
                          ? `${item.name.slice(0, 28)}...`
                          : item.name
                        : 'Untitled Chat'}
                      {item.is_pinned && <Pin size={13} />}
                    </span>
                    {/* <span>{formatChatTime(item.created_at)}</span> */}
                    {/* <small>{item.is_archive ? 'Archived' : 'Active'}</small> */}
                  </button>
                  <div className="lex-chat-menu">
                    <button aria-label="Chat actions" type="button"><MoreHorizontal size={16} /></button>
                    <div>
                      <button onClick={() => pinChat(item)} type="button">{item.is_pinned ? <PinOff size={14} /> : <Pin size={14} />}{item.is_pinned ? 'Unpin' : 'Pin'}</button>
                      <button onClick={() => archiveChat(item)} type="button"><Archive size={14} />{item.is_archive ? 'Unarchive' : 'Archive'}</button>
                      <button onClick={() => deleteChat(item)} type="button"><Trash2 size={14} />Delete</button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="lex-empty-state">
              <Bot size={42} />
              <strong>No Conversations</strong>
              <p>{searchQuery ? 'No chats match your search.' : 'Your legal research, drafting, and strategy conversations will appear here.'}</p>
              <button onClick={startNewChat} type="button">Start New Chat</button>
            </div>
          )}
        </section>
      </aside>
      {notice && <div className="action-toast" role="status">{notice}</div>}
      {feedbackTarget && (
        <div className="action-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && !feedbackSaving && setFeedbackTarget(null)} role="presentation">
          <form aria-label="Help us improve Lex AI" className="action-modal lex-feedback-modal" onSubmit={submitDislikeFeedback}>
            <div className="action-modal-heading"><span className="action-modal-icon"><ThumbsDown size={21} /></span><div><strong>Help Us Improve Lex AI</strong><p>What went wrong with this response? Select a reason or share more details below.</p></div></div>
            <div className="lex-feedback-reasons">
              {dislikeReasons.map(([value, label]) => <label key={value}><input checked={feedbackReasons.includes(value)} onChange={() => toggleFeedbackReason(value)} type="checkbox" /><span>{label}</span></label>)}
            </div>
            <label className="lex-feedback-details"><span>Additional Details <small>(optional)</small></span><textarea maxLength="4000" onChange={(event) => setFeedbackDetails(event.target.value)} placeholder="Tell us what would have made this response more useful..." value={feedbackDetails} /></label>
            <div className="action-modal-actions"><button className="secondary-button" disabled={feedbackSaving} onClick={() => setFeedbackTarget(null)} type="button">Cancel</button><button className="primary-button local-action-flow" disabled={feedbackSaving || (!feedbackReasons.length && !feedbackDetails.trim())} type="submit">{feedbackSaving ? 'Submitting...' : feedbackTarget.feedback ? 'Update Feedback' : 'Submit Feedback'}</button></div>
          </form>
        </div>
      )}
      {saveTarget && (
        <div className="action-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && !savingMessageId && setSaveTarget(null)} role="presentation">
          <form aria-label="Save Lex AI response to case" className="action-modal lex-save-document-modal" onSubmit={submitSaveToCase}>
            <div className="action-modal-heading"><span className="action-modal-icon"><FolderPlus size={21} /></span><div><strong>Save response as a document</strong><p>Choose the case and name the file to add it to the case Documents section.</p></div></div>
            <label className="lex-feedback-details"><span>Existing case</span><select required onChange={(event) => {
              const caseId = event.target.value
              const targetCase = cases.find((item) => String(item.id) === String(caseId))
              setSaveTarget((current) => current ? {
                ...current,
                caseId,
                caseName: targetCase?.name || targetCase?.case_number || '',
              } : current)
            }} value={saveTarget.caseId}>
              <option value="">{cases.length ? 'Select a case' : 'No cases available'}</option>
              {cases.map((item) => <option key={item.id} value={item.id}>{item.name || item.case_number || `Case ${item.id}`}</option>)}
            </select></label>
            <label className="lex-feedback-details"><span>Document name</span><input autoFocus maxLength={180} onChange={(event) => setSaveFileName(event.target.value)} placeholder="e.g. Constitution research notes" value={saveFileName} /></label>
            <p className="lex-save-document-help">The response is saved as a plain-text document in the case’s Documents section.</p>
            <div className="action-modal-actions"><button className="secondary-button" disabled={Boolean(savingMessageId) || loadingCaseOptions} onClick={() => setSaveTarget(null)} type="button">Cancel</button><button className="primary-button local-action-flow" disabled={Boolean(savingMessageId) || loadingCaseOptions || !saveTarget.caseId || !saveFileName.trim()} type="submit">{savingMessageId ? 'Saving...' : 'Save document'}</button></div>
          </form>
        </div>
      )}
    </section>
  )
}

export default AskLexAI
