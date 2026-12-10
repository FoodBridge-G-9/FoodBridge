import React from "react";
import { renderHook, act } from "@testing-library/react";
import { useDebounce } from "../hooks/useDebounce";
import { buildNotifications, groupByDay } from "../utils/notifications";
import { haversine, formatEta, formatDistance } from "../utils/tracking";
import { createCredentials, verifyPassword } from "../utils/auth";

jest.mock("../utils/http", () => ({ fetchWithRetry: jest.fn() }));

describe("useDebounce", () => {
  test("only updates after the delay", () => {
    jest.useFakeTimers();
    const { result, rerender } = renderHook(({ v }) => useDebounce(v, 300), { initialProps: { v: "a" } });
    rerender({ v: "ab" });
    expect(result.current).toBe("a");
    act(() => jest.advanceTimersByTime(300));
    expect(result.current).toBe("ab");
    jest.useRealTimers();
  });
});

describe("notifications", () => {
  const donations = [{ id: 1, providerId: "p1", foodName: "Rice", status: "Claimed", pickupDeadline: "2999-01-01" }];
  const requests = [
    { id: "a", donationId: 1, ngoId: "n1", ngoName: "Hope", status: "Accepted", createdAt: "2026-01-01T10:00:00Z", updatedAt: "2026-01-01T12:00:00Z" },
  ];

  test("NGO history is newest first and has an actionable accepted item", () => {
    const items = buildNotifications({ role: "ngo", userId: "n1", requests, donations });
    expect(items[0].time).toBeGreaterThanOrEqual(items[items.length - 1].time);
    expect(items.some((i) => i.kind === "accepted" && i.actionable)).toBe(true);
  });

  test("groupByDay buckets Today and Earlier", () => {
    const groups = groupByDay([{ time: Date.now() }, { time: 0 }]);
    expect(groups.map((g) => g.label)).toEqual(["Today", "Earlier"]);
  });
});

describe("tracking helpers", () => {
  test("haversine is ~111 km per degree of latitude", () => {
    expect(Math.abs(haversine({ lat: 0, lng: 0 }, { lat: 1, lng: 0 }) - 111195)).toBeLessThan(500);
  });
  test("formats distance and ETA", () => {
    expect(formatDistance(450)).toBe("450 m");
    expect(formatDistance(1500)).toBe("1.5 km");
    expect(formatEta(30)).toBe("1 min");
  });
});

describe("password hashing", () => {
  test("verifies correct password, rejects wrong, never stores plain text", async () => {
    const creds = await createCredentials("Secret@123");
    expect(JSON.stringify(creds)).not.toContain("Secret@123");
    expect(await verifyPassword(creds, "Secret@123")).toBe(true);
    expect(await verifyPassword(creds, "nope")).toBe(false);
  });
});
