import React from 'react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallbackTitle?: string;
  fallbackMessage?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('[NEXUS ErrorBoundary]', error, errorInfo);
  }

  handleReload = () => {
    this.setState({ hasError: false, error: null });
    window.location.reload();
  };

  handleDismiss = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex-1 flex items-center justify-center p-8">
          <div className="max-w-md w-full text-center space-y-5">
            {/* Icon */}
            <div className="w-16 h-16 mx-auto rounded-2xl bg-red-50 flex items-center justify-center">
              <svg xmlns="http://www.w3.org/2000/svg" className="w-8 h-8 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
              </svg>
            </div>

            {/* Text */}
            <div className="space-y-2">
              <h3 className="text-gray-900 font-bold text-lg">
                {this.props.fallbackTitle || 'Đã xảy ra lỗi'}
              </h3>
              <p className="text-gray-500 text-sm leading-relaxed">
                {this.props.fallbackMessage || 'Một thành phần gặp sự cố. Bạn có thể thử tải lại trang hoặc tiếp tục sử dụng các tính năng khác.'}
              </p>
            </div>

            {/* Error detail (collapsed) */}
            {this.state.error && (
              <details className="text-left bg-gray-50 rounded-xl p-4 border border-gray-100">
                <summary className="text-xs font-bold text-gray-400 cursor-pointer hover:text-gray-600 transition-colors">
                  Chi tiết lỗi (dành cho kỹ thuật viên)
                </summary>
                <pre className="mt-2 text-[10px] text-red-600 font-mono whitespace-pre-wrap break-all leading-relaxed">
                  {this.state.error.message}
                </pre>
              </details>
            )}

            {/* Actions */}
            <div className="flex items-center justify-center gap-3">
              <button
                onClick={this.handleDismiss}
                className="px-5 py-2.5 rounded-xl text-sm font-bold text-gray-500 hover:text-gray-700 hover:bg-gray-100 transition-all active:scale-95"
              >
                Thử lại
              </button>
              <button
                onClick={this.handleReload}
                className="px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-[#C41E3A] hover:bg-[#8B0000] transition-all shadow-lg shadow-red-900/20 active:scale-95"
              >
                Tải lại trang
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
