import React from 'react';
import { RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Une erreur est survenue.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#080808] text-white flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#191919] rounded-3xl p-8 border border-white/10 text-center space-y-5">
            <h1 className="text-xl font-bold font-display">Kongofy Music</h1>
            <p className="text-sm text-zinc-400 leading-relaxed">
              Une erreur inattendue a interrompu l’affichage. Vous pouvez recharger l’interface en toute sécurité.
            </p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#00E640] text-[#080808] font-semibold text-sm hover:brightness-110 transition-all cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Réessayer
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
