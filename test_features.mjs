import assert from "node:assert/strict";
import { buildNotifications, groupByDay } from "./src/utils/notifications.js";
import { haversine, formatEta, formatDistance } from "./src/utils/tracking.js";
import { createCredentials, verifyPassword } from "./src/utils/auth.js";

let failed = 0;
const test = async (name, fn) => {
  try { await fn(); console.log(`  ✓ ${name}`); }
  catch (e) { failed++; console.error(`  ✗ ${name}\n    ${e.message}`); }
};
console.log("=== FEATURE TESTS ===");

const donations = [
  { id: 1, providerId: "p1", foodName: "Rice", status: "Claimed", pickupDeadline: "2999-01-01" },
  { id: 2, providerId: "p1", foodName: "Bread", status: "Available", pickupDeadline: "2999-01-01" },
];
const requests = [
  { id: "a", donationId: 1, ngoId: "n1", ngoName: "Hope", status: "Accepted", createdAt: "2026-01-01T10:00:00Z", updatedAt: "2026-01-01T12:00:00Z" },
  { id: "b", donationId: 2, ngoId: "n1", ngoName: "Hope", status: "Requested", createdAt: "2026-01-02T10:00:00Z" },
];

await test("NGO history is sorted newest first", () => {
  const n = buildNotifications({ role: "ngo", userId: "n1", requests, donations });
  for (let i = 1; i < n.length; i++) assert.ok(n[i - 1].time >= n[i].time);
});
await test("NGO gets an actionable 'accepted' notification", () => {
  const n = buildNotifications({ role: "ngo", userId: "n1", requests, donations });
  assert.ok(n.some((x) => x.kind === "accepted" && x.actionable));
});
await test("Provider sees only requests for own donations; open ones are actionable", () => {
  const n = buildNotifications({ role: "provider", userId: "p1", requests, donations });
  assert.equal(n.filter((x) => x.actionable).length, 1);
  assert.equal(buildNotifications({ role: "provider", userId: "other", requests, donations }).length, 0);
});
await test("groupByDay buckets items", () => {
  const g = groupByDay([{ time: Date.now() }, { time: 0 }]);
  assert.deepEqual(g.map((x) => x.label), ["Today", "Earlier"]);
});
await test("haversine ~111 km per degree of latitude", () => {
  const d = haversine({ lat: 0, lng: 0 }, { lat: 1, lng: 0 });
  assert.ok(Math.abs(d - 111195) < 500);
});
await test("distance / ETA formatting", () => {
  assert.equal(formatDistance(450), "450 m");
  assert.equal(formatDistance(1500), "1.5 km");
  assert.equal(formatEta(30), "1 min");
});
await test("password hashing verifies and never stores plain text", async () => {
  const c = await createCredentials("Secret@123");
  assert.ok(!JSON.stringify(c).includes("Secret@123"));
  assert.equal(await verifyPassword(c, "Secret@123"), true);
  assert.equal(await verifyPassword(c, "wrong"), false);
  assert.equal(await verifyPassword({ password: "old" }, "old"), true); // legacy
});
await test("Completed pickup asks for a rating until reviewed", () => {
  const d = [{ id: 1, providerId: "p1", foodName: "Rice", status: "Picked Up", pickupDeadline: "2999-01-01" }];
  const r = [{ id: "a", donationId: 1, ngoId: "n1", status: "Accepted", createdAt: "2026-01-01T10:00:00Z" }];
  const open = buildNotifications({ role: "ngo", userId: "n1", requests: r, donations: d });
  assert.ok(open.some((x) => x.kind === "completed" && x.actionable && x.title.includes("Rate")));
  const done = buildNotifications({ role: "ngo", userId: "n1", requests: r, donations: d, reviews: [{ donationId: 1 }] });
  assert.ok(done.some((x) => x.kind === "completed" && !x.actionable));
});
console.log(failed ? `\n${failed} failed` : "\nAll feature tests passed");
process.exit(failed ? 1 : 0);
