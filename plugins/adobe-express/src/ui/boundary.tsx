// The last line of defence for the panel: a render error shows a message and
// a way out instead of an empty panel. The panel remembers its choices
// (app.tsx STORAGE), so a choice that breaks it would break every reopen;
// "Start over" forgets those choices (the API key stays) and draws it again.

import { Component, Fragment, type ReactNode } from "react";
import { STORAGE } from "./app";
import type { HostStorage } from "./host";

/** The remembered choices "Start over" forgets; the API key isn't one. */
export const RESETTABLE_KEYS = Object.entries(STORAGE)
  .filter(([name]) => name !== "apiKey")
  .map(([, key]) => key);

interface Props {
  children: ReactNode;
  storage: HostStorage;
}

interface State {
  error: string | null;
  attempt: number;
  resetting: boolean;
}

export class PanelBoundary extends Component<Props, State> {
  state: State = { error: null, attempt: 0, resetting: false };

  static getDerivedStateFromError(error: unknown): Partial<State> {
    return { error: error instanceof Error ? error.message : String(error) };
  }

  componentDidCatch(error: unknown, info: { componentStack?: string | null }) {
    console.error(
      "[QRdx] The panel stopped working",
      error,
      info.componentStack
    );
  }

  startOver = async () => {
    this.setState({ resetting: true });
    const results = await Promise.allSettled(
      RESETTABLE_KEYS.map((key) => this.props.storage.remove(key))
    );
    for (const result of results) {
      if (result.status === "rejected") {
        console.error("[QRdx] Couldn't forget a choice", result.reason);
      }
    }
    this.setState((state) => ({
      error: null,
      attempt: state.attempt + 1,
      resetting: false,
    }));
  };

  render() {
    if (this.state.error !== null) {
      return (
        <div className="startup-error" role="alert">
          <p>QRdx stopped working: {this.state.error}</p>
          <p>
            Start over to go back to the default style. Your API key stays
            saved.
          </p>
          <button
            className="button"
            disabled={this.state.resetting}
            onClick={this.startOver}
            type="button"
          >
            Start over
          </button>
        </div>
      );
    }
    // A new key on each start over mounts the panel afresh
    return <Fragment key={this.state.attempt}>{this.props.children}</Fragment>;
  }
}
