import { Component } from "react";
import type { ErrorInfo, ReactNode } from "react";

type Props = { children: ReactNode };
type State = { error: Error | null };

/** A page that throws says what broke and how to get back, rather than blanking the screen. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("PhytoGuard dashboard: a page failed to render.", error, info);
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <section className="panel">
        <div className="panel__head">
          <h2>This page did not render</h2>
        </div>
        <div className="panel__body">
          <p>
            The exported data did not match what this page expected. Re-run the export, then reload:
          </p>
          <p className="measured" style={{ color: "var(--color-ink)" }}>
            python dashboard/scripts/export_data.py
          </p>
          <p>{error.message}</p>
          <p>
            <button type="button" className="btn" onClick={() => this.setState({ error: null })}>
              Try this page again
            </button>
          </p>
        </div>
      </section>
    );
  }
}
