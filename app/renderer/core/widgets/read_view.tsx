import { Component } from 'preact'
import type { ComponentChildren } from 'preact'

import type { EngineRead } from '../api/use_engine_read'
import { t } from '../../l10n/en'
import { Failed, Loading } from './states'

// A page that throws while it draws says so, instead of going blank. Try again
// reads once more and draws again, and so does a fresh read that arrives.
class Drawn extends Component<{ data: unknown; onRetry: () => void; children: ComponentChildren }, { hasFailed: boolean }> {
  state = { hasFailed: false }

  static getDerivedStateFromError() {
    return { hasFailed: true }
  }

  componentDidCatch(error: unknown) {
    console.error(error)
  }

  componentDidUpdate(before: { data: unknown }) {
    if (this.state.hasFailed && before.data !== this.props.data) this.setState({ hasFailed: false })
  }

  render() {
    if (!this.state.hasFailed) return this.props.children
    const retry = () => {
      this.setState({ hasFailed: false })
      this.props.onRetry()
    }

    return <Failed message={t.failed.notShown} onRetry={retry} />
  }
}

// Every page's three states, so none of them can leave one out.
export const ReadView = <T,>({ read, line, children }: { read: EngineRead<T>; line: string; children: (data: T) => ComponentChildren }) => {
  const { load, note, retry } = read
  if (load.status === 'loading') return <Loading line={line} />
  if (load.status === 'failed') return <Failed message={load.message} onRetry={retry} />

  return (
    <>
      {note !== null && (
        <p class="note panel" role="status">
          {note}
        </p>
      )}
      <Drawn data={load.data} onRetry={retry}>{children(load.data)}</Drawn>
    </>
  )
}
