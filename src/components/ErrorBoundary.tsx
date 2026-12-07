import {Component, type ErrorInfo, type ReactNode} from 'react';
import {AlertCircle, RefreshCw} from 'lucide-react';
import {reportClientError} from '../utils/errorReporter';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = {hasError: false};

  static getDerivedStateFromError(): State {
    return {
      hasError: true,
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    reportClientError({
      source: 'React.ErrorBoundary',
      error,
      extra: {componentStack: info.componentStack || ''},
    });
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen w-full items-center justify-center bg-[var(--bg-cream)] p-5">
          <div className="flex w-full max-w-[420px] flex-col items-center gap-3 rounded-[28px] border border-[var(--bg-border)] bg-[var(--bg-surface)] p-6 text-center shadow-sm">
            <div className="grid h-12 w-12 place-items-center rounded-full bg-[#FFDAD6] text-[#8C1D18]">
              <AlertCircle className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="font-display text-xl font-bold text-[var(--bg-ink)]">
              Unable to complete action
            </h2>
            <p className="text-xs leading-relaxed text-[var(--bg-muted)]">
              Please reload to continue learning with Boli-Guru.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-1 inline-flex min-h-[46px] items-center gap-2 rounded-2xl bg-[#E65100] px-5 text-sm font-extrabold text-white cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Reload App</span>
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
