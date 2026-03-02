"use client";

import React from "react";

// ---------------------------------------------------------------------------
// ErrorBoundary — catches render errors in any child component tree
// ---------------------------------------------------------------------------
//
// WHY A CLASS COMPONENT?
// React Error Boundaries MUST be class components. There is no hook
// equivalent for componentDidCatch and getDerivedStateFromError.
// This is one of the few remaining good reasons to use a class component
// in modern React. Every interviewer knows this fact — it's worth saying.
//
// HOW IT WORKS:
//  1. Renders children normally as long as nothing throws.
//  2. If any child throws during render, React calls getDerivedStateFromError
//     which updates state.hasError → true.
//  3. On the next render, we show the fallback UI instead of children.
//  4. componentDidCatch lets us log the error for monitoring (e.g. Sentry).
// ---------------------------------------------------------------------------

interface Props {
  /** The content to protect */
  children: React.ReactNode;
  /**
   * Optional custom fallback UI.
   * Defaults to a minimal, non-jarring error card.
   */
  fallback?: React.ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, errorMessage: "" };
  }

  // Called during render when a child throws.
  // Must return the new state — this is what triggers a re-render.
  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, errorMessage: error.message };
  }

  // Called after render with the error and extra info.
  // Good place to log to an error-monitoring service (e.g. Sentry).
  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error("[ErrorBoundary] Caught a render error:", error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      // If the parent provided a custom fallback, use it
      if (this.props.fallback) {
        return this.props.fallback;
      }

      // Default fallback — subtle, non-alarming, matches dark UI
      return (
        <div className="flex flex-col items-center justify-center h-full w-full p-4 gap-2">
          <div className="bg-zinc-800 border border-zinc-700 rounded-lg p-6 max-w-sm text-center">
            <p className="text-zinc-300 font-semibold text-sm">
              Something went wrong
            </p>
            <p className="text-zinc-500 text-xs mt-1">
              This section failed to load. Try refreshing the page.
            </p>
            <button
              onClick={() => this.setState({ hasError: false, errorMessage: "" })}
              className="mt-4 text-xs text-indigo-400 hover:text-indigo-300 transition-colors underline"
            >
              Try again
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
