import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('Application ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F6F6F7] dark:bg-[#0B0B0D] p-6">
          <div className="max-w-lg w-full rounded-2xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#141418] p-8 shadow-2xl">
            <div className="flex items-center gap-3 text-[#E63946]">
              <AlertTriangle className="h-6 w-6 shrink-0" />
              <h1 className="text-xl font-semibold text-[#111114] dark:text-white">
                Something went wrong
              </h1>
            </div>
            <p className="mt-3 text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed break-words">
              {this.state.message.length > 260
                ? 'A database or rendering error interrupted this screen. Please reload to continue.'
                : this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 inline-flex items-center gap-2 gold-btn px-5 py-2.5 rounded-lg text-sm font-semibold transition-transform active:scale-[0.98]"
            >
              <RotateCcw className="h-4 w-4" />
              Reload Application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
