import { FilePenLine } from 'lucide-react'
import ContentCard from '../components/ContentCard'
import PageHeader from '../components/PageHeader'

const templates = [
  'Legal notice',
  'Civil petition',
  'Contract review memo',
  'Board resolution',
  'Employment settlement',
  'Case brief',
]

function Drafting() {
  return (
    <>
      <PageHeader
        backLabel="Back to Ask Lex AI"
        backTo="/ask-lex-ai"
        eyebrow="AI drafting"
        title="Drafting"
        description="Prepare structured legal drafts with reusable templates, review steps, and matter context."
        action={<button className="primary-button" type="button">New draft</button>}
      />
      <ContentCard title="Draft templates" description="Starting points for common legal work.">
        <div className="template-grid">
          {templates.map((template) => (
            <button className="template-card" key={template} type="button">
              <FilePenLine size={19} />
              {template}
            </button>
          ))}
        </div>
      </ContentCard>
    </>
  )
}

export default Drafting
