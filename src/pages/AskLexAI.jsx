import {
  Archive,
  ArrowLeft,
  AudioLines,
  Bot,
  BriefcaseBusiness,
  FileCheck2,
  FolderPlus,
  MessageSquareText,
  Mic,
  Paperclip,
  PencilLine,
  Search,
  Send,
  ShieldCheck,
} from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'

const modes = [
  ['Legal Research', 'Search statutes, case law, precedents, and regulations.', Search],
  ['Drafting', 'Generate petitions, contracts, notices, agreements, replies, and applications.', PencilLine],
  ['Document Review', 'Review documents, identify risks, summarize content, and extract clauses.', FileCheck2],
  ['Legal Strategy', 'Analyze facts and generate legal arguments, defenses, and litigation strategies.', ShieldCheck],
]

const conversations = [
  ['Bail arguments research', 'Today', 'Khan v Federation'],
  ['Contract review clauses', 'Yesterday', 'Apex Textiles'],
]

function AskLexAI() {
  const [prompt, setPrompt] = useState('')
  const [messages, setMessages] = useState([])
  const [attachments, setAttachments] = useState([])
  const [notice, setNotice] = useState('')

  const showNotice = (text) => {
    setNotice(text)
    window.setTimeout(() => setNotice(''), 2400)
  }

  const submitPrompt = (event) => {
    event.preventDefault()
    const cleanPrompt = prompt.trim()
    if (!cleanPrompt && !attachments.length) {
      showNotice('Please enter a prompt or attach a document.')
      return
    }

    const answer = cleanPrompt.toLowerCase().includes('citation')
      ? 'Lex AI found matching citation patterns and prepared a short research summary. Backend legal database matching can be connected here.'
      : 'Lex AI prepared a draft response using the selected mode, attached files, and your workspace context. Review before using in a live matter.'

    setMessages((current) => [...current, { prompt: cleanPrompt || 'Attached document review', answer, attachments }])
    setPrompt('')
    setAttachments([])
    showNotice('Lex AI response generated.')
  }

  return (
    <section className="lex-command-page" aria-label="Ask Lex AI workspace">
      <main className="lex-command-main">
        <Link className="add-case-back page-header-back lex-back-link" state={{ preserveListState: true }} to="/dashboard"><ArrowLeft size={14} />Back to Dashboard</Link>

        <section className="lex-command-hero" aria-label="Ask Lex AI command center">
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
                onClick={() => setPrompt(`${title}: `)}
                type="button"
              >
                <span><Icon aria-hidden="true" size={26} /></span>
                <strong>{title}</strong>
                <small>{description}</small>
              </button>
            ))}
          </div>

          <form className="lex-premium-composer" onSubmit={submitPrompt}>
            <textarea
              aria-label="Ask Lex AI prompt"
              onChange={(event) => setPrompt(event.target.value)}
              placeholder="Ask anything about law, statutes, judgments, drafting, contracts, compliance, litigation, or legal strategy..."
              value={prompt}
            />
            <div className="lex-composer-tools">
              <label className="lex-attach-control">
                <Paperclip size={18} />Attach
                <input
                  accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                  multiple
                  onChange={(event) => setAttachments(Array.from(event.target.files ?? []).map((file) => file.name))}
                  type="file"
                />
              </label>
              <button aria-label="Voice input" onClick={() => showNotice('Voice input ready for backend speech integration.')} type="button"><Mic size={18} /></button>
              <button aria-label="Dictation" onClick={() => showNotice('Dictation ready for backend speech integration.')} type="button"><AudioLines size={18} /></button>
              <button aria-label="Send prompt" className="send" type="submit"><Send size={18} /></button>
            </div>
          </form>

          {attachments.length > 0 && <p className="lex-inline-status">Attached: {attachments.join(', ')}</p>}
          {messages.length > 0 && (
            <div className="lex-response-list" aria-live="polite">
              {messages.slice(-3).map((message, index) => (
                <article className="lex-response-card" key={`${message.prompt}-${index}`}>
                  <strong>{message.prompt}</strong>
                  <p>{message.answer}</p>
                  {message.attachments.length > 0 && <small>Files: {message.attachments.join(', ')}</small>}
                </article>
              ))}
            </div>
          )}
        </section>
      </main>

      <aside className="lex-command-sidebar" aria-label="Ask Lex AI sidebar">
        <section>
          <h2>Get Started</h2>
          <button className="lex-side-card" onClick={() => { setMessages([]); setPrompt('') }} type="button"><MessageSquareText size={22} /><span><strong>New Chat</strong><small>Start a new legal conversation</small></span></button>
          <button className="lex-side-card" onClick={() => showNotice('Chat search is ready. Type keywords in the main prompt box.')} type="button"><Search size={22} /><span><strong>Search Chats</strong><small>Search previous chats</small></span></button>
        </section>

        <section>
          <h2>Cases</h2>
          <Link className="lex-side-card" to="/cases/new"><FolderPlus size={22} /><span><strong>New Case</strong><small>Create a new legal matter</small></span></Link>
          <Link className="lex-side-card" to="/cases"><BriefcaseBusiness size={22} /><span><strong>Recent Cases</strong><small>View active matters</small></span></Link>
        </section>

        <section>
          <div className="lex-side-heading">
            <h2>Chats</h2>
            <button onClick={() => showNotice('All saved chat history is shown in this demo workspace.')} type="button">View All</button>
          </div>
          {conversations.length ? (
            <div className="lex-conversation-list">
              {conversations.map(([title, date, matter]) => (
                <button className="lex-conversation" key={title} type="button">
                  <strong>{title}</strong>
                  <span>{date}</span>
                  <small>{matter}</small>
                </button>
              ))}
            </div>
          ) : (
            <div className="lex-empty-state">
              <Bot size={42} />
              <strong>No Recent Conversations</strong>
              <p>Your legal research, drafting, and strategy conversations will appear here.</p>
              <button type="button">Start New Chat</button>
            </div>
          )}
        </section>

        <Link className="lex-side-card lex-archive" to="/ask-lex-ai"><Archive size={21} /><span><strong>Archive</strong><small>Go to archived chats</small></span></Link>
      </aside>
      {notice && <div className="action-toast" role="status">{notice}</div>}
    </section>
  )
}

export default AskLexAI
