import { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
  fallback?: (error: Error, resetError: () => void) => ReactNode;
  sectionName?: string;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

/**
 * ErrorBoundary catches React component errors and displays a friendly fallback UI
 * Prevents entire dashboard from breaking when a single component fails
 * Supports custom fallback components for section-specific error handling
 */
class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<State> {
    // Update state so the next render will show the fallback UI
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    const section = this.props.sectionName || 'Unknown section';
    
    // Log error details to console with section context for debugging
    console.error(`[ErrorBoundary: ${section}] Caught an error:`, error);
    console.error('Component stack trace:', errorInfo.componentStack);

    // Update state with error info
    this.setState({
      error,
      errorInfo,
    });
  }

  handleReset = () => {
    // Reset error state to allow user to try again
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
    });
  };

  render() {
    if (this.state.hasError && this.state.error) {
      // Use custom fallback if provided
      if (this.props.fallback) {
        return this.props.fallback(this.state.error, this.handleReset);
      }

      // Default fallback UI (full-screen error for root-level boundary)
      return (
        <div className="min-h-screen bg-gray-900 text-white flex items-center justify-center p-6">
          <div className="max-w-2xl w-full bg-red-950 border-2 border-red-500 rounded-lg p-8">
            {/* Error Icon */}
            <div className="text-6xl text-red-400 text-center mb-4">💥</div>
            
            {/* Error Title */}
            <h1 className="text-3xl font-bold text-red-300 text-center mb-4">
              Something Went Wrong
            </h1>
            
            {/* Error Message */}
            <div className="bg-gray-900 border border-red-500 rounded p-4 mb-6">
              <p className="text-red-300 font-mono text-sm break-words">
                {this.state.error?.toString() || 'Unknown error'}
              </p>
            </div>

            {/* Component Stack Trace (collapsed by default) */}
            {this.state.errorInfo && (
              <details className="mb-6 bg-gray-900 border border-gray-700 rounded p-4">
                <summary className="cursor-pointer text-gray-400 hover:text-gray-200 font-semibold mb-2">
                  Component Stack Trace
                </summary>
                <pre className="text-xs text-gray-400 overflow-x-auto whitespace-pre-wrap">
                  {this.state.errorInfo.componentStack}
                </pre>
              </details>
            )}

            {/* Reset Button */}
            <div className="flex justify-center gap-4">
              <button
                onClick={this.handleReset}
                className="bg-cyan-600 hover:bg-cyan-700 text-white font-semibold px-6 py-3 rounded-lg transition-colors"
              >
                Reset Dashboard
              </button>
              <button
                onClick={() => window.location.reload()}
                className="bg-gray-700 hover:bg-gray-600 text-white font-semibold px-6 py-3 rounded-lg transition-colors"
              >
                Reload Page
              </button>
            </div>

            {/* Help Text */}
            <p className="text-center text-gray-400 text-sm mt-6">
              If this problem persists, check the browser console for more details.
            </p>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
