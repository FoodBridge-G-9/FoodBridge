
import React from "react";
import { Outlet } from "react-router-dom";
import Navbar from "./Navbar";
import Footer from "./Footer";
import ActivePickupBanner from "./ActivePickupBanner";
import { useSessionContext } from "../context/SessionContext";

export default function Layout() {
  const { session, logout } = useSessionContext();

  return (
    <>
      <Navbar session={session} onLogout={logout} />
      <ActivePickupBanner />
      <main>
        <Outlet />
      </main>
      <Footer />
    </>
  );
}
