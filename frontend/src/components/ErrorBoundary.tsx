import { Component, ErrorInfo, ReactNode } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    errorMessage: "",
  };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || "An unexpected interface error occurred.",
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("QuizArena ErrorBoundary caught:", error, info.componentStack);
  }

  handleReset = (): void => {
    this.setState({ hasError: false, errorMessage: "" });
    window.location.href = "/";
  };

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-dvh items-center justify-center bg-canvas p-6 text-ink">
          <div className="w-full max-w-lg rounded-xl border border-border bg-white p-8">
            <div className="mb-5 flex h-11 w-11 items-center justify-center rounded-lg border border-terracotta-border bg-terracotta-soft text-terracotta">
              <AlertTriangle size={20} strokeWidth={1.75} aria-hidden="true" />
            </div>
            <h1 className="font-display text-2xl font-semibold text-ink">
              Something went wrong.
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              QuizArena caught an unexpected rendering error to protect your session. You
              can safely reload and continue.
            </p>
            <div className="mt-4 rounded-lg border border-border bg-surface p-3 font-mono text-xs text-muted">
              {this.state.errorMessage}
            </div>
            <button
              type="button"
              onClick={this.handleReset}
              className="mt-6 inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-hover"
            >
              <RotateCcw size={15} aria-hidden="true" />
              Reload QuizArena
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
