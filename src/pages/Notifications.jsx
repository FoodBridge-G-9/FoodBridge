import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useSessionContext } from "../context/SessionContext";
import { useNotifications } from "../hooks/useNotifications";
import { formatNotificationTime, groupByDay } from "../utils/notifications";

export default function Notifications() {
  const { session } = useSessionContext();
  const { items, unread, markRead, markAllRead } = useNotifications(session);
  const [filter, setFilter] = useState("all");
  const navigate = useNavigate();

  const dashboard =
    session?.role === "provider" ? "/provider/dashboard" : "/ngo/dashboard";

  const shown = filter === "unread" ? items.filter((n) => !n.read) : items;
  const groups = groupByDay(shown);

  return (
    <section className="dashboard-section">
      <div className="container notification-page">
        <div className="notification-page-header">
          <div>
            <p className="eyebrow">NOTIFICATIONS</p>
            <h1>All notifications</h1>
            <p className="muted-text">
              Everything that happened with your requests, newest first — even
              the ones you've already read.
            </p>
          </div>
          <Link className="text-link" to={dashboard}>
            ← Back to dashboard
          </Link>
        </div>

        <div className="notification-page-toolbar">
          <div className="status-filter-bar" role="tablist" aria-label="Filter notifications">
            {[
              ["all", `All (${items.length})`],
              ["unread", `Unread (${unread.length})`],
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={filter === value}
                className={`status-filter-btn ${filter === value ? "active" : ""}`}
                onClick={() => setFilter(value)}
              >
                {label}
              </button>
            ))}
          </div>

          {unread.length > 0 && (
            <button type="button" className="notification-markall" onClick={markAllRead}>
              Mark all as read
            </button>
          )}
        </div>

        {groups.length === 0 ? (
          <div className="notification-page-empty">
            <span aria-hidden="true">🔔</span>
            <p>
              {filter === "unread"
                ? "You're all caught up — nothing unread."
                : "No notifications yet. Updates about your requests will show up here."}
            </p>
          </div>
        ) : (
          groups.map((group) => (
            <div className="notification-group" key={group.label}>
              <h2>{group.label}</h2>
              <ul>
                {group.items.map((n) => (
                  <li key={n.id}>
                    <button
                      type="button"
                      className={`notification-row ${n.read ? "is-read" : "is-unread"} kind-${n.kind}`}
                      onClick={() => {
                        markRead(n.id);
                        navigate(dashboard);
                      }}
                    >
                      <span className="notification-row-dot" aria-hidden="true" />
                      <span className="notification-row-copy">
                        <strong>{n.title}</strong>
                        <span>{n.body}</span>
                      </span>
                      <time>{formatNotificationTime(n.time)}</time>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
