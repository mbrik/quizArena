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
      errorMessage: error.message || "Erreur inattendue dans l'interface.",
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
        <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
          <div className="w-full max-w-lg rounded-2xl border border-rose-200 bg-white p-8 shadow-sm">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-bold text-slate-900">
              Une erreur inattendue est survenue
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              QuizArena a intercepté le problème pour éviter un écran blanc. Vous pouvez
              revenir à l&apos;accueil en toute sécurité.
            </p>
            <div className="mt-4 rounded-lg bg-slate-100 p-3 font-mono text-xs text-slate-700">
              {this.state.errorMessage}
            </div>
            <button
              type="button"
              onClick={this.handleReset}
              className="mt-6 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
            >
              <RotateCcw className="h-4 w-4" />
              Recharger QuizArena
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
