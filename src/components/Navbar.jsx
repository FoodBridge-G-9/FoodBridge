import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import Logo from "./Logo";
import Button from "./Button";
import ThemeToggle from "./ThemeToggle";
import { useSessionContext } from "../context/SessionContext";
import { useNotifications } from "../hooks/useNotifications";
import { formatNotificationTime } from "../utils/notifications";

const AUTO_CLOSE_MS = 8000;

export default function Navbar() {
  const { session, logout } = useSessionContext();
  const [open, setOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const navigate = useNavigate();

  const { unread, markRead, markAllRead } = useNotifications(session);
  const [hovering, setHovering] = useState(false);
  const wrapperRef = useRef(null);

  const closeMenu = () => setOpen(false);

  const handleLogout = () => {
    logout();
    closeMenu();
    setNotificationsOpen(false);
    navigate("/login");
  };

  const dashboardPath =
    session?.role === "provider" ? "/provider/dashboard" : "/ngo/dashboard";

  const isProvider = session?.role === "provider";
  const isNgo = session?.role === "ngo";

  const notificationCount = unread.length;

  const openNotification = (id) => {
    markRead(id);
    setNotificationsOpen(false);
    navigate(dashboardPath);
  };

  const visible = unread.slice(0, 6);

  const closeNotifications = useCallback(() => {
    setNotificationsOpen(false);
    setHovering(false);
  }, []);

  useEffect(() => {
    setNotificationsOpen(false);
  }, [session?.id, session?.role]);

  // Auto-close after a few seconds; the timer pauses while the pointer is
  // over the menu and restarts whenever the list changes.
  useEffect(() => {
    if (!notificationsOpen || hovering) return undefined;
    const id = window.setTimeout(closeNotifications, AUTO_CLOSE_MS);
    return () => window.clearTimeout(id);
  }, [notificationsOpen, hovering, notificationCount, closeNotifications]);

  // Close on outside click or Escape.
  useEffect(() => {
    if (!notificationsOpen) return undefined;
    const onDown = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        closeNotifications();
      }
    };
    const onKey = (e) => e.key === "Escape" && closeNotifications();
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [notificationsOpen, closeNotifications]);

  return (
    <header className="site-header">
      <div className="container nav-inner">
        <Logo />


        <nav
          className={`main-nav ${open ? "is-open" : ""}`}
          aria-label="Primary navigation"
        >
          <NavLink
            to="/"
            onClick={closeMenu}
            className={({ isActive }) => (isActive ? "active" : "")}
          >
            Home
          </NavLink>

          <NavLink
            to="/how-it-works"
            onClick={closeMenu}
            className={({ isActive }) => (isActive ? "active" : "")}
          >
            How It Works
          </NavLink>

          <NavLink
            to="/food"
            onClick={closeMenu}
            className={({ isActive }) => (isActive ? "active" : "")}
          >
            Find Food
          </NavLink>

          {session ? (
            <NavLink
              to={dashboardPath}
              onClick={closeMenu}
              className={({ isActive }) =>
                `mobile-only-link ${isActive ? "active" : ""}`
              }
            >
              {isProvider ? "Provider Dashboard" : "NGO Dashboard"}
            </NavLink>
          ) : (
            <NavLink
              to="/login"
              onClick={closeMenu}
              className="mobile-only-link"
            >
              Get Started
            </NavLink>
          )}

          {session && (
            <button className="nav-logout" type="button" onClick={handleLogout}>
              Log out
            </button>
          )}
        </nav>

        {/* Theme toggle and bell stay in the header bar on every screen size */}
        <div className="nav-tools">
          <ThemeToggle />
          {(isProvider || isNgo) && (
            <div className="notification-wrapper" ref={wrapperRef}>
              <button
                type="button"
                className="notification-button"
                aria-label={`${notificationCount} unread notifications`}
                aria-expanded={notificationsOpen}
                onClick={() => setNotificationsOpen((current) => !current)}
              >
               <span
                className={`notification-icon ${
                  notificationsOpen ? "active" : ""
                }`}
              >
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
                    <path d="M10 21h4" />
                  </svg>
                </span>

                {notificationCount > 0 && (
                  <span className="notification-count">
                    {notificationCount > 99 ? "99+" : notificationCount}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <div
                  className="notification-dropdown"
                  onMouseEnter={() => setHovering(true)}
                  onMouseLeave={() => setHovering(false)}
                >
                  <div className="notification-heading">
                    <h3>{isProvider ? "NGO Requests" : "Request Updates"}</h3>
                    {notificationCount > 0 && (
                      <button
                        type="button"
                        className="notification-markall"
                        onClick={markAllRead}
                      >
                        Mark all as read
                      </button>
                    )}
                  </div>

                  {notificationCount === 0 ? (
                    <p className="notification-empty">
                      You're all caught up — no new notifications.
                    </p>
                  ) : (
                    visible.map((n) => (
                      <button
                        type="button"
                        className="notification-item"
                        key={n.id}
                        onClick={() => openNotification(n.id)}
                      >
                        <strong>{n.title}</strong>
                        <p>{n.body}</p>
                        <small>{formatNotificationTime(n.time)}</small>
                      </button>
                    ))
                  )}

                  <Link
                    to="/notifications"
                    className="notification-footer"
                    onClick={() => setNotificationsOpen(false)}
                  >
                    View all notifications
                    {notificationCount > visible.length
                      ? ` (+${notificationCount - visible.length} more unread)`
                      : ""}
                  </Link>
                </div>
              )}
            </div>
          )}

        </div>

        <div className="desktop-nav-action">
          {session ? (
            <Button to={dashboardPath} variant="secondary">
              Open Dashboard
            </Button>
          ) : (
            <Button to="/login">Get Started</Button>
          )}
        </div>

        <button
          className="menu-toggle"
          type="button"
          aria-label="Toggle navigation menu"
          aria-expanded={open}
          onClick={() => setOpen((current) => !current)}
        >
          <span></span>
          <span></span>
          <span></span>
        </button>
      </div>
    </header>
  );
}
