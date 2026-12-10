import React from "react";

// Suspense fallback shown while a lazy-loaded page or chunk downloads.
export default function PageLoader({ label = "Loading…" }) {
  return (
    <div className="page-loader" role="status" aria-live="polite">
      <span className="page-loader-spinner" aria-hidden="true" />
      <p>{label}</p>
    </div>
  );
}
