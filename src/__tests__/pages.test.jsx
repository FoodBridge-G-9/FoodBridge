import React from "react";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import NotFound from "../pages/NotFound";
import ProtectedRoute from "../components/ProtectedRoute";
import { Routes, Route } from "react-router-dom";
import { SessionContext } from "../context/SessionContext";

describe("routing", () => {
  test("404 page renders for unknown routes", () => {
    render(<MemoryRouter><NotFound /></MemoryRouter>);
    expect(screen.getByText(/not found|404|doesn't exist|can't find/i)).toBeInTheDocument();
  });

  test("ProtectedRoute sends logged-out visitors to /login", () => {
    render(
      <SessionContext.Provider value={{ session: null }}>
        <MemoryRouter initialEntries={["/ngo/dashboard"]}>
          <Routes>
            <Route path="/login" element={<p>Login page</p>} />
            <Route element={<ProtectedRoute allowedRole="ngo" />}>
              <Route path="/ngo/dashboard" element={<p>Secret</p>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </SessionContext.Provider>,
    );
    expect(screen.getByText("Login page")).toBeInTheDocument();
    expect(screen.queryByText("Secret")).not.toBeInTheDocument();
  });

  test("ProtectedRoute blocks the wrong role", () => {
    render(
      <SessionContext.Provider value={{ session: { role: "provider", id: "p" } }}>
        <MemoryRouter initialEntries={["/ngo/dashboard"]}>
          <Routes>
            <Route path="/provider/dashboard" element={<p>Provider home</p>} />
            <Route element={<ProtectedRoute allowedRole="ngo" />}>
              <Route path="/ngo/dashboard" element={<p>Secret</p>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </SessionContext.Provider>,
    );
    expect(screen.queryByText("Secret")).not.toBeInTheDocument();
  });
});
