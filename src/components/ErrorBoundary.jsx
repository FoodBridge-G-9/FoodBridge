import React from "react";

// Catches render errors so one broken page doesn't blank the whole app.
export default class ErrorBoundary extends React.Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("FoodBridge error boundary:", error, info);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <section className="dashboard-section">
        <div className="container error-boundary" role="alert">
          <h1>Something went wrong</h1>
          <p>An unexpected error occurred while showing this page.</p>
          <button
            type="button"
            className="button button-primary"
            onClick={() => this.setState({ error: null })}
          >
            Try again
          </button>
        </div>
      </section>
    );
  }
}
