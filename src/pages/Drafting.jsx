import { useEffect, useMemo, useState } from 'react'
import { FilePenLine, Loader2, Save } from 'lucide-react'
import ContentCard from '../components/ContentCard'
import PageHeader from '../components/PageHeader'
import { createDraft, getDrafts, getDraftTemplates, updateDraft } from '../services/aiDraftingService'

function Drafting() {
  const [templates, setTemplates] = useState([])
  const [drafts, setDrafts] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState('')
  const [selectedTemplate, setSelectedTemplate] = useState(null)
  const [selectedDraftId, setSelectedDraftId] = useState('')
  const [editor, setEditor] = useState({
    title: '',
    draft_type: 'Drafting',
    content: '',
  })

  const currentDraft = useMemo(
    () => drafts.find((item) => item.id === selectedDraftId) || null,
    [drafts, selectedDraftId]
  )

  const showNotice = (message) => {
    setNotice(message)
    window.clearTimeout(showNotice.timer)
    showNotice.timer = window.setTimeout(() => setNotice(''), 2400)
  }

  const loadPage = async () => {
    setLoading(true)
    try {
      const [templateData, draftData] = await Promise.all([getDraftTemplates(), getDrafts()])
      const nextTemplates = Array.isArray(templateData?.results) ? templateData.results : []
      const nextDrafts = Array.isArray(draftData?.results) ? draftData.results : []
      setTemplates(nextTemplates)
      setDrafts(nextDrafts)
      if (!selectedTemplate && nextTemplates[0]) setSelectedTemplate(nextTemplates[0])
    } catch (error) {
      showNotice(error.message || 'Unable to load drafting workspace.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadPage()
  }, [])

  const applyTemplate = (template) => {
    setSelectedTemplate(template)
    setSelectedDraftId('')
    setEditor({
      title: template.title,
      draft_type: template.category || 'Drafting',
      content: template.content || '',
    })
  }

  const openDraft = (draft) => {
    setSelectedDraftId(draft.id)
    setEditor({
      title: draft.title || '',
      draft_type: draft.draft_type || 'Drafting',
      content: draft.content || '',
    })
  }

  const saveCurrentDraft = async () => {
    setSaving(true)
    try {
      const payload = {
        ...editor,
        template_id: selectedTemplate?.id || undefined,
        status: 'saved',
      }
      const response = currentDraft
        ? await updateDraft(currentDraft.id, payload)
        : await createDraft(payload)
      setSelectedDraftId(response.id)
      await loadPage()
      showNotice('Draft saved successfully.')
    } catch (error) {
      showNotice(error.message || 'Unable to save draft.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      {notice && <div className="action-toast" role="status">{notice}</div>}
      <PageHeader
        backLabel="Back to Ask Lex AI"
        backTo="/ask-lex-ai"
        eyebrow="AI drafting"
        title="Drafting"
        description="Prepare structured legal drafts with reusable templates, review steps, and matter context."
        action={<button className="primary-button" disabled={saving} onClick={saveCurrentDraft} type="button">{saving ? <Loader2 className="spin" size={16} /> : <Save size={16} />}Save Draft</button>}
      />

      <div className="super-admin-grid">
        <ContentCard title="Draft templates" description="Starting points for common legal work.">
          <div className="template-grid">
            {loading ? <p>Loading templates...</p> : templates.map((template) => (
              <button className={`template-card ${selectedTemplate?.id === template.id ? 'is-active' : ''}`} key={template.id} onClick={() => applyTemplate(template)} type="button">
                <FilePenLine size={19} />
                <strong>{template.title}</strong>
                <small>{template.description}</small>
              </button>
            ))}
          </div>
        </ContentCard>

        <ContentCard title="Saved drafts" description="Continue recently saved AI drafts.">
          <div className="template-grid">
            {drafts.length ? drafts.map((draft) => (
              <button className={`template-card ${currentDraft?.id === draft.id ? 'is-active' : ''}`} key={draft.id} onClick={() => openDraft(draft)} type="button">
                <FilePenLine size={19} />
                <strong>{draft.title}</strong>
                <small>{draft.draft_type} / {draft.status}</small>
              </button>
            )) : <p>No drafts saved yet.</p>}
          </div>
        </ContentCard>
      </div>

      <ContentCard title="Draft editor" description="Review template content and save working drafts.">
        <div className="settings-form-grid">
          <label>
            <span>Draft Title</span>
            <input onChange={(event) => setEditor((current) => ({ ...current, title: event.target.value }))} value={editor.title} />
          </label>
          <label>
            <span>Draft Type</span>
            <input onChange={(event) => setEditor((current) => ({ ...current, draft_type: event.target.value }))} value={editor.draft_type} />
          </label>
          <label className="settings-wide">
            <span>Draft Content</span>
            <textarea onChange={(event) => setEditor((current) => ({ ...current, content: event.target.value }))} rows={16} value={editor.content} />
          </label>
        </div>
      </ContentCard>
    </>
  )
}

export default Drafting
