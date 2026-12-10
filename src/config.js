// Runtime configuration read from Vite environment variables (see .env.example).
// Only variables prefixed with VITE_ are exposed to the browser.
const env = import.meta.env ?? {};

export const APP_NAME = env.VITE_APP_NAME || "FoodBridge";

// Routing API used for road routes and ETA (OSRM-compatible).
export const ROUTING_API_URL =
  env.VITE_ROUTING_API_URL || "https://router.project-osrm.org/route/v1/driving";

// Map tile server.
export const MAP_TILE_URL =
  env.VITE_MAP_TILE_URL || "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
