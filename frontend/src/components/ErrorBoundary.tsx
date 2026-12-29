import { Component, type ReactNode } from 'react'
import { Button, Empty } from './ui'

/** Keeps one broken page from blanking the whole app. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (!this.state.failed) return this.props.children
    return <div className="card"><Empty title="This page hit a problem" message="Your records are safe. Reload to try again."><Button onClick={() => location.reload()}>Reload</Button></Empty></div>
  }
}
