
import React, { Suspense, lazy } from "react";
import { Routes, Route } from "react-router-dom";
import Layout from "./components/Layout";
import ProtectedRoute from "./components/ProtectedRoute";
import { useSession } from "./hooks/useSession";
import { SessionContext } from "./context/SessionContext";
import PageLoader from "./components/PageLoader";
const Home = lazy(() => import("./pages/Home"));
const HowItWorks = lazy(() => import("./pages/HowItWorks"));
const FoodList = lazy(() => import("./pages/FoodList"));
const FoodDetails = lazy(() => import("./pages/FoodDetails"));
const Login = lazy(() => import("./pages/Login"));
const ProviderDashboard = lazy(() => import("./pages/ProviderDashboard"));
const NGODashboard = lazy(() => import("./pages/NGODashboard"));
const Notifications = lazy(() => import("./pages/Notifications"));
const NotFound = lazy(() => import("./pages/NotFound"));

export default function App() {
  const { session, login, logout } = useSession();

  const sessionValue = { session, login, logout };

  return (
    <SessionContext.Provider value={sessionValue}>
      <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="how-it-works" element={<HowItWorks />} />
          <Route path="food" element={<FoodList />} />
          <Route
            path="food/:id"
            element={<FoodDetails />}
          />
          <Route path="login" element={<Login onLogin={login} />} />

          <Route element={<ProtectedRoute />}>
            <Route path="notifications" element={<Notifications />} />
          </Route>

         <Route element={<ProtectedRoute allowedRole="provider" />}>
            <Route
              path="provider/dashboard"
              element={<ProviderDashboard />}
            />
          </Route>

          <Route
            element={
              <ProtectedRoute allowedRole="ngo" />
            }
          >
            <Route
              path="ngo/dashboard"
              element={<NGODashboard />}
            />
          </Route>

          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
      </Suspense>
    </SessionContext.Provider>
  );
}
