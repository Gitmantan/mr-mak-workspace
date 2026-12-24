import { Component, type ReactNode } from 'react'

// A failed lazy import or renderer must not unmount the Workspace navigation.
export default class ReportBoundary extends Component<{
  children: ReactNode
  onHome: () => void
}, { error: Error | null }> {
  state: { error: Error | null } = { error: null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  render() {
    if (!this.state.error) return this.props.children
    // Rebuilding the program replaces page files an open window still expects.
    const updated = /dynamically imported module|Importing a module script failed/i.test(this.state.error.message)
    return <div className="report-error" role="alert">
      <strong>{updated ? 'Program se mezitím změnil.' : 'Stránku se nepodařilo otevřít.'}</strong>
      <p>{updated ? 'Zavři Mr. Mak a spusť ho znovu souborem Spustit Mr. Mak. Tvoje záznamy jsou v pořádku.' : 'Zkus ji načíst znovu. Tvoje záznamy zůstaly beze změny.'}</p>
      <div className="report-error-actions">
        <button onClick={() => window.location.reload()}>Načíst znovu</button>
        <button onClick={this.props.onHome}>Zpět na projekty</button>
      </div>
      <details><summary>Podrobnosti chyby</summary><pre>{this.state.error.message || String(this.state.error)}</pre></details>
    </div>
  }
}
