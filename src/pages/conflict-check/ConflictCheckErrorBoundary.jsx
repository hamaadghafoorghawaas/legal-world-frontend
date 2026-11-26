import { Component } from 'react'
import { Link } from 'react-router-dom'

class ConflictCheckErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { failed: false }
  }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (this.state.failed) {
      return <section className="conflict-page conflict-detail-page" role="alert">
        <div className="conflict-detail-card">
          <h1>Unable to display this conflict check</h1>
          <p>This saved record contains party data that could not be displayed.</p>
          <Link className="secondary-button" to="/conflict-check">Back to Conflict Check</Link>
        </div>
      </section>
    }
    return this.props.children
  }
}

export default ConflictCheckErrorBoundary
