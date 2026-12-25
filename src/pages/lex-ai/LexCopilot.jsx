import { useState } from 'react'
import { AlertTriangle, ArrowUp, BookOpenCheck, Bot, FileCheck2, FileText, Scale, Search, ShieldCheck, Sparkles } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { authHeaders, baseUrl } from '../../@utils/constants'
import './lex-copilot.css'

const modes = [
  ['research', 'Legal research', Search],
  ['explain', 'Explain law', BookOpenCheck],
  ['summarize', 'Summarize', FileText],
  ['analyze', 'Analyze facts', Scale],
  ['draft', 'Draft from template', FileCheck2],
]

const statusLabels = {
  answered: 'Answered from approved database material',
  no_verified_evidence: 'No verified database evidence',
  needs_information: 'More case details needed',
  no_matching_template: 'No approved matching template',
  model_unavailable: 'AI model unavailable',
}

async function submitQuestion(payload) {
  const response = await fetch(baseUrl + '/lex-copilot/respond/', {
    method: 'POST',
    headers: { ...authHeaders.headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.detail || 'LexAI could not complete this request.')
  return data
}

function fieldKey(label) {
  return String(label).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')
}

function LexCopilot() {
  const [mode, setMode] = useState('research')
  const [question, setQuestion] = useState('')
  const [jurisdiction, setJurisdiction] = useState('Pakistan')
  const [court, setCourt] = useState('')
  const [facts, setFacts] = useState({})
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function ask(event) {
    event?.preventDefault()
    if (!question.trim()) return
    setLoading(true)
    setError('')
    try {
      const response = await submitQuestion({ question: question.trim(), mode, jurisdiction, court, facts })
      setResult(response)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }

  const updateFact = (label, value) => {
    setFacts((current) => ({ ...current, [fieldKey(label)]: value }))
  }

  return (
    <main className="copilot-page">
      <header className="copilot-header">
        <div className="copilot-mark"><Bot size={25} /></div>
        <div>
          <span className="copilot-kicker">LEGAL WORLD · GROUNDED ASSISTANT</span>
          <h1>Lex Copilot</h1>
          <p>Research, explain, summarize, analyze, and draft using approved LegalWorld records.</p>
        </div>
      </header>

      <section className="copilot-mode-list" aria-label="Choose a task">
        {modes.map(([value, label, Icon]) => (
          <button className={mode === value ? 'copilot-mode active' : 'copilot-mode'} key={value} onClick={() => { setMode(value); setResult(null) }} type="button">
            <Icon size={17} /><span>{label}</span>
          </button>
        ))}
      </section>

      <section className="copilot-workspace">
        <div className="copilot-composer-card">
          <div className="copilot-secure-note"><ShieldCheck size={16} /> Responses are grounded in verified LegalWorld database records.</div>
          <form onSubmit={ask}>
            <label className="copilot-label" htmlFor="copilot-question">{mode === 'draft' ? 'Describe the document and your legal task' : 'What would you like to know?'}</label>
            <textarea id="copilot-question" rows={5} value={question} onChange={(event) => setQuestion(event.target.value)} placeholder={mode === 'draft' ? 'For example: Draft an application about the facts I provide using the approved template.' : 'Ask a legal question or name the record you want to research…'} />
            <div className="copilot-context-row">
              <label>Jurisdiction<input value={jurisdiction} onChange={(event) => setJurisdiction(event.target.value)} /></label>
              <label>Relevant court / forum<input value={court} onChange={(event) => setCourt(event.target.value)} placeholder="Optional" /></label>
            </div>
            {mode === 'draft' && <label className="copilot-label copilot-facts">Known facts (one field per line: key: value)
              <textarea rows={4} value={Object.entries(facts).map(([key, value]) => key + ': ' + value).join('\n')} onChange={(event) => {
                const next = {}
                event.target.value.split('\n').forEach((line) => {
                  const splitAt = line.indexOf(':')
                  if (splitAt > 0) next[fieldKey(line.slice(0, splitAt))] = line.slice(splitAt + 1).trim()
                })
                setFacts(next)
              }} placeholder={'applicant_name: ...\ncase_facts: ...\nrelief_sought: ...'} />
            </label>}
            {error && <div className="copilot-error"><AlertTriangle size={16} />{error}</div>}
            <div className="copilot-composer-footer">
              <span>Database-only evidence mode · model knowledge is not used when no source is found</span>
              <button className={`copilot-submit${loading ? ' is-busy' : ''}`} disabled={loading || !question.trim()} type="submit">{loading ? 'Searching…' : 'Ask LexAI'} <ArrowUp size={17} /></button>
            </div>
          </form>
        </div>

        {!result && <div className="copilot-empty">
          <div><Sparkles size={22} /></div>
          <h2>Start with a question</h2>
          <p>Lex Copilot will show which approved documents and versions support its response.</p>
        </div>}

        {result && <article className="copilot-result">
          <div className="copilot-result-heading">
            <div><span className={'copilot-result-state state-' + result.status}>{statusLabels[result.status] || result.status}</span><h2>LexAI response</h2></div>
            {result.selected_template && <span className="copilot-template"><FileCheck2 size={15} /> {result.selected_template.title}</span>}
          </div>
          {result.missing_information?.length > 0 && <div className="copilot-missing">
            <strong>Information required to continue</strong>
            <div className="copilot-missing-fields">{result.missing_information.map((label) => <label key={label}>{label}<input value={facts[fieldKey(label)] || ''} onChange={(event) => updateFact(label, event.target.value)} /></label>)}</div>
            <button className={`copilot-submit${loading ? ' is-busy' : ''}`} disabled={loading} onClick={ask} type="button">Continue with these facts <ArrowUp size={16} /></button>
          </div>}
          <div className="copilot-answer"><ReactMarkdown remarkPlugins={[remarkGfm]}>{result.answer || ''}</ReactMarkdown></div>
          {result.sources?.length > 0 && <section className="copilot-sources">
            <h3><BookOpenCheck size={17} /> Sources used</h3>
            <div className="copilot-source-list">{result.sources.map((source) => <article className="copilot-source" key={source.version_id + source.marker}>
              <span className="copilot-source-marker">[{source.marker}]</span>
              <div><strong>{source.title}</strong><small>{source.citation || source.record_type.replaceAll('_', ' ')}{source.provision ? ' · ' + source.provision : ''}{source.version_label ? ' · ' + source.version_label : ''}</small>
                {(source.case_number || source.court || source.bench_record?.name || source.decision_date) && <small>{[source.case_number, source.court, source.bench_record?.name, source.decision_date].filter(Boolean).join(' · ')}</small>}
                {(source.bench_record?.members?.length > 0 || source.bench?.length > 0) && <small>Bench judges: {(source.bench_record?.members?.length ? source.bench_record.members : source.bench).join(', ')}</small>}
                {source.judgment_segment && <small>{source.judgment_segment.paragraph_number ? 'Paragraph ' + source.judgment_segment.paragraph_number : source.judgment_segment.anchor}{source.judgment_segment.heading ? ' · ' + source.judgment_segment.heading : ''}</small>}
                <small>{source.source_name || 'LegalWorld verified record'}{source.score ? ' · relevance ' + Math.round(source.score * 100) + '%' : ''}</small>{source.linked_via?.length > 0 && <small>Connected through verified link: {source.linked_via.join(', ').replaceAll('_', ' ')}</small>}</div>
              {source.source_url && <a href={source.source_url} target="_blank" rel="noreferrer">Source</a>}
            </article>)}</div>
          </section>}
          <footer className="copilot-diagnostics">
            <span>Retrieval: {result.retrieval?.source || 'database'}</span>
            <span>{result.retrieval?.result_count || 0} source records</span>
            {result.retrieval?.linked_record_count > 0 && <span>{result.retrieval.linked_record_count} related records added through verified links</span>}
            <span>Embedding: {result.retrieval?.embedding_model || 'unavailable'}</span>
            {result.retrieval?.vector_enabled && <span>Weaviate: {result.retrieval.vector_available ? 'connected' : 'unavailable'}</span>}
            {result.retrieval?.vector_error && <span className="copilot-vector-error">Vector detail: {result.retrieval.vector_error}</span>}
          </footer>
        </article>}
      </section>
    </main>
  )
}

export default LexCopilot
