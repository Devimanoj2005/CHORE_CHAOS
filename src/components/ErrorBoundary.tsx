import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    let readable = error.message;
    try {
      const parsed = JSON.parse(error.message) as { error?: string; operationType?: string };
      if (parsed?.error) {
        readable = `${parsed.error}`;
      }
    } catch {
      // keep raw message
    }
    return { hasError: true, message: readable };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Chore Chaos ErrorBoundary caught:', error, info);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen chaos-bg flex items-center justify-center p-6">
          <div className="chaos-card max-w-md w-full rounded-3xl p-8 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FF8A24]/20 text-[#FF8A24]">
              <AlertTriangle className="h-7 w-7" />
            </div>
            <h2 className="font-display text-2xl font-bold text-white">Chaos Interrupted</h2>
            <p className="mt-2 text-sm text-purple-200/80 leading-relaxed">
              Something went sideways in the realm. Try reloading to restore your quest session.
            </p>
            {this.state.message ? (
              <p className="mt-3 rounded-xl bg-black/30 px-3 py-2 text-xs text-purple-200/70 break-words">
                {this.state.message}
              </p>
            ) : null}
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="btn-chaos-orange mt-6 inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white whitespace-nowrap"
            >
              <RotateCcw className="h-4 w-4" />
              Reload Realm
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
