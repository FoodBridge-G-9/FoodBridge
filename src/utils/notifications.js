// Builds the full notification history for the signed-in user.
// Each item: { id, kind, title, body, time, actionable }
// `actionable` items count towards the bell badge until they are read.
const ts = (v) => {
  const t = new Date(v || 0).getTime();
  return Number.isFinite(t) ? t : 0;
};

export function buildNotifications({ role, userId, requests, donations, reviews = [], now = Date.now() }) {
  const reviewed = new Set(reviews.map((rv) => String(rv.donationId)));
  const donationById = new Map(donations.map((d) => [String(d.id), d]));
  const items = [];

  if (role === "provider") {
    const mine = new Set(
      donations
        .filter((d) => String(d.providerId) === String(userId))
        .map((d) => String(d.id)),
    );
    requests
      .filter((r) => mine.has(String(r.donationId)))
      .forEach((r) => {
        const d = donationById.get(String(r.donationId));
        const food = d?.foodName || r.donationName || "your donation";
        const stillOpen = r.status === "Requested" && d?.status === "Available";
        items.push({
          id: `req:${r.id}`,
          kind: "request",
          title: "New food request",
          body: `${r.ngoName || "An NGO"} requested ${food}.`,
          time: ts(r.createdAt),
          actionable: stillOpen,
        });
        if (r.status === "Cancelled") {
          items.push({
            id: `cancel:${r.id}`,
            kind: "cancelled",
            title: "Request cancelled",
            body: `${r.ngoName || "An NGO"} cancelled their request for ${food}.`,
            time: ts(r.updatedAt || r.createdAt),
            actionable: false,
          });
        }
      });
  } else if (role === "ngo") {
    requests
      .filter((r) => String(r.ngoId) === String(userId))
      .forEach((r) => {
        const d = donationById.get(String(r.donationId));
        const food = r.donationName || d?.foodName || "food donation";
        const deadline = ts(d?.pickupDeadline);
        const expired =
          r.status !== "Cancelled" &&
          d?.status !== "Picked Up" &&
          (d?.status === "Expired" || (deadline && deadline <= now));

        items.push({
          id: `sent:${r.id}`,
          kind: "sent",
          title: "Request sent",
          body: `You requested ${food}.`,
          time: ts(r.createdAt),
          actionable: false,
        });

        if (expired) {
          items.push({
            id: `${r.id}:Expired`,
            kind: "expired",
            title: "Food item expired ⏰",
            body: `"${food}" has expired and is no longer available for collection. Please explore other available donations.`,
            time: deadline || ts(r.updatedAt || r.createdAt),
            actionable: true,
          });
        } else if (r.status === "Accepted" || r.status === "Declined") {
          const accepted = r.status === "Accepted";
          items.push({
            id: `${r.id}:${r.status}`,
            kind: accepted ? "accepted" : "declined",
            title: accepted ? "Request accepted ✓" : "Request declined",
            body: `Your request for ${food} has been ${accepted ? "accepted" : "declined"} by the provider.`,
            time: ts(r.updatedAt || r.createdAt),
            actionable: true,
          });
        }
        if (r.status === "Accepted" && d?.status === "Picked Up") {
          items.push({
            id: `${r.id}:Completed`,
            kind: "completed",
            title: reviewed.has(String(d.id)) ? "Pickup completed 🎉" : "Rate your pickup ⭐",
            body: reviewed.has(String(d.id))
              ? `${food} was picked up. Thank you for reducing food waste!`
              : `${food} was picked up. How was your experience with the provider?`,
            time: ts(d?.pickedUpAt || r.updatedAt || r.createdAt),
            actionable: !reviewed.has(String(d.id)),
          });
        }
      });
  }

  return items.sort((a, b) => b.time - a.time);
}

export function groupByDay(items, now = Date.now()) {
  const startOf = (t) => {
    const d = new Date(t);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  };
  const today = startOf(now);
  const day = 86_400_000;
  const groups = [];
  items.forEach((item) => {
    const s = startOf(item.time);
    const label = !item.time
      ? "Earlier"
      : s >= today
        ? "Today"
        : s >= today - day
          ? "Yesterday"
          : "Earlier";
    let g = groups.find((x) => x.label === label);
    if (!g) groups.push((g = { label, items: [] }));
    g.items.push(item);
  });
  return groups;
}

export function formatNotificationTime(time) {
  if (!time) return "";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(time));
}
