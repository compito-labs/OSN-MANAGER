import { Component, type ErrorInfo, type ReactNode } from 'react';

export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('UI error', error, info.componentStack);
  }
  render() {
    if (this.state.error) {
      return (
        <div className="card notice">
          <h2>⚠ Error / خطأ</h2>
          <p dir="ltr">{this.state.error.message}</p>
          <button className="btn primary" onClick={() => this.setState({ error: null })}>OK</button>
        </div>
      );
    }
    return this.props.children;
  }
}
