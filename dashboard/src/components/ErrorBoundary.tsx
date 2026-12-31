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
    // Browsers word it differently, but code that never arrived always names a "module".
    const neverArrived = /module/i.test(error.message);
    return (
      <section className="wrap broken">
        <h1>This page didn&rsquo;t load</h1>
        {neverArrived ? (
          <p>Its files never arrived. Check that the server is still running.</p>
        ) : (
          <>
            <p>The exported data isn&rsquo;t what the page expected. Export it again.</p>
            <p>
              <code>python dashboard/scripts/export_data.py</code>
            </p>
          </>
        )}
        <p className="aside">{error.message}</p>
        <button type="button" className="button" onClick={() => window.location.reload()}>
          Reload the page
        </button>
      </section>
    );
  }
}
