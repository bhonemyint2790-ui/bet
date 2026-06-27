import { Component, type ReactNode } from "react";

interface Props { children: ReactNode; fallback?: ReactNode; }
interface State { hasError: boolean; }

class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };
  static getDerivedStateFromError = () => ({ hasError: true });
  componentDidCatch(error: Error, info: any) { console.error("ErrorBoundary:", error, info); }
  render() {
    if (this.state.hasError) return this.props.fallback ?? <div className="p-8 text-center text-red-400">Something went wrong. Please refresh.</div>;
    return this.props.children;
  }
}

export default ErrorBoundary;