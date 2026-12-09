import { useMemo } from "react";
import { useSelector } from "react-redux";
import { useLocalStorage } from "./useLocalStorage";
import { STORAGE_KEYS } from "../utils/storage";
import { buildNotifications } from "../utils/notifications";

const READ_KEY = "foodbridge-read-notifications-v1";

// One source of truth for the navbar bell and the Notifications page.
export function useNotifications(session) {
  const donations = useSelector((state) => state.donations.items);
  const [requests] = useLocalStorage(STORAGE_KEYS.requests, []);
  const [reviews] = useLocalStorage(STORAGE_KEYS.reviews, []);
  const [readIds, setReadIds] = useLocalStorage(READ_KEY, []);

  const all = useMemo(
    () =>
      session
        ? buildNotifications({
            role: session.role,
            userId: session.id,
            requests,
            donations,
            reviews,
          })
        : [],
    [session, requests, donations, reviews],
  );

  const key = (id) => `${session?.id}:${id}`;
  const readSet = useMemo(() => new Set(readIds), [readIds]);

  const items = useMemo(
    () => all.map((n) => ({ ...n, read: !n.actionable || readSet.has(key(n.id)) })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [all, readSet, session?.id],
  );

  const unread = items.filter((n) => !n.read);

  const markRead = (id) =>
    setReadIds((cur) => (cur.includes(key(id)) ? cur : [...cur, key(id)]));
  const markAllRead = () =>
    setReadIds((cur) => [...new Set([...cur, ...unread.map((n) => key(n.id))])]);

  return { items, unread, markRead, markAllRead };
}
