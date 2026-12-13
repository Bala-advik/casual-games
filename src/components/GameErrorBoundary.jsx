import { Component } from 'react';

export default class GameErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '', retryCount: 0 };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage:
        error?.message || 'An unexpected error interrupted this game.',
    };
  }

  componentDidUpdate(prevProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, errorMessage: '' });
    }
  }

  handleRetry = () => {
    this.setState((prev) => ({
      hasError: false,
      errorMessage: '',
      retryCount: prev.retryCount + 1,
    }));
  };

  handleBackToHub = () => {
    this.setState({ hasError: false, errorMessage: '' });
    this.props.onBackToHub?.();
  };

  render() {
    if (this.state.hasError) {
      const { gameName = 'This game' } = this.props;
      return (
        <div
          role="alert"
          className="hub-ambient-bg min-h-screen w-full flex items-center justify-center p-4 text-slate-100"
        >
          <div className="w-full max-w-md rounded-3xl border border-white/15 bg-gradient-to-b from-[#0e254d]/95 to-[#07142b]/95 p-6 sm:p-7 text-center shadow-2xl shadow-black/70 backdrop-blur-xl">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-300 ring-1 ring-rose-400/35">
              <svg
                viewBox="0 0 24 24"
                className="h-7 w-7"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                <line x1="12" y1="9" x2="12" y2="13" />
                <line x1="12" y1="17" x2="12.01" y2="17" />
              </svg>
            </div>

            <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
              {gameName} hit a snag
            </h2>
            <p className="mt-2 text-sm text-slate-300 leading-relaxed">
              Something went wrong while loading or running the game. You can
              retry right away or return to the Casual Games hub.
            </p>

            {this.state.errorMessage && (
              <p className="mt-3 rounded-xl bg-black/30 px-3 py-2 font-mono-num text-xs text-rose-200/90 ring-1 ring-white/10 break-words">
                {this.state.errorMessage}
              </p>
            )}

            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                onClick={this.handleRetry}
                className="flex-1 cursor-pointer rounded-xl bg-gradient-to-r from-sky-400 to-blue-500 px-4 py-2.5 text-sm font-bold text-slate-950 shadow-lg shadow-blue-950/50 transition hover:brightness-110 active:scale-[0.98]"
              >
                Retry
              </button>
              <button
                type="button"
                onClick={this.handleBackToHub}
                className="flex-1 cursor-pointer rounded-xl bg-white/10 px-4 py-2.5 text-sm font-semibold text-white ring-1 ring-white/15 transition hover:bg-white/15 active:scale-[0.98]"
              >
                Back to Hub
              </button>
            </div>
          </div>
        </div>
      );
    }

    return <div key={this.state.retryCount}>{this.props.children}</div>;
  }
}
