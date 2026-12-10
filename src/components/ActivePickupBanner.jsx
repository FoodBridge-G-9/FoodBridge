import React, { useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { useLocalStorage } from "../hooks/useLocalStorage";
import { useSessionContext } from "../context/SessionContext";
import { STORAGE_KEYS } from "../utils/storage";
import { TRACKING_KEY, computeMetrics, formatDistance, formatEta } from "../utils/tracking";

// Sticky bar shown while an accepted pickup is being tracked live,
// like the "order on the way" bar in food delivery apps.
export default function ActivePickupBanner() {
  const { session } = useSessionContext();
  const navigate = useNavigate();
  const donations = useSelector((s) => s.donations.items);
  const [requests] = useLocalStorage(STORAGE_KEYS.requests, []);
  const [tracking] = useLocalStorage(TRACKING_KEY, {});

  const active = useMemo(() => {
    if (!session) return null;
    const donationById = new Map(donations.map((d) => [String(d.id), d]));
    for (const r of requests) {
      const t = tracking[String(r.id)];
      const d = donationById.get(String(r.donationId));
      if (!t || !d || r.status !== "Accepted" || d.status === "Picked Up") continue;
      if (t.status !== "live" && t.status !== "arrived") continue;
      const mine =
        session.role === "ngo"
          ? String(r.ngoId) === String(session.id)
          : String(d.providerId) === String(session.id);
      if (!mine) continue;
      const lat = Number(d.coordinates?.latitude);
      const lng = Number(d.coordinates?.longitude);
      const dest = Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
      return { r, d, t, metrics: computeMetrics(t, dest) };
    }
    return null;
  }, [session, donations, requests, tracking]);

  // Reserve room at the bottom of the page so the floating bar never covers content.
  const showing = Boolean(active);
  useEffect(() => {
    document.body.classList.toggle("has-pickup-banner", showing);
    return () => document.body.classList.remove("has-pickup-banner");
  }, [showing]);

  if (!active) return null;

  const arrived = active.t.status === "arrived";
  const dashboard = session.role === "provider" ? "/provider/dashboard" : "/ngo/dashboard";
  const who = session.role === "provider" ? active.r.ngoName || "The NGO" : "You";

  const viewMap = () => {
    navigate(dashboard);
    window.setTimeout(() => {
      document
        .getElementById(`tracking-${active.r.id}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 250);
  };

  return (
    <div className={`pickup-banner ${arrived ? "is-arrived" : ""}`} role="status">
      <span className="lt-pulse" aria-hidden="true" />
      <p>
        <strong>
          {arrived
            ? `${who === "You" ? "You have" : `${who} has`} arrived`
            : "Pickup in progress"}
        </strong>
        <span>
          {" "}
          · {active.d.foodName}
          {!arrived && active.metrics
            ? ` · ${formatEta(active.metrics.etaSeconds)} (${formatDistance(active.metrics.meters)})`
            : ""}
        </span>
      </p>
      <button type="button" onClick={viewMap}>
        View map
      </button>
    </div>
  );
}
