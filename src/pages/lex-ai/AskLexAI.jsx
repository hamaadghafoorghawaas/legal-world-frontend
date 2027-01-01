import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { baseUrl, isLoggedIn, socketUrl } from '../../@utils/constants'
import { NEW_CHAT_EVENT } from '../../@utils/lexAiEvents'
import Sym from '../../components/Sym'
import { tokenReset, tokenShare } from '../../utils/tokenReset'
import { clearAIUsageCache, fetchWorkspaceAIUsage } from '../../services/aiUsageService'
import { FileChip, LexAnswer, LexError, LexQuestion, LexWriting } from './LexAnswer'
import { LexChatList, RenameField } from './LexChatList'
import { DeleteChatDialog, FeedbackDialog, SaveAnswerDialog } from './LexDialogs'
import { chatTime, exportNotes, followUpsFor, isDraftMessage, isFailedTurn, lexModes, modeLabel, readQuestion, withCaseContext } from './lexData'
import { copyAnswer, downloadWord, printAnswer } from './lexExport'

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

const composerMaxHeight = 160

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

const fileSize = (bytes) => (bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`)
const fileDetail = (name, bytes) => [/\.(\w+)$/.exec(name)?.[1].toUpperCase(), bytes && fileSize(bytes)].filter(Boolean).join(' · ')

function AskLexAI() {
  const location = useLocation()
  const navigate = useNavigate()
  const caseIdFromRoute = new URLSearchParams(location.search).get('caseId') || ''
  const [activeChatId, setActiveChatId] = useState(null)
  const [archiveMode, setArchiveMode] = useState(false)
  const [attachments, setAttachments] = useState([])
  const [cases, setCases] = useState([])
  const [chatHistory, setChatHistory] = useState([])
  const [connection, setConnection] = useState(0)
  const [copiedId, setCopiedId] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [draftText, setDraftText] = useState('')
  const [failure, setFailure] = useState(null)
  const [feedbackTarget, setFeedbackTarget] = useState(null)
  const [isExpanded, setIsExpanded] = useState(false)
  const [isHistoryOpen, setIsHistoryOpen] = useState(false)
  const [isRecording, setIsRecording] = useState(false)
  const [isRenaming, setIsRenaming] = useState(false)
  const [loadingChat, setLoadingChat] = useState(false)
  const [loadingHistory, setLoadingHistory] = useState(false)
  const [messages, setMessages] = useState([])
  const [notice, setNotice] = useState('')
  const [prompt, setPrompt] = useState('')
  const [recordingTime, setRecordingTime] = useState(0)
  const [saveTarget, setSaveTarget] = useState(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCaseId, setSelectedCaseId] = useState(caseIdFromRoute)
  const [loadingCaseOptions, setLoadingCaseOptions] = useState(false)
  const [speakingMessageId, setSpeakingMessageId] = useState('')
  const [stages, setStages] = useState([])
  const [streaming, setStreaming] = useState(false)
  const [answerLanguage, setAnswerLanguage] = useState(
    () => window.localStorage.getItem('lex-ai:answer-language') || '',
  )
  const [tipDismissed, setTipDismissed] = useState(
    () => window.localStorage.getItem('lex-ai:tip-seen') === '1',
  )
  const [uploadingNames, setUploadingNames] = useState([])
  const [usage, setUsage] = useState(null)
  const [voiceTranscribing, setVoiceTranscribing] = useState(false)

  const fileInputRef = useRef(null)
  const mediaRecorderRef = useRef(null)
  const scrollRef = useRef(null)
  const promptRef = useRef(null)
  const timerRef = useRef(null)
  const wsRef = useRef(null)
  // The turn Lex AI is working on, and the message still waiting for the
  // socket to open. Either is null when there is none.
  const turnRef = useRef(null)
  const queuedRef = useRef(null)
  const importedBriefcaseAttachmentRef = useRef('')
  const importedPromptRef = useRef('')

  const hasToken = Boolean(isLoggedIn())
  const uploading = uploadingNames.length > 0 || voiceTranscribing
  const visibleHistory = useMemo(() => chatHistory.filter((item) => item?.id), [chatHistory])
  const activeChat = visibleHistory.find((item) => item.id === activeChatId)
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
  }

  // A capability card writes its opening line into the composer and puts the
  // caret at the end, so the lawyer continues the sentence rather than
  // deleting whatever was prefilled.
  const fillPrompt = (text) => {
    setPrompt(text)
    window.requestAnimationFrame(() => {
      const element = promptRef.current
      if (!element) return
      element.focus()
      element.setSelectionRange(text.length, text.length)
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

  // The socket handler outlives renders, so it reads the current search and list.
  const refreshHistoryRef = useRef(refreshHistory)
  useEffect(() => { refreshHistoryRef.current = refreshHistory })

  // Opening the page and a question brought from another page can both ask for
  // a blank chat at once; they get the same one.
  const newChatRef = useRef(null)
  const createChatId = () => {
    newChatRef.current ||= apiRequest('/ai/chat/get/id/', { method: 'POST', body: JSON.stringify({}) })
      .then((data) => data.id)
      .finally(() => { newChatRef.current = null })
    return newChatRef.current
  }

  const loadUsage = () => {
    if (!isLoggedIn()) return
    fetchWorkspaceAIUsage().then((data) => setUsage(data?.summary || null)).catch(() => {})
  }

  // Leaving a chat drops whatever turn was running in it.
  const resetTurn = () => {
    turnRef.current = null
    queuedRef.current = null
    setStreaming(false)
    setStages([])
    setDraftText('')
    setFailure(null)
    setIsRenaming(false)
  }

  const openChat = async (chatId) => {
    if (!chatId) return

    setIsHistoryOpen(false)
    resetTurn()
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

    resetTurn()
    setIsHistoryOpen(false)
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

    setUploadingNames(Array.from(files, (file) => file.name))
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
        return { file: data.full_url || data.file || data.url, name: file.name, type: file.type, size: file.size }
      }))
      setAttachments((current) => [...current, ...uploaded.filter((item) => item.file)])
    } catch (error) {
      showNotice(error.message)
    } finally {
      setUploadingNames([])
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

  // Send now, or as soon as the socket is open. A socket that dropped is
  // reopened, so a question is never lost to a broken connection.
  const sendTurn = (turn, payload) => {
    turnRef.current = turn
    setFailure(null)
    setStreaming(true)
    setStages([])
    setDraftText('')
    const socket = wsRef.current
    if (socket?.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify(payload))
      return
    }
    queuedRef.current = payload
    if (socket && socket.readyState !== WebSocket.CONNECTING) setConnection((current) => current + 1)
  }

  const failTurn = (detail) => {
    const turn = turnRef.current
    turnRef.current = null
    queuedRef.current = null
    setStreaming(false)
    setStages([])
    setDraftText('')
    // The answer being regenerated is still the current one.
    setMessages((current) => current.map((item) => (item.isRegenerating ? { ...item, isRegenerating: false } : item)))
    if (turn) setFailure({ turn, detail })
    else showNotice(detail)
  }

  const sendPrompt = async ({ question = prompt, attachments: promptAttachments = attachments } = {}) => {
    const cleanPrompt = String(question || '').trim()

    if (streaming) return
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

      // A follow-up or a retry leaves whatever is being typed alone.
      if (question === prompt) setPrompt('')
      if (promptAttachments === attachments) setAttachments([])
      sendTurn({ question: cleanPrompt, attachments: promptAttachments }, {
        attachments: promptAttachments.map((item) => (item.briefcase_file_id
          ? { briefcase_file_id: item.briefcase_file_id, name: item.name, type: item.type }
          : { file: item.file, name: item.name, type: item.type })),
        question: withCaseContext(cleanPrompt, selectedCase),
        sender: '',
        // '' means follow the question's own language, which is the default.
        answer_language: answerLanguage,
      })
    } catch (error) {
      showNotice(error.message)
    }
  }

  const submitPrompt = (event) => {
    event.preventDefault()
    return sendPrompt()
  }

  const retryTurn = () => {
    const { turn } = failure
    if (turn.regenerate) regenerateMessage(turn.regenerate)
    else sendPrompt(turn)
  }

  const editFailedTurn = () => {
    setAttachments(failure.turn.attachments)
    fillPrompt(failure.turn.question)
    setFailure(null)
  }

  // Puts the question behind an answer back into the composer.
  const editQuestionOf = (message) => {
    const at = messages.findIndex((item) => item.id === message.id)
    const question = messages.slice(0, at).reverse().find((item) => item.is_question)
    if (question) fillPrompt(readQuestion(question).text)
  }

  const archiveChat = async (item) => {
    try {
      await apiRequest(`/ai/chat/${item.id}/archive/`, {
        body: JSON.stringify({ status: !item.is_archive }),
        method: 'POST',
      })
      showNotice(item.is_archive ? 'Chat restored.' : 'Chat archived.')
      if (activeChatId === item.id) {
        resetTurn()
        setActiveChatId(null)
        setMessages([])
      }
      refreshHistory()
    } catch (error) {
      showNotice(error.message)
    }
  }

  const renameChat = async (item, name) => {
    try {
      await apiRequest(`/ai/chat/${item.id}/`, { body: JSON.stringify({ name }), method: 'PUT' })
      setChatHistory((current) => current.map((chat) => (chat.id === item.id ? { ...chat, name } : chat)))
      showNotice('Chat renamed.')
      return true
    } catch (error) {
      showNotice(error.message)
      return false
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
        resetTurn()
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
  }

  const submitDislikeFeedback = async (message, values) => {
    try {
      const feedback = await apiRequest(`/ai/ask/chat/${message.id}/feedback/`, { method: 'POST', body: JSON.stringify(values) })
      await reactToMessage(message, 'Dislike')
      setMessages((current) => current.map((item) => item.id === message.id ? { ...item, feedback, react: 'Dislike' } : item))
      showNotice('Thanks — your feedback will help improve Lex AI.')
      return true
    } catch (error) {
      showNotice(error.message)
      return false
    }
  }

  const copyMessage = async (message, text, renderedElement) => {
    try {
      await copyAnswer(text, renderedElement?.innerHTML)
      setCopiedId(message.id)
      showNotice('Copied')
      window.setTimeout(() => setCopiedId(null), 1500)
    } catch (error) {
      showNotice(error.message || 'Unable to copy this response.')
    }
  }

  /** The answer with its sources and tag; a draft stays exactly as written. */
  const withNotes = (shown, text) => {
    const { sources, tag } = exportNotes(shown)
    if (isDraftMessage(shown)) return text
    return [text, sources.length && `Sources\n${sources.join('\n')}`, tag && `Lex AI answer: ${tag}`].filter(Boolean).join('\n\n')
  }

  const exportAs = async (type, message, shown, element) => {
    const title = chatTitle
    try {
      if (type === 'text') {
        await copyAnswer(withNotes(shown, element?.innerText || shown.token))
        showNotice('Copied as plain text')
      } else if (type === 'pdf') {
        printAnswer(title, element?.innerHTML || '', exportNotes(shown))
      } else {
        // A stored draft is exported by the server from the message itself.
        const isStored = isDraftMessage(shown) && shown.token === (message.token || message.data)
        await downloadWord(isStored ? { message_id: message.id } : { title, body: withNotes(shown, shown.token) })
        showNotice('Downloaded as a Word document.')
      }
    } catch (error) {
      showNotice(error.message || 'This answer could not be exported.')
    }
  }

  const readMessageAloud = (message, text) => {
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
    const spoken = text || ''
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
    if (!message?.id || message.is_question || streaming) return
    if (!hasToken || !activeChatId) {
      showNotice('Please sign in to regenerate this response.')
      return
    }
    // Regeneration is intentionally a distinct socket action. Re-sending the
    // question through sendPrompt would persist and render a duplicate user
    // message instead of replacing this answer.
    sendTurn({ regenerate: message }, { regenerate_message_id: message.id })
  }

  // Stop asks the worker to abandon the answer it is building. The socket is
  // left open so the chat stays usable; the server replies with a Stopped
  // status and nothing is saved.
  const stopGenerating = () => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ stop: true }))
    }
    resetTurn()
    setMessages((current) => current.map((item) => (item.isRegenerating ? { ...item, isRegenerating: false } : item)))
    showNotice('Stopped.')
  }

  const openSaveAnswer = async (message, shown) => {
    setLoadingCaseOptions(true)
    try {
      // Refresh the case list when the action is opened so the dialog always
      // offers the current workspace cases, including newly created ones.
      const availableCases = normalizeList(await apiRequest('/lexai/cases/'))
      setCases(availableCases)
      setSaveTarget({
        shown,
        caseId: availableCases.some((item) => String(item.id) === String(selectedCaseId)) ? selectedCaseId : '',
      })
    } catch (error) {
      showNotice(error.message || 'Unable to load your cases.')
    } finally {
      setLoadingCaseOptions(false)
    }
  }

  const saveAnswer = async ({ caseId, destination, title }) => {
    const content = withNotes(saveTarget.shown, saveTarget.shown.token)
    const file = { title, file_name: title, content }
    const [path, body, done] = {
      note: ['/case-management/notes/', { case: caseId, note_type: 'Research', visibility: 'internal', subject: title, body: content, communication_at: new Date().toISOString() }, 'Saved as a note on the case.'],
      case: [`/case-management/cases/${caseId}/documents/from-ai/`, file, 'Saved as a document in the case.'],
      briefcase: ['/lexai/save-to-briefcase/', file, 'Saved to My Briefcase.'],
    }[destination]
    try {
      await apiRequest(path, { method: 'POST', body: JSON.stringify(body) })
      showNotice(done)
      return true
    } catch (error) {
      showNotice(error.message)
      return false
    }
  }

  useEffect(() => {
    loadUsage()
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

  // A question typed on the Dashboard arrives here ready to edit; it is not sent on its own.
  useEffect(() => {
    const question = location.state?.lexPrompt
    if (!question || !hasToken || importedPromptRef.current === question) return
    importedPromptRef.current = question
    navigate('/ask-lex-ai', { replace: true, state: null })
    startNewChat().then(() => {
      setPrompt(question)
      promptRef.current?.focus()
    })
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

    socket.onopen = () => {
      if (wsRef.current !== socket || !queuedRef.current) return
      socket.send(JSON.stringify(queuedRef.current))
      queuedRef.current = null
    }

    socket.onmessage = (event) => {
      if (wsRef.current !== socket) return
      const incoming = JSON.parse(event.data)
      // Frames that arrive after Stop belong to an answer nobody wants.
      if (incoming.status === 'Working' && turnRef.current) {
        const stage = incoming.stage || 'Lex AI is thinking…'
        setStages((current) => (current.at(-1) === stage ? current : [...current, stage]))
        // The answer being regenerated stays on screen, marked, until the new
        // one arrives, so a failed regeneration never loses the first answer.
        if (incoming.regenerate_message_id) {
          const regeneratingId = String(incoming.regenerate_message_id)
          setMessages((current) => current.map((item) => (
            String(item.id) === regeneratingId ? { ...item, isRegenerating: true } : item
          )))
        }
      }
      // Draft frames carry no id: they are the answer being written, not a
      // stored message. The verified answer replaces the draft wholesale.
      if (incoming.status === 'Draft') {
        if (turnRef.current) setDraftText((current) => current + (incoming.token || ''))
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
        turnRef.current = null
        setStreaming(false)
        setStages([])
        setDraftText('')
        refreshHistoryRef.current()
        clearAIUsageCache()
        loadUsage()
      }
      if (incoming.status === 'Error') failTurn(incoming.detail || 'Lex AI could not complete this request.')
    }
    // An idle socket that drops is reopened by the next question.
    socket.onclose = () => {
      if (wsRef.current === socket && turnRef.current) failTurn('The connection dropped before the answer was ready. Check your internet and try again.')
    }

    return () => {
      if (wsRef.current === socket) wsRef.current = null
      socket.close()
    }
  }, [activeChatId, connection])

  // A new message or a newly opened chat goes to the end. Text that is still
  // arriving only keeps the end in view for a reader who is already there.
  useEffect(() => {
    const element = scrollRef.current
    if (element && messages.length) element.scrollTop = element.scrollHeight
  }, [messages.length, loadingChat, failure])

  useEffect(() => {
    const element = scrollRef.current
    if (element && messages.length && element.scrollHeight - element.scrollTop - element.clientHeight < 200) element.scrollTop = element.scrollHeight
  }, [messages, stages, draftText])

  useEffect(() => {
    resizePrompt()
  }, [prompt])

  useEffect(() => () => window.speechSynthesis?.cancel(), [])

  useEffect(() => {
    const timeout = window.setTimeout(() => refreshHistory(searchQuery), searchQuery ? 350 : 0)
    return () => window.clearTimeout(timeout)
  }, [searchQuery, archiveMode])

  const recordingLabel = `${Math.floor(recordingTime / 60)}:${String(recordingTime % 60).padStart(2, '0')}`
  const isChatView = messages.length > 0 || streaming || Boolean(failure)
  const firstQuestion = messages.find((item) => item.is_question)
  const chatTitle = activeChat?.name || (firstQuestion && readQuestion(firstQuestion).text.slice(0, 80)) || 'New chat'
  const lastMessage = messages.at(-1)
  const started = chatTime(messages[0]?.created_at)
  const usedPercent = tokenShare(usage).percent ?? 0
  const canSend = !uploading && !isRecording && Boolean(prompt.trim() || attachments.length)

  const answerActions = {
    copy: copyMessage,
    dislike: openDislikeFeedback,
    edit: editQuestionOf,
    exportAs,
    like: (message) => reactToMessage(message, 'Like'),
    regenerate: regenerateMessage,
    save: openSaveAnswer,
    speak: readMessageAloud,
  }

  const listActions = {
    archive: archiveChat,
    askDelete: setDeleteTarget,
    close: () => setIsHistoryOpen(false),
    open: openChat,
    pin: pinChat,
    rename: renameChat,
    search: setSearchQuery,
    start: startNewChat,
    // Switching the list between active and archived changes which chats are
    // listed, not which one is being read.
    toggleArchived: () => setArchiveMode((current) => !current),
  }

  return (
    <section aria-label="Ask Lex AI workspace" className={`lw-dash lx-page ${isExpanded ? 'is-expanded' : ''}`}>
      <div className="lx-main">
        <div className="lx-bar">
          {isChatView && (isRenaming && activeChat ? (
            <RenameField name={chatTitle} onCancel={() => setIsRenaming(false)} onSave={async (name) => { if (await renameChat(activeChat, name)) setIsRenaming(false) }} />
          ) : (
            <div className="lx-bar-title">
              <h1 dir="auto">{chatTitle}</h1>
              <small>{[modeLabel(messages.find((item) => !item.is_question)), started && `Started ${started.replace(/^(Today|Yesterday) ·/, (match, day) => day.toLowerCase())}`].filter(Boolean).join(' · ')}</small>
            </div>
          ))}
          <div className="lx-bar-tools">
            {isChatView && !isRenaming && activeChat && <>
              <button aria-label="Rename chat" className="lw-icon-btn" onClick={() => setIsRenaming(true)} title="Rename" type="button"><Sym name="edit" size={22} /></button>
              <button aria-label="Delete chat" className="lw-icon-btn" onClick={() => setDeleteTarget(activeChat)} title="Delete" type="button"><Sym name="delete" size={22} /></button>
            </>}
            {isChatView && <button aria-label={isExpanded ? 'Show chats panel' : 'Maximize conversation'} aria-pressed={isExpanded} className="lw-icon-btn lx-expand" onClick={() => setIsExpanded(!isExpanded)} title={isExpanded ? 'Show chats panel' : 'Maximize conversation'} type="button"><Sym name={isExpanded ? 'close_fullscreen' : 'open_in_full'} size={20} /></button>}
            <button aria-expanded={isHistoryOpen} aria-label="Chats" className="lw-btn is-tonal lx-chats-toggle" onClick={() => setIsHistoryOpen(true)} type="button"><Sym name="forum" size={20} />Chats</button>
          </div>
        </div>

        <div className="lx-scroll" ref={scrollRef}>
          {loadingChat ? (
            <div className="lx-empty" role="status"><i><Sym name="forum" /></i><b>Loading chat…</b></div>
          ) : !hasToken ? (
            <div className="lx-empty"><i><Sym name="auto_awesome" /></i><b>Sign in required</b><p>Sign in so Lex AI can open your chats.</p><Link className="lw-btn is-primary" to="/login">Sign in</Link></div>
          ) : isChatView ? (
            <div aria-live="polite" className="lx-thread">
              {messages.map((message) => (message.is_question
                ? <LexQuestion key={message.id} message={message} />
                : <LexAnswer
                    actions={answerActions} busy={streaming} copied={copiedId === message.id} key={message.id} message={message}
                    saving={loadingCaseOptions} speaking={speakingMessageId === message.id}
                  />))}
              {streaming && (draftText || lastMessage?.is_question !== false || lastMessage.isRegenerating || stages.length > 0) && <LexWriting draft={draftText} stages={stages} />}
              {failure && <LexError detail={failure.detail} onEdit={failure.turn.regenerate ? undefined : editFailedTurn} onRetry={retryTurn} />}
              {!streaming && !failure && lastMessage && !lastMessage.is_question && !isFailedTurn(lastMessage) && (
                <section className="lx-follow">
                  <h4>Suggested follow-ups</h4>
                  {followUpsFor(lastMessage).map((text) => <button key={text} onClick={() => sendPrompt({ question: text, attachments: [] })} type="button">{text}</button>)}
                </section>
              )}
            </div>
          ) : attachments.length || uploadingNames.length ? (
            <div className="lx-empty"><i><Sym name="fact_check" /></i><b>Document Review</b><p>Ask about the attached file. You can get a summary, risks and key clauses.</p></div>
          ) : (
            <div className="lx-intro">
              <div className="lx-intro-title"><i><Sym name="auto_awesome" size={30} /></i><h1>Ask Lex AI</h1></div>
              <p>Research Pakistani law, draft documents, review files and plan strategy, in English or Urdu.</p>
              {!tipDismissed && (
                <div className="lx-tip" role="note">
                  <Sym name="info" size={20} />
                  <p>For better answers, name the province and the dates in your question. Answers tagged <b>Database-verified</b> are backed by stored sources. Others are general model knowledge, so check them before you rely on them.</p>
                  <button aria-label="Dismiss tip" className="lw-icon-btn" onClick={dismissTip} type="button"><Sym name="close" size={20} /></button>
                </div>
              )}
              <ul aria-label="What Lex AI can do" className="lx-modes">
                {lexModes.map((mode) => (
                  <li key={mode.title}>
                    <i><Sym name={mode.icon} /></i><b>{mode.title}</b><span>{mode.detail}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="lx-foot">
          {usedPercent >= 80 && usage?.allocated_tokens > 0 && (
            <div className="lx-limit" role="note">
              <Sym name="data_usage" />
              <p><b>You have used {usedPercent}% of this month’s AI usage</b>{tokenReset(usage.period_start) && <small>{tokenReset(usage.period_start)}</small>}</p>
              <Link className="lw-btn is-primary" to="/settings/upgrade"><Sym name="bolt" size={20} />Upgrade plan</Link>
            </div>
          )}
          <form className="lx-composer" onSubmit={submitPrompt}>
            {(attachments.length > 0 || uploadingNames.length > 0) && (
              <div aria-label="Attached files" className="lx-files">
                {attachments.map((file, index) => <FileChip detail={file.briefcase_file_id ? 'My Briefcase' : fileDetail(file.name, file.size)} file={file} key={`${file.briefcase_file_id || file.file}-${index}`} onRemove={() => setAttachments((current) => current.filter((_, itemIndex) => itemIndex !== index))} />)}
                {uploadingNames.map((name) => <FileChip detail="Uploading…" file={{ name }} key={name} />)}
              </div>
            )}
            {isRecording ? (
              <div className="lx-voice" role="status"><i /><b>Listening</b><time>{recordingLabel}</time></div>
            ) : voiceTranscribing ? (
              <div className="lx-voice" role="status"><Sym className="lw-spin" name="progress_activity" size={20} />Transcribing your recording…</div>
            ) : (
              <textarea
                aria-label="Ask Lex AI prompt"
                dir="auto"
                onChange={(event) => setPrompt(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
                  event.preventDefault()
                  if (canSend && !streaming) sendPrompt()
                }}
                placeholder={streaming ? 'Lex AI is writing…' : 'Ask about Pakistani law, a case, or paste a clause to review…'}
                ref={promptRef}
                rows={1}
                value={prompt}
              />
            )}
            <div className="lx-tools">
              {/* A bilingual lawyer often types the question in English and
                  wants the answer in Urdu to read to a client. */}
              <label className="lx-select" title="Answer language"><Sym name="translate" size={20} />
                <select aria-label="Answer language" onChange={(event) => chooseAnswerLanguage(event.target.value)} value={answerLanguage}>
                  <option value="">Auto</option><option value="en">English</option><option value="ur">اردو</option>
                </select>
                <Sym name="arrow_drop_down" size={20} />
              </label>
              <label className={`lx-select is-case ${selectedCase ? 'is-set' : ''}`} title="Case context"><Sym name="work" size={20} />
                <select aria-label="Case context" onChange={(event) => setSelectedCaseId(event.target.value)} value={selectedCase ? selectedCaseId : ''}>
                  <option value="">No case</option>
                  {cases.map((item) => <option key={item.id} value={item.id}>{item.name || item.case_title || item.case_number || `Case ${item.id}`}</option>)}
                </select>
                <Sym name="arrow_drop_down" size={20} />
              </label>
              {selectedCase && <Link aria-label="Open the selected case" className="lw-icon-btn" title="Open case" to={`/cases/${selectedCase.id}`}><Sym name="open_in_new" size={20} /></Link>}
              <label className={`lx-attach ${uploading || isRecording ? 'is-off' : ''}`}><Sym name="attach_file" size={20} /><span>Attach</span>
                <input
                  accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.jpg,.jpeg,.png,image/*" aria-label="Attach files" disabled={uploading || isRecording} multiple
                  onChange={(event) => uploadFiles(event.target.files)} ref={fileInputRef} type="file"
                />
              </label>
              <small className="lx-hint">{streaming ? 'Press Stop to end the answer' : 'Enter to send · Shift + Enter for a new line'}</small>
              {isRecording ? <>
                <button aria-label="Cancel recording" className="lw-icon-btn" onClick={cancelRecording} title="Cancel recording" type="button"><Sym name="close" size={22} /></button>
                <button aria-label="Stop and transcribe recording" className="lx-send" onClick={stopRecording} title="Stop and transcribe" type="button"><Sym name="check" size={22} /></button>
              </> : <>
                <button aria-label="Start voice input" className="lw-icon-btn lx-mic" disabled={uploading || streaming} onClick={startRecording} title="Start voice input" type="button"><Sym name="mic" size={22} /></button>
                {streaming
                  ? <button aria-label="Stop generating" className="lx-send" onClick={stopGenerating} title="Stop generating" type="button"><Sym fill name="stop" size={22} /></button>
                  : <button aria-label="Send prompt" className="lx-send" disabled={!canSend} type="submit"><Sym name="arrow_upward" size={22} /></button>}
              </>}
            </div>
          </form>
          <p className="lx-legal">Lex AI can be wrong. Check Database-verified sources and confirm general answers against current law.</p>
        </div>
      </div>

      <LexChatList
        actions={listActions} activeId={activeChatId} archived={archiveMode} chats={visibleHistory} loading={loadingHistory}
        open={isHistoryOpen} search={searchQuery} usage={usage}
      />

      {notice && <div className="action-toast" role="status">{notice}</div>}
      {deleteTarget && <DeleteChatDialog chat={deleteTarget} onClose={() => setDeleteTarget(null)} onDelete={deleteChat} />}
      {feedbackTarget && <FeedbackDialog message={feedbackTarget} onClose={() => setFeedbackTarget(null)} onSubmit={submitDislikeFeedback} />}
      {saveTarget && <SaveAnswerDialog cases={cases} defaultCaseId={saveTarget.caseId} defaultTitle={`${chatTitle} – Lex AI`} onClose={() => setSaveTarget(null)} onSave={saveAnswer} />}
    </section>
  )
}

export default AskLexAI
