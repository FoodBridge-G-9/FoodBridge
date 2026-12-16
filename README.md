# FoodBridge

Connects surplus-food providers (restaurants, bakeries) with NGOs and shelters.
Providers list donations, NGOs request them, and both sides can follow the pickup live on a map.

## Run locally

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # legacy checks + Jest / React Testing Library
npm run build      # production build in dist/
npm run preview    # serve the production build locally
```

## Features

- Roles: provider and NGO, with protected routes and demo FSSAI / NGO verification
- Donations CRUD (Redux Toolkit), requests, accept / decline, picked-up flow
- Find Food: search (debounced), filters, sorting, **nearest first**, infinite scroll
- **Live tracking** (Leaflet + OSRM): moving NGO marker, route, ETA, provider live location, sticky pickup bar
- Notifications: bell menu, full history page, read / unread
- Reviews and food-safety reports, light / dark theme, toasts and confirm dialogs

## Where each course topic lives

| Topic                                                         | Where                                                                                        |
| ------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Components, props, state, lists, conditional rendering        | `src/components`, `src/pages`                                                                |
| useState / useEffect / useRef / useMemo / useCallback         | `Navbar`, `FoodList`, `LiveTracking`, `Modal`                                                |
| Custom hooks                                                  | `src/hooks` (`useLocalStorage`, `useDebounce`, `useNotifications`, `useTheme`, `useSession`) |
| Composition and reusable UI                                   | `src/components/ui` (`Modal`, `Tabs`, `FormField`), `FoodCard`, `SectionHeading`             |
| React Router: nested, dynamic, protected, 404                 | `src/App.jsx`, `ProtectedRoute`, `/food/:id`, `NotFound`                                     |
| Context API                                                   | `SessionContext`, `ToastContext`                                                             |
| Redux Toolkit                                                 | `src/app/store.js`, `src/features/donations`                                                 |
| Forms and validation                                          | `Login.jsx`, `ProviderDashboard.jsx`, `FormField`                                            |
| Modal, tabs, toast                                            | `ui/Modal`, `ui/Tabs`, `ToastContext`                                                        |
| Search / filter / sort, debounce, pagination, infinite scroll | `FoodList.jsx`, `useDebounce`                                                                |
| REST APIs, loading / error / retry                            | `utils/http.js` (`fetchWithRetry`), OSRM route in `utils/tracking.js`                        |
| Lifting state up, prop drilling                               | `NGODashboard` -> `LiveTracking` / `FoodCard`                                                |
| Performance: memo, lazy loading, code splitting               | `React.memo(FoodCard)`, `React.lazy` pages and map, `Suspense`                               |
| Error boundary                                                | `components/ErrorBoundary.jsx`                                                               |
| Testing                                                       | `src/__tests__` (Jest + React Testing Library), `test_app.js`                                |
| Build and deployment                                          | `vercel.json`, `netlify.toml`, `public/_redirects`, `.env.example`                           |

## Environment variables

Copy `.env.example` to `.env`. Only `VITE_*` variables reach the browser, so never store secrets there.

## Deploy

**Netlify:** "Add new site" from Git, build `npm run build`, publish `dist`. `netlify.toml` and `public/_redirects` handle SPA routing.
Add the `VITE_*` variables in the host's Environment Variables screen, then redeploy.

## Known limits (demo)

- Data and login live in the browser's localStorage, so live tracking syncs between tabs of one browser, not across devices. A real deployment needs a backend (database, auth, WebSockets).
- Passwords are hashed in the browser (SHA-256 + salt) as a stopgap; use server-side bcrypt / JWT in production.
