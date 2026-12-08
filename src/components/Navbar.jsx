import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import Logo from "./Logo";
import Button from "./Button";
import { useSessionContext } from "../context/SessionContext";
import { useLocalStorage } from "../hooks/useLocalStorage";
import { STORAGE_KEYS } from "../utils/storage";

const READ_KEY = "foodbridge-read-notifications-v1";
const AUTO_CLOSE_MS = 8000;

export default function Navbar() {
  const { session, logout } = useSessionContext();
  const [open, setOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const navigate = useNavigate();
  const donations = useSelector((state) => state.donations.items);
  const [requests] = useLocalStorage(STORAGE_KEYS.requests, []);

  const [readIds, setReadIds] = useLocalStorage(READ_KEY, []);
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

  // Provider's donations
  const myDonations = useMemo(
    () =>
      donations.filter(
        (donation) => String(donation.providerId) === String(session?.id),
      ),
    [donations, session?.id],
  );

  const myDonationIds = useMemo(
    () => new Set(myDonations.map((donation) => String(donation.id))),
    [myDonations],
  );

  // Requests received by this provider
  const incomingRequests = useMemo(
    () =>
      requests
        .filter((request) => myDonationIds.has(String(request.donationId)))
        .sort(
          (a, b) =>
            new Date(b.createdAt || 0).getTime() -
            new Date(a.createdAt || 0).getTime(),
        ),
    [requests, myDonationIds],
  );

  const activeRequests = useMemo(
    () =>
      incomingRequests.filter((request) => {
        if (request.status !== "Requested") return false;

        const donation = myDonations.find(
          (item) => String(item.id) === String(request.donationId),
        );

        return donation && donation.status === "Available";
      }),
    [incomingRequests, myDonations],
  );

  // Accepted/declined requests belonging to this NGO
  const ngoNotifications = useMemo(
    () =>
      requests
        .filter(
          (request) =>
            String(request.ngoId) === String(session?.id),
        )
        .map((request) => {
          const donation = donations.find(
            (item) =>
              String(item.id) === String(request.donationId),
          );

          const expired =
            donation?.status === "Expired" ||
            (donation?.pickupDeadline &&
              new Date(donation.pickupDeadline).getTime() <= Date.now());

          return {
            ...request,
            notificationType: expired ? "Expired" : request.status,
          };
        })
        .filter((request) =>
          ["Accepted", "Declined", "Expired"].includes(
            request.notificationType,
          ),
        )
        .sort(
          (a, b) =>
            new Date(b.updatedAt || b.createdAt || 0).getTime() -
            new Date(a.updatedAt || a.createdAt || 0).getTime(),
        ),
    [requests, session?.id, donations],
  );

  const isProvider = session?.role === "provider";
  const isNgo = session?.role === "ngo";

  // Read state is stored per user, so one user's reads don't hide another's.
  const readKey = (id) => `${session?.id}:${id}`;
  const readSet = useMemo(() => new Set(readIds), [readIds]);

  const unreadProvider = activeRequests.filter(
    (request) => !readSet.has(readKey(`req:${request.id}`)),
  );
  const unreadNgo = ngoNotifications.filter(
    (request) =>
      !readSet.has(readKey(`${request.id}:${request.notificationType}`)),
  );

  const notificationCount = isProvider
    ? unreadProvider.length
    : isNgo
      ? unreadNgo.length
      : 0;

  const markRead = (id) =>
    setReadIds((current) =>
      current.includes(readKey(id)) ? current : [...current, readKey(id)],
    );

  const markAllRead = () => {
    const ids = isProvider
      ? unreadProvider.map((r) => readKey(`req:${r.id}`))
      : unreadNgo.map((r) => readKey(`${r.id}:${r.notificationType}`));
    setReadIds((current) => [...new Set([...current, ...ids])]);
  };

  const openNotification = (id) => {
    markRead(id);
    setNotificationsOpen(false);
    navigate(dashboardPath);
  };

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
                  ) : isProvider ? (
                    unreadProvider.map((request) => {
                      const donation = myDonations.find(
                        (item) =>
                          String(item.id) === String(request.donationId),
                      );
                      const id = `req:${request.id}`;

                      return (
                        <button
                          type="button"
                          className="notification-item"
                          key={request.id}
                          onClick={() => openNotification(id)}
                        >
                          <strong>New food request</strong>
                          <p>
                            {request.ngoName || "An NGO"} requested{" "}
                            {donation?.foodName ||
                              request.donationName ||
                              "your donation"}
                            .
                          </p>
                        </button>
                      );
                    })
                  ) : (
                    unreadNgo.map((request) => {
                      const expired = request.notificationType === "Expired";
                      const accepted =
                        request.status === "Accepted" && !expired;
                      const id = `${request.id}:${request.notificationType}`;

                      return (
                        <button
                          type="button"
                          className="notification-item"
                          key={id}
                          onClick={() => openNotification(id)}
                        >
                          <strong>
                            {expired
                              ? "Food item expired ⏰"
                              : accepted
                                ? "Request accepted ✓"
                                : "Request declined"}
                          </strong>

                          <p>
                            {expired
                              ? `The food item "${
                                  request.donationName || "you requested"
                                }" has expired and is no longer available for collection. Please explore other available donations.`
                              : `Your request for ${
                                  request.donationName || "food donation"
                                } ${
                                  accepted
                                    ? "has been accepted by the provider."
                                    : "has been declined by the provider."
                                }`}
                          </p>
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          )}

          {session && (
            <button className="nav-logout" type="button" onClick={handleLogout}>
              Log out
            </button>
          )}
        </nav>

        <div className="desktop-nav-action">
          {session ? (
            <Button to={dashboardPath} variant="secondary">
              Open Dashboard
            </Button>
          ) : (
            <Button to="/login">Get Started</Button>
          )}
        </div>
      </div>
    </header>
  );
}
