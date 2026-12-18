import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
}

/**
 * Last-resort UI guard. A rendering failure must not leave the resident on a
 * blank screen with an unsent complaint. The data itself stays in localStorage
 * and is not cleared here.
 */
export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    // Keep the message in the console for local diagnosis; do not send PII to
    // any third-party service.
    console.error('GramReport UI error:', error, info.componentStack);
  }

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <div className="min-h-screen bg-[#F8F6F0] flex items-center justify-center px-4">
        <div className="max-w-md w-full card-tactile p-6 text-center space-y-4">
          <div className="mx-auto w-14 h-14 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center text-2xl">
            ⚠️
          </div>
          <h1 className="text-lg font-black text-[#0F3822]">
            स्क्रीन लोड करता आली नाही
          </h1>
          <p className="text-xs text-slate-600 leading-relaxed">
            आपली नोंदवलेली माहिती फोनमध्ये सुरक्षित आहे. कृपया पुन्हा लोड करा.
            <br />
            Your saved data is still on this device. Please reload the app.
          </p>
          <button
            type="button"
            onClick={this.handleReload}
            className="btn-primary w-full py-3 px-4 text-sm font-bold"
          >
            पुन्हा लोड करा / Reload
          </button>
        </div>
      </div>
    );
  }
}
