import {
  Archive,
  ArrowLeft,
  AudioLines,
  Bot,
  BriefcaseBusiness,
  Check,
  ChevronLeft,
  ChevronRight,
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
  Plus,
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
import { NEW_CHAT_EVENT } from '../../@utils/lexAiEvents'
import { formatDateTime } from '../../utils/datePreferences'

/**
 * The four landing cards, each with the prompt it writes into the composer.
 *
 * They were buttons that did nothing, which is the first thing a new user
 * clicks. A card now only fills the prompt box and focuses it: it never sends
 * on its own, so the lawyer still edits the question before asking it.
 */
const modes = [
  [
    'Legal Research',
    'Search statutes, case law, precedents, and regulations.',
    Search,
    'Research for me: ',
  ],
  [
    'Drafting',
    'Generate petitions, contracts, notices, agreements, replies, and applications.',
    PencilLine,
    'Draft for me: ',
  ],
  [
    'Document Review',
    'Review documents, identify risks, summarize content, and extract clauses.',
    FileCheck2,
    'Review this document and list the risks and key clauses: ',
  ],
  [
    'Legal Strategy',
    'Analyze facts and generate legal arguments, defenses, and litigation strategies.',
    ShieldCheck,
    'These are the facts of my case. Give me the arguments, defences and strategy: ',
  ],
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
/** A turn where the model returned nothing: an error, not an answer. */
function isFailedTurn(message) {
  return (message?.metadata?.status || '') === 'model_unavailable'
}

/**
 * The sentence shown above an answer the database did not back, or "".
 *
 * Driven by the stored status rather than by the answer text, so an answer
 * written months ago reads the same as one written now. A QA re-test found
 * the two drifting apart: new answers carried a small tag at the bottom,
 * older ones a large block at the top.
 */
function unverifiedNotice(message) {
  const status = message?.metadata?.status || ''
  if (status === 'general_knowledge') {
    return 'Not checked against the Legal World database. Verify every section number and citation before you rely on it.'
  }
  if (status === 'no_verified_evidence') {
    return 'No verified material in the Legal World database matched this question.'
  }
  return ''
}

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
  // Not a gap in the corpus and not an answer: the model could not be
  // reached. Marked differently so it is not read as "the law says nothing".
  if (metadata.status === 'model_unavailable') {
    return { tone: 'failed', label: 'No answer · the AI model could not be reached' }
  }
  return null
}

/**
 * Every version of an answer, oldest first, with the live one last.
 *
 * Regeneration keeps the answer it replaced on the message, so the lawyer can
 * see that the same question produced materially different legal advice
 * rather than silently losing the first reply.
 */
function messageVersions(message) {
  const previous = Array.isArray(message.metadata?.previous_versions)
    ? message.metadata.previous_versions
    : []
  return [
    ...previous.map((item) => ({ text: item.text || '', metadata: item.metadata || {} })),
    { text: message.token || message.data || '', metadata: message.metadata || {} },
  ]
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
  return formatDateTime(date)
}

/**
 * dir="auto" makes the browser pick the direction from the first strong
 * character of the text, so an Urdu answer reads right-to-left with its
 * bullets and punctuation on the correct side, and an English one is
 * untouched. It is set here rather than on the page because a single chat
 * mixes both languages, often in the same thread.
 */
function MarkdownText({ text = '' }) {
  return (
    <div className="lex-markdown" dir="auto">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{String(text)}</ReactMarkdown>
    </div>
  )
}

function AskLexAI() {
  const location = useLocation()
  const navigate = useNavigate()
  const caseIdFromRoute = new URLSearchParams(location.search).get('caseId') || ''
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
  const [isConversationExpanded, setIsConversationExpanded] = useState(false)
  const [isRecording, setIsRecording] = useState(false)
  const [isHistoryOpen, setIsHistoryOpen] = useState(false)
  const [loadingChat, setLoadingChat] = useState(false)
  const [loadingHistory, setLoadingHistory] = useState(false)
  const [messages, setMessages] = useState([])
  const [notice, setNotice] = useState('')
  const [menuDirection, setMenuDirection] = useState('down')
  const [openMenuId, setOpenMenuId] = useState('')
  const [prompt, setPrompt] = useState('')
  const [renameTarget, setRenameTarget] = useState(null)
  const [renameValue, setRenameValue] = useState('')
  const [renameSaving, setRenameSaving] = useState(false)
  const [recordingTime, setRecordingTime] = useState(0)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCaseId, setSelectedCaseId] = useState(caseIdFromRoute)
  const [saveTarget, setSaveTarget] = useState(null)
  const [saveFileName, setSaveFileName] = useState('')
  const [loadingCaseOptions, setLoadingCaseOptions] = useState(false)
  const [downloadingMessageId, setDownloadingMessageId] = useState('')
  const [savingMessageId, setSavingMessageId] = useState('')
  const [speakingMessageId, setSpeakingMessageId] = useState('')
  const [answerLanguage, setAnswerLanguage] = useState(
    () => window.localStorage.getItem('lex-ai:answer-language') || '',
  )
  const [tipDismissed, setTipDismissed] = useState(
    () => window.localStorage.getItem('lex-ai:tip-seen') === '1',
  )
  const [draftText, setDraftText] = useState('')
  const [streaming, setStreaming] = useState(false)
  const [streamingStage, setStreamingStage] = useState('')
  const [uploading, setUploading] = useState(false)
  const [versionIndex, setVersionIndex] = useState({})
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
  const selectedCase = useMemo(
    () => cases.find((item) => String(item.id) === String(selectedCaseId)),
    [cases, selectedCaseId],
  )

  // A case opened from its workspace arrives with `?caseId=`. Keep the
  // selection in sync with the route so the same Ask Lex page also works
  // when a lawyer changes case from the selector below.
  useEffect(() => {
    setSelectedCaseId(caseIdFromRoute)
  }, [caseIdFromRoute])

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

  // A capability card writes its opening line into the composer and puts the
  // caret at the end, so the lawyer continues the sentence rather than
  // deleting whatever was prefilled.
  const applyStarterPrompt = (starterPrompt) => {
    setPrompt(starterPrompt)
    window.requestAnimationFrame(() => {
      const element = promptRef.current
      if (!element) return
      element.focus()
      element.setSelectionRange(starterPrompt.length, starterPrompt.length)
      resizePrompt(element)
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

  // A Briefcase document is attached by reference: the server checks access
  // and reads the file from Briefcase itself, so no copy is uploaded and no
  // storage address reaches the chat.
  const importBriefcaseAttachment = (document) => {
    if (!document?.id) return
    if (!hasToken) {
      showNotice('Please sign in before analyzing a document.')
      return
    }
    const name = document.name || 'Briefcase document'
    setAttachments((current) => [
      ...current.filter((item) => String(item.briefcase_file_id) !== String(document.id)),
      { briefcase_file_id: document.id, name, type: document.type || '' },
    ])
    showNotice(`${name} is attached. Ask Lex AI a question when you're ready.`)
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

      const caseFacts = selectedCase
        ? [
            `Case: ${selectedCase.name || selectedCase.case_title || `Case ${selectedCase.id}`}`,
            selectedCase.case_no || selectedCase.case_number ? `Case number: ${selectedCase.case_no || selectedCase.case_number}` : '',
            selectedCase.client_name || selectedCase.client_display_name ? `Client: ${selectedCase.client_name || selectedCase.client_display_name}` : '',
            selectedCase.court ? `Court: ${selectedCase.court}` : '',
            selectedCase.status ? `Status: ${selectedCase.status}` : '',
          ].filter(Boolean).join('\n')
        : ''
      const questionWithContext = caseFacts
        ? `Use the following case context when answering. Do not invent missing facts.\n${caseFacts}\n\nQuestion: ${cleanPrompt}`
        : cleanPrompt

      const payload = {
        attachments: promptAttachments.map((item) => (item.briefcase_file_id
          ? { briefcase_file_id: item.briefcase_file_id, name: item.name, type: item.type }
          : { file: item.file, name: item.name, type: item.type })),
        question: questionWithContext,
        sender: '',
        // '' means follow the question's own language, which is the default.
        answer_language: answerLanguage,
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

  // The menu drops down unless the row is close to the bottom of the window,
  // where it would be clipped; there it opens upwards instead.
  const MENU_HEIGHT = 190

  const toggleChatMenu = (item, trigger) => {
    const id = String(item.id)
    if (openMenuId === id) {
      setOpenMenuId('')
      return
    }
    const spaceBelow = window.innerHeight - trigger.getBoundingClientRect().bottom
    setMenuDirection(spaceBelow < MENU_HEIGHT ? 'up' : 'down')
    setOpenMenuId(id)
  }

  // Every row-menu action closes the menu first. Leaving it open after Pin
  // meant the next click landed on whichever item had moved under the cursor
  // when the list re-sorted.
  const runChatAction = (item, action) => {
    setOpenMenuId('')
    return action(item)
  }

  const openRenameChat = (item) => {
    setRenameTarget(item)
    setRenameValue(item.name || '')
  }

  const submitRenameChat = async (event) => {
    event.preventDefault()
    const name = renameValue.trim()
    if (!renameTarget || !name) return
    setRenameSaving(true)
    try {
      await apiRequest(`/ai/chat/${renameTarget.id}/`, {
        body: JSON.stringify({ name }),
        method: 'PUT',
      })
      setRenameTarget(null)
      showNotice('Chat renamed.')
      refreshHistory()
    } catch (error) {
      showNotice(error.message)
    } finally {
      setRenameSaving(false)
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

  // Copy puts the answer on the clipboard and nothing else. The source line
  // belongs on the page, beside these buttons; prefixing it to the copied
  // text turned every paste into a disclaimer with an answer attached.
  const copyMessage = async (message, renderedElement) => {
    const text = message.token || message.data || ''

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
          await navigator.clipboard.write([new window.ClipboardItem({
            'text/html': new Blob([html], { type: 'text/html' }),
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
    const spoken = message.token || message.data || ''
    const speech = new SpeechSynthesisUtterance(spoken)
    // Without this the browser reads Urdu with its default voice, which on
    // most machines is English: the letters are sounded out one at a time
    // and the result is unusable. Urdu first, then Arabic-script fallback,
    // because a device with no ur-PK voice often still has ar.
    if (/[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/.test(spoken)) {
      const voices = window.speechSynthesis.getVoices() || []
      const urdu = voices.find((voice) => /^ur\b/i.test(voice.lang || ''))
      const arabic = voices.find((voice) => /^ar\b/i.test(voice.lang || ''))
      if (urdu || arabic) speech.voice = urdu || arabic
      speech.lang = (urdu || arabic)?.lang || 'ur-PK'
    } else {
      speech.lang = 'en-US'
    }
    speech.onend = () => setSpeakingMessageId('')
    speech.onerror = () => setSpeakingMessageId('')
    setSpeakingMessageId(message.id)
    window.speechSynthesis.speak(speech)
  }

  const chooseAnswerLanguage = (value) => {
    setAnswerLanguage(value)
    if (value) window.localStorage.setItem('lex-ai:answer-language', value)
    else window.localStorage.removeItem('lex-ai:answer-language')
  }

  const dismissTip = () => {
    setTipDismissed(true)
    window.localStorage.setItem('lex-ai:tip-seen', '1')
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

  // Stop asks the worker to abandon the answer it is building. The socket is
  // left open so the chat stays usable; the server replies with a Stopped
  // status and nothing is saved.
  const stopGenerating = () => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ stop: true }))
    }
    setStreaming(false)
    setStreamingStage('')
    showNotice('Stopped.')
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
    const toBriefcase = saveTarget?.destination === 'briefcase'
    if (!toBriefcase && !saveTarget?.caseId) {
      showNotice('Select an existing case first.')
      return
    }
    if (!fileName) return

    const { message, caseId } = saveTarget
    setSavingMessageId(message.id)
    try {
      const content = message.token || message.data || ''
      if (toBriefcase) {
        await apiRequest('/lexai/save-to-briefcase/', {
          method: 'POST',
          body: JSON.stringify({ title: fileName, file_name: fileName, content }),
        })
      } else {
        await apiRequest(`/case-management/cases/${caseId}/documents/from-ai/`, {
          method: 'POST',
          body: JSON.stringify({ title: fileName, file_name: fileName, content }),
        })
      }
      setSaveTarget(null)
      setSaveFileName('')
      showNotice(toBriefcase
        ? 'AI output saved to My Briefcase.'
        : 'AI output saved as a document in the selected case.')
    } catch (error) {
      showNotice(error.message)
    } finally {
      setSavingMessageId('')
    }
  }

  useEffect(() => {
    refreshHistory()
  }, [])

  // The header button asks for a blank chat, including when this page is
  // already open.
  useEffect(() => {
    const openBlankChat = () => {
      if (hasToken) startNewChat()
    }
    window.addEventListener(NEW_CHAT_EVENT, openBlankChat)
    return () => window.removeEventListener(NEW_CHAT_EVENT, openBlankChat)
  })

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
        // The answer being regenerated stays on screen, marked, until the new
        // one arrives. Blanking it left an empty bubble with live action
        // icons for about thirty seconds, and if the regeneration failed the
        // first answer was gone for good.
        if (incoming.regenerate_message_id) {
          const regeneratingId = String(incoming.regenerate_message_id)
          setMessages((current) => current.map((item) => (
            String(item.id) === regeneratingId
              ? { ...item, isRegenerating: true }
              : item
          )))
        }
      }
      // Draft frames carry no id: they are the answer being written, not a
      // stored message. Kept in their own state so the id-keyed handler
      // below does not append a new bubble per token, and so the verified
      // answer can replace the draft wholesale when it arrives.
      if (incoming.status === 'Draft') {
        setStreaming(true)
        setDraftText((current) => current + (incoming.token || ''))
        return
      }
      if (incoming.token && incoming.id) {
        // The checked answer is here, so the draft has served its purpose.
        setDraftText('')
        setMessages((current) => {
          const existingIndex = current.findIndex((item) => item.id === incoming.id)
          if (existingIndex === -1) {
            return [...current, { ...incoming, created_at: new Date().toISOString() }]
          }

          const next = [...current]
          const previous = next[existingIndex]
          // The first chunk of a regeneration replaces the old answer; the
          // rest append to it. Appending the first chunk too would have run
          // the new answer onto the end of the one it replaces.
          const carried = previous.isRegenerating ? '' : (previous.token || '')
          next[existingIndex] = {
            ...previous,
            isRegenerating: false,
            data: previous.isRegenerating ? '' : previous.data,
            token: `${carried}${incoming.token}`,
            metadata: previous.isRegenerating
              ? (incoming.metadata || {})
              : { ...previous.metadata, ...incoming.metadata },
          }
          return next
        })
      }
      if (incoming.status === 'Done') {
        setStreaming(false)
        setStreamingStage('')
        setDraftText('')
        refreshHistory()
      }
      if (incoming.status === 'Error') {
        setStreaming(false)
        setStreamingStage('')
        setDraftText('')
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
    if (!openMenuId) return undefined
    const closeMenu = (event) => {
      if (!event.target.closest?.('.lex-chat-menu')) setOpenMenuId('')
    }
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setOpenMenuId('')
    }
    document.addEventListener('mousedown', closeMenu)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('mousedown', closeMenu)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [openMenuId])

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
  // Switching the list between active and archived changes which chats are
  // listed, not which one is being read. Closing the open conversation here
  // threw away the answer the lawyer was looking at.
  const toggleArchiveChats = () => {
    const nextArchiveMode = !archiveMode
    setArchiveMode(nextArchiveMode)
    setOpenMenuId('')
    refreshHistory(searchQuery, nextArchiveMode)
  }

  return (
    <section className={`lex-command-page lex-integrated-page${isConversationExpanded ? ' is-conversation-expanded' : ''}`} aria-label="Ask Lex AI workspace">
      <main className="lex-command-main">
        <div className="lex-mobile-topline">
          <Link className="add-case-back page-header-back lex-back-link" state={{ preserveListState: true }} to="/dashboard"><ArrowLeft size={14} />Back to Dashboard</Link>
          <button aria-expanded={isHistoryOpen} className="lex-mobile-history-toggle" onClick={() => setIsHistoryOpen(true)} type="button"><Archive size={16} />Chats</button>
        </div>

        <section className={`lex-command-hero ${messages.length ? 'has-chat' : ''}${isConversationExpanded ? ' is-conversation-expanded' : ''}`} aria-label="Ask Lex AI command center">
          {messages.length > 0 && !loadingChat && (
            <button
              aria-label={isConversationExpanded ? 'Minimize conversation' : 'Maximize conversation'}
              aria-pressed={isConversationExpanded}
              className="lex-conversation-size-control"
              onClick={() => setIsConversationExpanded((current) => !current)}
              title={isConversationExpanded ? 'Minimize conversation' : 'Maximize conversation'}
              type="button"
            >
              {isConversationExpanded ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
              <span>{isConversationExpanded ? 'Minimize' : 'Maximize'}</span>
            </button>
          )}
          {!messages.length && !loadingChat && (
            <div className="lex-intro">
              <div className="lex-brand-mark">
                <img alt="Legal World" src="/legal-world-logo.jpg" />
              </div>
              <h1>Ask Lex AI</h1>
              <p>AI Legal Research, Drafting &amp; Case Intelligence Assistant</p>

              {/* Shown once. The two things a new reader cannot guess and
                  that the audit found them getting wrong: naming the
                  province changes the answer, and an answer without the
                  green verified tag has not been checked against the
                  database. */}
              {!tipDismissed && (
                <div className="lex-first-use-tip" role="note">
                  <Info aria-hidden="true" size={16} />
                  <p>
                    Name the province and the dates in your question — rent, tenancy, family
                    and land law differ by province. Answers tagged{' '}
                    <strong>Database-verified</strong> are backed by stored sources; others
                    come from general model knowledge, so check them before use.
                  </p>
                  <button onClick={dismissTip} type="button" aria-label="Dismiss tip">
                    <X size={15} />
                  </button>
                </div>
              )}

              <div className="lex-action-grid" aria-label="Ask Lex AI actions">
                {modes.map(([title, description, Icon, starterPrompt]) => (
                  <button
                    className="lex-action-card local-action-flow"
                    key={title}
                    onClick={() => applyStarterPrompt(starterPrompt)}
                    type="button"
                  >
                    <span><Icon aria-hidden="true" size={26} /></span>
                    <strong>{title}</strong>
                    <small>{description}</small>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="lex-live-chat" aria-live="polite">
            {loadingChat ? (
              <div className="lex-empty-state"><Bot size={42} /><strong>Loading Chat</strong><p>Fetching your Lex AI conversation.</p></div>
            ) : messages.length ? (
              messages.map((message) => {
                const responseId = String(message.id || `${message.created_at}-${message.token}`)
                const versions = messageVersions(message)
                const selectedVersion = Math.min(versionIndex[responseId] ?? versions.length - 1, versions.length - 1)
                // What this bubble shows: the live answer, or an earlier one
                // the reader stepped back to. Actions stay bound to `message`.
                const shown = { ...message, token: versions[selectedVersion].text, data: '', metadata: versions[selectedVersion].metadata }
                return <article className={`lex-chat-message ${message.is_question ? 'is-user' : 'is-ai'}${message.isRegenerating ? ' is-regenerating' : ''}`} key={responseId}>
                  <span className="lex-chat-avatar">{message.is_question ? 'You' : <Bot size={18} />}</span>
                  <div>
                    <div className="lex-chat-meta">
                      <strong>{message.is_question ? 'You' : 'Lex AI'}</strong>
                      <time>{formatChatTime(message.created_at)}</time>
                    </div>
                    <div className="lex-chat-bubble">
                      {/* AI-10: one treatment for every unverified answer.
                          A QA re-test found the warning as a small tag at
                          the bottom on new answers and a large block at the
                          top on older ones. This is driven by the status
                          rather than by the answer text, so old and new read
                          the same, and it sits above the answer because that
                          is where it changes how the answer is read. */}
                      {!message.is_question && unverifiedNotice(shown) && (
                        <div className="lex-unverified-banner" role="note">
                          <AlertTriangle size={15} />
                          <span>{unverifiedNotice(shown)}</span>
                        </div>
                      )}
                      {message.is_question ? (
                        <p className="lex-plain-text" dir="auto">{message.token || message.data}</p>
                      ) : (
                        <MarkdownText text={shown.token} />
                      )}
                      {!message.is_question && citatorFlagsFor(shown).length > 0 && (
                        <div
                          className={`lex-citator-notice ${shown.metadata?.citator_severity === 'negative' ? 'is-negative' : 'is-caution'}`}
                          role="note"
                        >
                          <strong><AlertTriangle size={14} />Citator check</strong>
                          <ul>
                            {citatorFlagsFor(shown).map((flag, index) => (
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
                        && ['no_verified_evidence', 'general_knowledge'].includes(shown.metadata?.status)
                        && shown.metadata?.near_misses?.length > 0 && (
                        <div className="lex-near-misses" role="note">
                          <strong><Info size={14} />Related records not yet usable as evidence</strong>
                          <ul>
                            {shown.metadata.near_misses.map((item, index) => (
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
                      {/* A source the lawyer cannot read is not a source. Each
                          one opens the passage the answer was built on, and
                          links out to the official text when the record has a
                          URL. Items with neither are no longer painted the
                          same blue as a link. */}
                      {!message.is_question && shown.metadata?.sources?.length > 0 && (
                        <div className="lex-answer-sources" aria-label="Legal sources used">
                          <strong>Sources</strong>
                          {shown.metadata.sources.map((source, index) => {
                            const detail = source.citation || source.provision || source.case_number || source.record_type
                            const label = `${source.marker || `S${index + 1}`} · ${source.title || 'Legal record'}${detail ? ` — ${detail}` : ''}`
                            const excerpt = (source.text || '').trim()
                            return (
                              <details className="lex-source-item" key={`${source.document_id || index}-${index}`}>
                                <summary dir="auto">{label}</summary>
                                <div className="lex-source-body">
                                  {excerpt
                                    ? <blockquote dir="auto">{excerpt}</blockquote>
                                    : <p className="lex-source-empty">The stored text for this record is not available here.</p>}
                                  {source.source_url && (
                                    <a href={source.source_url} rel="noreferrer" target="_blank">Open the official source</a>
                                  )}
                                </div>
                              </details>
                            )
                          })}
                        </div>
                      )}
                      {message.attachments?.length > 0 && (
                        <div className="lex-message-files">
                          {message.attachments.map((item, index) => <span key={`${item.briefcase_file_id || item.file}-${index}`}><Paperclip size={13} />{item.name || 'Attachment'}</span>)}
                        </div>
                      )}
                    </div>
                    {!message.is_question && versions.length > 1 && (
                      <div className="lex-version-switch" role="group" aria-label="Answer versions">
                        <button
                          aria-label="Previous version"
                          disabled={selectedVersion === 0}
                          onClick={() => setVersionIndex((current) => ({ ...current, [responseId]: selectedVersion - 1 }))}
                          type="button"
                        >
                          <ChevronLeft size={14} />
                        </button>
                        <span>{selectedVersion + 1} of {versions.length}</span>
                        <button
                          aria-label="Next version"
                          disabled={selectedVersion === versions.length - 1}
                          onClick={() => setVersionIndex((current) => ({ ...current, [responseId]: selectedVersion + 1 }))}
                          type="button"
                        >
                          <ChevronRight size={14} />
                        </button>
                      </div>
                    )}
                    {!message.is_question && (
                      <div className="lex-message-actions">
                        {/* A turn that produced no answer has nothing to copy,
                            rate, read aloud or file to a case. Offering those
                            invites a lawyer to save an error message into a
                            matter. Regenerate stays: it is the one action that
                            helps, and it is what worked in QA. */}
                        {!isFailedTurn(shown) && <>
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
                        </>}
                        <ResponseActionButton label="Regenerate response" disabled={streaming} onClick={() => regenerateMessage(message)}><RotateCcw size={15} /></ResponseActionButton>
                        {!isFailedTurn(shown) && <ResponseActionButton label="Save to case" disabled={savingMessageId === message.id || loadingCaseOptions} onClick={() => saveMessageToCase(message)}>{savingMessageId === message.id ? <Square size={15} /> : <FolderPlus size={15} />}</ResponseActionButton>}
                        {sourceIndicator(shown) && (
                          <span className={`lex-source-tag lex-source-${sourceIndicator(shown).tone}`}>
                            {sourceIndicator(shown).tone === 'unverified'
                              ? <AlertTriangle size={13} />
                              : <ShieldCheck size={13} />}
                            {sourceIndicator(shown).label}
                            {sourceIndicator(shown).count
                              ? ` · ${sourceIndicator(shown).count} record${sourceIndicator(shown).count === 1 ? '' : 's'}`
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
            {/* The answer as it is written, before the citation and statute
                checks have run. Marked unmistakably: what is on screen here
                may still contain a citation the checks are about to flag,
                and it is replaced by the verified answer a moment later. */}
            {draftText && (
              <div className="lex-draft" role="status" aria-live="polite" aria-atomic="false">
                <div className="lex-draft-banner">
                  <PencilLine size={14} />
                  <strong>Writing — not checked yet</strong>
                  <span>Citations and section numbers are verified once this finishes.</span>
                </div>
                <div className="lex-draft-body" dir="auto">{draftText}</div>
              </div>
            )}
            {streaming && <div className="lex-streaming-line"><AudioLines size={16} />{streamingStage || 'Lex AI is thinking...'}</div>}
            <div ref={messagesEndRef} />
          </div>

          <form className={`lex-premium-composer ${isRecording ? 'is-recording' : ''}`} onSubmit={submitPrompt}>
            {voiceTranscribing && <div className="lex-voice-transcribing" role="status"><AudioLines size={15} />Transcribing recording…</div>}
            <textarea
              aria-label="Ask Lex AI prompt"
              dir="auto"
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
              {/* A bilingual lawyer often types the question in English and
                  wants the answer in Urdu to read to a client. Following the
                  question cannot express that, so it is asked for here. */}
              <div className="lex-answer-language" role="group" aria-label="Answer language">
                {[['', 'Auto'], ['en', 'English'], ['ur', 'اردو']].map(([value, label]) => (
                  <button
                    aria-pressed={answerLanguage === value}
                    className={answerLanguage === value ? 'is-active' : ''}
                    key={value || 'auto'}
                    onClick={() => chooseAnswerLanguage(value)}
                    title={value ? `Answer in ${label}` : 'Answer in the language of the question'}
                    type="button"
                  >
                    {label}
                  </button>
                ))}
              </div>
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
                    <span className="lex-composer-attachment" key={`${file.briefcase_file_id || file.file}-${index}`}>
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
              {streaming ? (
                <button aria-label="Stop generating" className="send lex-stop-button" onClick={stopGenerating} title="Stop generating" type="button"><Square size={16} /><span>Stop</span></button>
              ) : (
                <button aria-label="Send prompt" className="send" disabled={uploading || isRecording || (!prompt.trim() && !attachments.length)} type="submit"><Send size={18} /></button>
              )}
            </div>
          </form>
        </section>
      </main>

      {isHistoryOpen && (
        <div
          className="lex-sidebar-backdrop"
          role="presentation"
          onMouseDown={() => setIsHistoryOpen(false)}
        />
      )}
      <aside className={`lex-command-sidebar ${isHistoryOpen ? 'is-open' : ''}`} aria-label="Ask Lex AI sidebar">
        <section className="lex-case-context">
          <div>
            <strong>Case context</strong>
            <span>{selectedCase ? 'Lex will use this case when answering and saving output.' : 'Optional — choose a case for context and Save to case.'}</span>
          </div>
          <label className="lex-sidebar-search">
            <BriefcaseBusiness size={16} />
            <select aria-label="Case context" onChange={(event) => setSelectedCaseId(event.target.value)} value={selectedCaseId}>
              <option value="">No case selected</option>
              {cases.map((item) => <option key={item.id} value={item.id}>{item.name || item.case_title || item.case_number || `Case ${item.id}`}</option>)}
            </select>
          </label>
          {selectedCase && <Link className="lex-side-card" to={`/cases/${selectedCase.id}`}><BriefcaseBusiness size={18} /><span><strong>{selectedCase.name || selectedCase.case_title || `Case ${selectedCase.id}`}</strong><small>{selectedCase.case_no || selectedCase.case_number || 'Selected case'}</small></span></Link>}
        </section>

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
          <button className="lex-new-chat-button" onClick={startNewChat} type="button">
            <Plus size={16} />New chat
          </button>
          <div className="lex-side-heading">
            <h2>{archiveMode ? 'Archived Chats' : 'Chats'}</h2>
            <div className="lex-chat-list-actions">
              <button aria-label="Close chats" className="lex-mobile-history-close" onClick={() => setIsHistoryOpen(false)} type="button"><X size={16} /></button>
              <button aria-label={archiveMode ? 'Active chats' : 'Archived chats'} className={archiveMode ? 'is-active' : ''} onClick={toggleArchiveChats} title={'Archived chats'} type="button"><Archive size={16} /></button>
              <button aria-label="Refresh chat list" onClick={() => refreshHistory()} title="Refresh chat list" type="button"><RotateCcw size={15} className={loadingHistory ? 'is-spinning' : ''} /></button>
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
                    {/* The title is trimmed by CSS, not by slicing the string.
                        Cutting Urdu by character count removed its opening
                        words, because the visual end of an RTL title is the
                        start of the text. */}
                    <span className="lex-conversation-title" dir="auto">
                      <bdi>{item.name || 'Untitled Chat'}</bdi>
                      {item.is_pinned && <Pin size={13} />}
                    </span>
                  </button>
                  <div className={`lex-chat-menu ${openMenuId === String(item.id) ? 'is-open' : ''}${menuDirection === 'up' && openMenuId === String(item.id) ? ' is-up' : ''}`}>
                    <button
                      aria-expanded={openMenuId === String(item.id)}
                      aria-label="Chat actions"
                      onClick={(event) => toggleChatMenu(item, event.currentTarget)}
                      type="button"
                    >
                      <MoreHorizontal size={16} />
                    </button>
                    <div role="menu">
                      <button onClick={() => runChatAction(item, pinChat)} role="menuitem" type="button">{item.is_pinned ? <PinOff size={14} /> : <Pin size={14} />}{item.is_pinned ? 'Unpin' : 'Pin'}</button>
                      <button onClick={() => runChatAction(item, openRenameChat)} role="menuitem" type="button"><PencilLine size={14} />Rename</button>
                      <button onClick={() => runChatAction(item, archiveChat)} role="menuitem" type="button"><Archive size={14} />{item.is_archive ? 'Unarchive' : 'Archive'}</button>
                      <button onClick={() => runChatAction(item, deleteChat)} role="menuitem" type="button"><Trash2 size={14} />Delete</button>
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
      {renameTarget && (
        <div className="action-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && !renameSaving && setRenameTarget(null)} role="presentation">
          <form aria-label="Rename chat" className="action-modal" onSubmit={submitRenameChat}>
            <div className="action-modal-heading"><span className="action-modal-icon"><PencilLine size={21} /></span><div><strong>Rename chat</strong><p>Give this conversation a name you will recognise later.</p></div></div>
            <label className="lex-feedback-details">
              <span>Chat name</span>
              <input autoFocus dir="auto" maxLength={180} onChange={(event) => setRenameValue(event.target.value)} placeholder="e.g. Narcotics bail research" value={renameValue} />
            </label>
            <div className="action-modal-actions"><button className="secondary-button" disabled={renameSaving} onClick={() => setRenameTarget(null)} type="button">Cancel</button><button className="primary-button local-action-flow" disabled={renameSaving || !renameValue.trim()} type="submit">{renameSaving ? 'Saving...' : 'Rename'}</button></div>
          </form>
        </div>
      )}
      {feedbackTarget && (
        <div className="action-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && !feedbackSaving && setFeedbackTarget(null)} role="presentation">
          <form aria-label="Help us improve Lex AI" className="action-modal lex-feedback-modal" onSubmit={submitDislikeFeedback}>
            <div className="action-modal-heading"><span className="action-modal-icon"><ThumbsDown size={21} /></span><div><strong>Help Us Improve Lex AI</strong><p>What went wrong with this response? Select a reason or share more details below.</p></div></div>
            <div className="lex-feedback-reasons">
              {dislikeReasons.map(([value, label]) => <label key={value}><input checked={feedbackReasons.includes(value)} onChange={() => toggleFeedbackReason(value)} type="checkbox" /><span>{label}</span></label>)}
            </div>
            <label className="lex-feedback-details"><span>Additional Details <small>(optional)</small></span><textarea maxLength="4000" onChange={(event) => setFeedbackDetails(event.target.value)} placeholder="Tell us what would have made this response more useful..." value={feedbackDetails} /></label>
            <div className="action-modal-actions">
              {!feedbackReasons.length && !feedbackDetails.trim() && (
                <p className="lex-feedback-hint" role="note">Choose a reason, or write what went wrong, to submit.</p>
              )}
              <button className="secondary-button" disabled={feedbackSaving} onClick={() => setFeedbackTarget(null)} type="button">Cancel</button>
              <button className="primary-button local-action-flow" disabled={feedbackSaving || (!feedbackReasons.length && !feedbackDetails.trim())} type="submit">{feedbackSaving ? 'Submitting...' : feedbackTarget.feedback ? 'Update Feedback' : 'Submit Feedback'}</button>
            </div>
          </form>
        </div>
      )}
      {saveTarget && (
        <div className="action-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && !savingMessageId && setSaveTarget(null)} role="presentation">
          <form aria-label="Save Lex AI response to case" className="action-modal lex-save-document-modal" onSubmit={submitSaveToCase}>
            <div className="action-modal-heading"><span className="action-modal-icon"><FolderPlus size={21} /></span><div><strong>Save response as a document</strong><p>File it against a case, or keep it in My Briefcase.</p></div></div>
            {/* Research is not always about a matter that has been opened. */}
            <div className="lex-save-destination" role="radiogroup" aria-label="Where to save">
              <label>
                <input
                  checked={saveTarget.destination !== 'briefcase'}
                  name="lex-save-destination"
                  onChange={() => setSaveTarget((current) => current ? { ...current, destination: 'case' } : current)}
                  type="radio"
                />
                <span><BriefcaseBusiness size={15} />A case</span>
              </label>
              <label>
                <input
                  checked={saveTarget.destination === 'briefcase'}
                  name="lex-save-destination"
                  onChange={() => setSaveTarget((current) => current ? { ...current, destination: 'briefcase' } : current)}
                  type="radio"
                />
                <span><Archive size={15} />My Briefcase</span>
              </label>
            </div>
            {saveTarget.destination !== 'briefcase' && (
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
              {cases.map((item) => (
                <option key={item.id} value={item.id}>
                  {`${item.name || item.case_number || `Case ${item.id}`}${item.status ? ` — ${item.status}` : ''}`}
                </option>
              ))}
            </select></label>
            )}
            <label className="lex-feedback-details"><span>Document name</span><input autoFocus maxLength={180} onChange={(event) => setSaveFileName(event.target.value)} placeholder="e.g. Constitution research notes" value={saveFileName} /></label>
            <p className="lex-save-document-help">{saveTarget.destination === 'briefcase' ? 'The response is saved as a plain-text document in a “Lex AI Research” folder in My Briefcase.' : 'The response is saved as a plain-text document in the case’s Documents section.'}</p>
            <div className="action-modal-actions"><button className="secondary-button" disabled={Boolean(savingMessageId) || loadingCaseOptions} onClick={() => setSaveTarget(null)} type="button">Cancel</button><button className="primary-button local-action-flow" disabled={Boolean(savingMessageId) || loadingCaseOptions || (saveTarget.destination !== 'briefcase' && !saveTarget.caseId) || !saveFileName.trim()} type="submit">{savingMessageId ? 'Saving...' : 'Save document'}</button></div>
          </form>
        </div>
      )}
    </section>
  )
}

export default AskLexAI
