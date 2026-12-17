import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
  onResetRoute?: () => void;
}

interface State {
  hasError: boolean;
  message: string;
}

export class FirestoreErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): State {
    let readable = error.message || 'Une erreur inattendue est survenue.';
    try {
      const parsed = JSON.parse(readable) as { error?: string; operationType?: string; path?: string };
      if (parsed && parsed.error) {
        readable = `Erreur Firestore (${parsed.operationType || 'accès'} sur ${parsed.path || 'document'}) : ${parsed.error}`;
      }
    } catch {
      // message texte brut conservé
    }
    return {
      hasError: true,
      message: readable,
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Himara Render Boundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="max-w-2xl mx-auto my-12 rounded-2xl bg-[#140F22] border border-red-400/50 p-6 text-[#F5F3EE] space-y-4">
          <h2 className="font-display text-xl font-bold text-[#D4A537]">
            Protection d&apos;accès aux données
          </h2>
          <p className="text-sm text-[#DFD9EE] leading-relaxed">{this.state.message}</p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                this.props.onResetRoute?.();
              }}
              className="min-h-[42px] px-4 rounded-lg bg-[#D4A537] text-[#09080E] text-xs font-semibold cursor-pointer"
            >
              Réessayer
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
