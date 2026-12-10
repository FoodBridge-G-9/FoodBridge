import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, TileLayer, Marker, Polyline, useMap } from "react-leaflet";
import L from "leaflet";
import { useLocalStorage } from "../hooks/useLocalStorage";
import { MAP_TILE_URL, ROUTING_API_URL } from "../config";
import {
  TRACKING_KEY,
  bearing,
  computeMetrics,
  fetchRoute,
  formatDistance,
  formatEta,
  haversine,
} from "../utils/tracking";

const ARRIVED_METERS = 60;
const ARRIVING_METERS = 500;

const pinIcon = (emoji, cls) =>
  L.divIcon({
    className: "lt-marker-wrap",
    html: `<div class="lt-marker ${cls}">${emoji}</div>`,
    iconSize: [40, 40],
    iconAnchor: [20, 20],
  });

const providerIcon = pinIcon("🍽️", "lt-provider");
const ngoIcon = pinIcon("🚚", "lt-ngo");
const providerLiveIcon = pinIcon("🧑‍🍳", "lt-provider-live");

function FitBounds({ points }) {
  const map = useMap();
  const fitted = useRef(false);
  const key = points.map((p) => `${p.lat.toFixed(3)},${p.lng.toFixed(3)}`).join("|");
  useEffect(() => {
    if (!points.length) return;
    // Fit once for the endpoints, then keep following gently.
    if (!fitted.current && points.length > 1) {
      map.fitBounds(points.map((p) => [p.lat, p.lng]), { padding: [50, 50] });
      fitted.current = true;
    } else if (points.length === 1) {
      map.setView([points[0].lat, points[0].lng], 15);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, map]);
  return null;
}

function stageOf(track, metrics) {
  if (!track || track.status === "idle") return 0;
  if (track.status === "arrived" || (metrics && metrics.meters <= ARRIVED_METERS)) return 3;
  if (metrics && metrics.meters <= ARRIVING_METERS) return 2;
  return 1;
}

const STAGES = ["Accepted", "On the way", "Arriving", "Arrived"];

export default function LiveTracking({ request, donation, role }) {
  const [all, setAll] = useLocalStorage(TRACKING_KEY, {});
  const requestId = String(request.id);
  const track = all[requestId];
  const [error, setError] = useState("");
  // Async state for the road-route request: idle | loading | ok | error
  const [routeState, setRouteState] = useState("idle");
  const watchRef = useRef(null);
  const provWatchRef = useRef(null);
  const simRef = useRef(null);
  const lastRouteFetch = useRef({ t: 0, pos: null });
  const [, tick] = useState(0);

  const dest = useMemo(() => {
    const lat = Number(donation?.coordinates?.latitude);
    const lng = Number(donation?.coordinates?.longitude);
    return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
  }, [donation]);

  const patch = useCallback(
    (changes) =>
      setAll((cur) => ({
        ...cur,
        [requestId]: { ...(cur[requestId] || { status: "idle" }), ...changes },
      })),
    [requestId, setAll],
  );

  const stopSources = useCallback(() => {
    if (watchRef.current != null) navigator.geolocation?.clearWatch(watchRef.current);
    if (simRef.current) clearInterval(simRef.current);
    if (provWatchRef.current != null) navigator.geolocation?.clearWatch(provWatchRef.current);
    provWatchRef.current = null;
    watchRef.current = null;
    simRef.current = null;
  }, []);

  useEffect(() => stopSources, [stopSources]);

  // Re-render every few seconds so "updated Xs ago" stays fresh on both sides.
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 5000);
    return () => clearInterval(id);
  }, []);

  const loadRoute = useCallback(
    async (from) => {
      if (!dest) return null;
      setRouteState("loading");
      const route = await fetchRoute(from, dest, ROUTING_API_URL);
      setRouteState(route ? "ok" : "error");
      return route;
    },
    [dest],
  );

  const pushPosition = useCallback(
    async (pos, speedMps) => {
      const prev = lastRouteFetch.current;
      const needRoute =
        !prev.pos ||
        (Date.now() - prev.t > 30000 && haversine(prev.pos, pos) > 200);
      let route;
      if (needRoute && dest) {
        lastRouteFetch.current = { t: Date.now(), pos };
        route = await loadRoute(pos);
      }
      setAll((cur) => {
        const old = cur[requestId] || {};
        const heading = old.position && haversine(old.position, pos) > 3
          ? bearing(old.position, pos) : old.heading;
        const next = {
          ...old,
          status: "live",
          position: pos,
          heading,
          speedMps: speedMps ?? old.speedMps ?? 0,
          updatedAt: Date.now(),
        };
        if (route) next.route = route;
        if (haversine(pos, dest) <= ARRIVED_METERS) next.status = "arrived";
        return { ...cur, [requestId]: next };
      });
    },
    [dest, loadRoute, requestId, setAll],
  );

  const startReal = () => {
    setError("");
    if (!navigator.geolocation) {
      setError("This browser doesn't support location tracking.");
      return;
    }
    stopSources();
    patch({ status: "live", mode: "gps", startedAt: Date.now() });
    watchRef.current = navigator.geolocation.watchPosition(
      (p) =>
        pushPosition(
          { lat: p.coords.latitude, lng: p.coords.longitude },
          p.coords.speed ?? undefined,
        ),
      (e) => {
        setError(
          e.code === e.PERMISSION_DENIED
            ? "Location permission denied. Allow it in browser settings, or try the demo trip."
            : "Couldn't get your location. Try again or use the demo trip.",
        );
        stopSources();
        patch({ status: "idle" });
      },
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 },
    );
  };

  // Demo: drive along the road route from ~3 km away so tracking can be tried without moving.
  const startDemo = async () => {
    setError("");
    if (!dest) return;
    stopSources();
    const start = { lat: dest.lat + 0.02, lng: dest.lng + 0.018 };
    patch({ status: "live", mode: "demo", startedAt: Date.now(), position: start, speedMps: 8 });
    let path = await loadRoute(start);
    if (!path) {
      path = Array.from({ length: 41 }, (_, i) => ({
        lat: start.lat + ((dest.lat - start.lat) * i) / 40,
        lng: start.lng + ((dest.lng - start.lng) * i) / 40,
      }));
    }
    lastRouteFetch.current = { t: Date.now(), pos: start };
    patch({ route: path, position: path[0] });
    // Resample so a trip lasts about a minute at a steady pace.
    const steps = 60;
    let i = 0;
    simRef.current = setInterval(() => {
      i += 1;
      const idx = Math.min(path.length - 1, Math.round((i / steps) * (path.length - 1)));
      const p = path[idx];
      setAll((cur) => {
        const old = cur[requestId] || {};
        const prev = old.position;
        const done = idx >= path.length - 1;
        return {
          ...cur,
          [requestId]: {
            ...old,
            status: done ? "arrived" : "live",
            position: p,
            heading: prev && haversine(prev, p) > 1 ? bearing(prev, p) : old.heading,
            speedMps: 8,
            updatedAt: Date.now(),
          },
        };
      });
      if (idx >= path.length - 1) stopSources();
    }, 1000);
  };

  // Provider shares their own live position (e.g. staff stepping out to hand over food).
  const startProviderShare = () => {
    setError("");
    if (!navigator.geolocation) {
      setError("This browser doesn't support location sharing.");
      return;
    }
    if (provWatchRef.current != null) navigator.geolocation.clearWatch(provWatchRef.current);
    provWatchRef.current = navigator.geolocation.watchPosition(
      (p) =>
        patch({
          providerPosition: { lat: p.coords.latitude, lng: p.coords.longitude },
          providerUpdatedAt: Date.now(),
          providerSharing: true,
        }),
      (e) => {
        setError(
          e.code === e.PERMISSION_DENIED
            ? "Location permission denied. Allow it in browser settings."
            : "Couldn't get your location. Please try again.",
        );
        stopProviderShare();
      },
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 },
    );
    patch({ providerSharing: true });
  };

  const stopProviderShare = () => {
    if (provWatchRef.current != null) navigator.geolocation?.clearWatch(provWatchRef.current);
    provWatchRef.current = null;
    patch({ providerSharing: false, providerPosition: null });
  };

  const stopTrip = () => {
    stopSources();
    patch({ status: "idle", position: null, route: null });
  };

  const markArrived = () => {
    stopSources();
    patch({ status: "arrived", updatedAt: Date.now() });
  };

  const metrics = computeMetrics(track, dest);
  const stage = stageOf(track, metrics);
  const live = track?.status === "live" || track?.status === "arrived";
  const secondsAgo = track?.updatedAt ? Math.max(0, Math.round((Date.now() - track.updatedAt) / 1000)) : null;
  const stale = track?.status === "live" && secondsAgo != null && secondsAgo > 45;
  const ngoName = request.ngoName || "NGO";

  if (!dest) {
    return (
      <div className="live-tracking lt-empty">
        Live tracking needs the provider's pickup coordinates, which this donation doesn't have.
      </div>
    );
  }

  const providerLive = track?.providerSharing && track?.providerPosition;
  const points = [dest, ...(track?.position ? [track.position] : []), ...(providerLive ? [track.providerPosition] : [])];
  const route = track?.route?.map((p) => [p.lat, p.lng]);

  return (
    <section className="live-tracking" id={`tracking-${requestId}`}>
      <header className="lt-head">
        <div>
          <h3>
            {stage === 3 ? "📍 NGO has arrived" : live ? "🚚 Live tracking" : "🚚 Pickup tracking"}
          </h3>
          <p>
            {role === "provider"
              ? live
                ? `${ngoName} is ${stage === 3 ? "at your location" : "heading to your location"}.`
                : `Waiting for ${ngoName} to start their trip.`
              : live
                ? "Your live location is shared with the provider."
                : "Start your trip to share live location with the provider."}
          </p>
        </div>
        {live && stage < 3 && metrics && (
          <div className="lt-eta">
            <strong>{formatEta(metrics.etaSeconds)}</strong>
            <span>{formatDistance(metrics.meters)} away</span>
          </div>
        )}
      </header>

      <ol className="lt-steps">
        {STAGES.map((s, i) => (
          <li key={s} className={i <= stage ? "done" : ""}>
            <span className="lt-dot" />
            {s}
          </li>
        ))}
      </ol>

      <div className="lt-map">
        <MapContainer center={[dest.lat, dest.lng]} zoom={14} scrollWheelZoom={false} style={{ height: "100%", width: "100%" }}>
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url={MAP_TILE_URL}
          />
          {route && <Polyline positions={route} pathOptions={{ color: "#2f7d4f", weight: 5, opacity: 0.85 }} />}
          <Marker position={[dest.lat, dest.lng]} icon={providerIcon} />
          {live && routeState === "loading" && (
        <small className="lt-updated" role="status">Finding the best road route…</small>
      )}
      {live && routeState === "error" && (
        <small className="lt-route-error" role="alert">
          Couldn't load the road route, so a straight line is used for the ETA.{" "}
          {role === "ngo" && track?.position && (
            <button
              type="button"
              className="text-link"
              onClick={async () => {
                const route = await loadRoute(track.position);
                if (route) patch({ route });
              }}
            >
              Retry
            </button>
          )}
        </small>
      )}

      {providerLive && (
            <Marker position={[track.providerPosition.lat, track.providerPosition.lng]} icon={providerLiveIcon} />
          )}
          {track?.position && (
            <Marker position={[track.position.lat, track.position.lng]} icon={ngoIcon} />
          )}
          <FitBounds points={points} />
        </MapContainer>
        {stale && <div className="lt-stale">Signal lost · last seen {secondsAgo}s ago</div>}
      </div>

      {providerLive && (
        <small className="lt-updated">
          <span className="lt-pulse" /> {request.providerName || donation?.provider || "The provider"} is sharing their live location (🧑‍🍳)
        </small>
      )}

      {live && secondsAgo != null && (
        <small className="lt-updated">
          <span className="lt-pulse" /> Updated {secondsAgo < 5 ? "just now" : `${secondsAgo}s ago`}
          {track.mode === "demo" ? " · demo trip" : ""}
        </small>
      )}

      {role === "provider" && stage < 3 && (
        <div className="lt-actions">
          {track?.providerSharing ? (
            <button type="button" className="button button-secondary" onClick={stopProviderShare}>
              Stop sharing my location
            </button>
          ) : (
            <button type="button" className="button button-primary" onClick={startProviderShare}>
              Share my live location
            </button>
          )}
        </div>
      )}

      {role === "ngo" && (
        <div className="lt-actions">
          {!live || track.status === "idle" ? (
            <>
              <button type="button" className="button button-primary" onClick={startReal}>
                Start trip (share live location)
              </button>
              <button type="button" className="button button-secondary" onClick={startDemo}>
                Try demo trip
              </button>
            </>
          ) : (
            <>
              {stage < 3 && (
                <button type="button" className="button button-primary" onClick={markArrived}>
                  I've arrived
                </button>
              )}
              <button type="button" className="button button-secondary" onClick={stopTrip}>
                {stage === 3 ? "Reset" : "Stop sharing"}
              </button>
            </>
          )}
        </div>
      )}
      {error && <p className="lt-error" role="alert">{error}</p>}
    </section>
  );
}
