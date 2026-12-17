import React from 'react';
import { AlertTriangle, Home, RefreshCw } from 'lucide-react';

interface ErrorBoundary500Props {
  children: React.ReactNode;
  onGoHome?: () => void;
}

interface ErrorBoundary500State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary500 extends React.Component<
  ErrorBoundary500Props,
  ErrorBoundary500State
> {
  constructor(props: ErrorBoundary500Props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundary500State {
    return {
      hasError: true,
      errorMessage: error?.message || 'Erreur applicative inattendue.',
    };
  }

  override componentDidCatch() {
    // Captured silently in boundary state without leaking stack traces to visitors
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#060916] text-[#F4F3EB] flex items-center justify-center p-6">
          <div className="max-w-lg w-full rounded-2xl bg-[#0D1E17] border border-[#D4A537]/60 p-7 space-y-5 shadow-2xl text-center">
            <div className="mx-auto w-14 h-14 rounded-full bg-[#D4A537]/15 border border-[#D4A537] flex items-center justify-center text-[#D4A537]">
              <AlertTriangle className="w-7 h-7" />
            </div>
            <div className="font-mono text-xs font-bold uppercase tracking-widest text-[#D4A537]">
              Erreur 500 · Himara Render
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
              Une erreur inattendue est survenue
            </h1>
            <p className="text-sm text-[#CFCBC0] leading-relaxed">
              Le module rencontré a été isolé par sécurité. Rechargez l&apos;interface ou revenez à
              l&apos;accueil Himara Render.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  this.setState({ hasError: false, errorMessage: '' });
                  window.location.reload();
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#D4A537] text-[#17231D] text-xs font-bold cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                Recharger la page
              </button>
              <button
                type="button"
                onClick={() => {
                  this.setState({ hasError: false, errorMessage: '' });
                  if (this.props.onGoHome) {
                    this.props.onGoHome();
                  } else {
                    window.location.assign('/');
                  }
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-white/25 text-white text-xs font-semibold cursor-pointer"
              >
                <Home className="w-4 h-4" />
                Accueil Himara Render
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
