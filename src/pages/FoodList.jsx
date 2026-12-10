import React, { useEffect, useMemo, useRef, useState } from "react";
import { useDebounce } from "../hooks/useDebounce";
import FoodCard from "../components/FoodCard";
import SectionHeading from "../components/SectionHeading";
import { useSelector } from "react-redux";
import { parseDeadline } from "../utils/donationUtils";
import { haversine, formatDistance } from "../utils/tracking";
import { useLocalStorage } from "../hooks/useLocalStorage";
import { useSessionContext } from "../context/SessionContext";
import { STORAGE_KEYS } from "../utils/storage";
import {
  getProviderRatingSummary,
  getFairProviderScore,
} from "../utils/providerRatings";

const SORT_OPTIONS = [
  { value: "urgent", label: "Pickup deadline: soonest" },
  { value: "newest", label: "Newest listings" },
  { value: "quantity-desc", label: "Most quantity" },
  { value: "name-asc", label: "Name (A–Z)" },
  { value: "rating-desc", label: "Provider rating: highest first" },
  { value: "distance", label: "Nearest to me" },
];

export default function FoodList() {
  const donations = useSelector((state) => state.donations.items);
  const { session } = useSessionContext();

  const [reviews] = useLocalStorage(STORAGE_KEYS.reviews, []);
  const [requests] = useLocalStorage(STORAGE_KEYS.requests, []);

  // Filters are remembered across refreshes (per browser).
  const [search, setSearch] = useLocalStorage("foodbridge-find-search", "");
  const [category, setCategory] = useLocalStorage("foodbridge-find-category", "All");
  const [foodType, setFoodType] = useLocalStorage("foodbridge-find-foodtype", "All");
  const [location, setLocation] = useLocalStorage("foodbridge-find-location", "All");
  const [sortBy, setSortBy] = useLocalStorage("foodbridge-find-sort", "urgent");
  const [showUrgentOnly, setShowUrgentOnly] = useLocalStorage(
    "foodbridge-find-urgent",
    false,
  );
  const [now, setNow] = useState(Date.now());
  const [myPos, setMyPos] = useState(null);
  const [geoMsg, setGeoMsg] = useState("");
  const [geoLoading, setGeoLoading] = useState(false);

  const requestLocation = () => {
    if (!navigator.geolocation) {
      setGeoMsg("Your browser doesn't support location access.");
      return;
    }
    setGeoLoading(true);
    setGeoMsg("");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setMyPos({ lat: p.coords.latitude, lng: p.coords.longitude });
        setGeoLoading(false);
      },
      (e) => {
        setGeoMsg(
          e.code === e.PERMISSION_DENIED
            ? "Location permission denied — allow it in browser settings to sort by distance."
            : "Couldn't detect your location. Please try again.",
        );
        setGeoLoading(false);
        setSortBy((cur) => (cur === "distance" ? "urgent" : cur));
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    );
  };

  // "Nearest to me" needs a fresh GPS fix after a refresh.
  useEffect(() => {
    if (sortBy === "distance" && !myPos) requestLocation();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSortChange = (value) => {
    setSortBy(value);
    if (value === "distance" && !myPos) requestLocation();
  };

  const distanceOf = (donation) => {
    const lat = Number(donation?.coordinates?.latitude);
    const lng = Number(donation?.coordinates?.longitude);
    if (!myPos || donation?.coordinates?.latitude == null || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    return haversine(myPos, { lat, lng });
  };

  useEffect(() => {
    const intervalId = window.setInterval(() => setNow(Date.now()), 30_000);

    return () => window.clearInterval(intervalId);
  }, []);

  const availableDonations = useMemo(
    () => donations,
    [donations],
  );


  const categories = useMemo(
    () => [
      "All",
      ...new Set(
        availableDonations.map((item) => item.category).filter(Boolean),
      ),
    ],
    [availableDonations],
  );

  const locations = useMemo(
    () => [
      "All",
      ...new Set(
        availableDonations.map((item) => item.location).filter(Boolean),
      ),
    ],
    [availableDonations],
  );

  // Debounce typing so the list isn't re-filtered on every keystroke.
  const debouncedSearch = useDebounce(search, 300);

  const filteredDonations = useMemo(() => {
    const normalizedSearch = debouncedSearch.trim().toLowerCase();

    const matches = availableDonations.filter((donation) => {
      const searchableText = [
        donation.foodName,
        donation.provider,
        donation.location,
        donation.description,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      const matchesSearch =
        !normalizedSearch || searchableText.includes(normalizedSearch);

      const matchesCategory =
        category === "All" || donation.category === category;

      const matchesType = foodType === "All" || donation.foodType === foodType;

      const matchesLocation =
        location === "All" || donation.location === location;

      const deadline = parseDeadline(donation.pickupDeadline);
      const isUrgent = deadline !== null && deadline - now <= 60 * 60 * 1000;

      return (
        matchesSearch &&
        matchesCategory &&
        matchesType &&
        matchesLocation &&
        (!showUrgentOnly || isUrgent)
      );
    });

    const sorted = [...matches];

    if (sortBy === "urgent") {
      sorted.sort(
        (a, b) =>
          (parseDeadline(a.pickupDeadline) ?? Infinity) -
          (parseDeadline(b.pickupDeadline) ?? Infinity),
      );
    } else if (sortBy === "quantity-desc") {
      sorted.sort((a, b) => Number(b.quantity) - Number(a.quantity));
    } else if (sortBy === "name-asc") {
      sorted.sort((a, b) => (a.foodName || "").localeCompare(b.foodName || ""));
    } else if (sortBy === "newest") {
      sorted.sort(
        (a, b) =>
          new Date(b.createdAt || 0).getTime() -
          new Date(a.createdAt || 0).getTime(),
      );
    } else if (sortBy === "distance") {
      // Listings without coordinates go last.
      sorted.sort(
        (a, b) => (distanceOf(a) ?? Infinity) - (distanceOf(b) ?? Infinity),
      );
    } else if (sortBy === "rating-desc") {
      sorted.sort((a, b) => {
        const ratingA = getProviderRatingSummary(reviews, a.providerId);
        const ratingB = getProviderRatingSummary(reviews, b.providerId);

        if (!ratingA.count && ratingB.count) return 1;
        if (!ratingB.count && ratingA.count) return -1;

        return (
          getFairProviderScore(reviews, b.providerId) -
            getFairProviderScore(reviews, a.providerId) ||
          ratingB.count - ratingA.count
        );
      });
    }

    return sorted;
  }, [
    availableDonations,
    debouncedSearch,
    category,
    foodType,
    location,
    sortBy,
    showUrgentOnly,
    now,
    reviews,
    myPos,
  ]);

  // Pagination with infinite scroll: show 6 cards, load more as the user scrolls.
  const PAGE_SIZE = 6;
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const sentinelRef = useRef(null);
  const pageItems = filteredDonations.slice(0, visibleCount);
  const hasMore = visibleCount < filteredDonations.length;

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [debouncedSearch, category, foodType, location, sortBy, showUrgentOnly]);

  useEffect(() => {
    if (!hasMore || !sentinelRef.current || !("IntersectionObserver" in window)) {
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) setVisibleCount((c) => c + PAGE_SIZE);
      },
      { rootMargin: "240px" },
    );
    observer.observe(sentinelRef.current);
    return () => observer.disconnect();
  }, [hasMore, visibleCount]);

  const resetFilters = () => {
    setSearch("");
    setCategory("All");
    setFoodType("All");
    setLocation("All");
    setSortBy("urgent");
    setShowUrgentOnly(false);
  };

  const urgentCount = availableDonations.filter((item) => {
    const deadline = parseDeadline(item.pickupDeadline);
    return deadline !== null && deadline - now <= 60 * 60 * 1000;
  }).length;

  return (
    <div>
      <section className="page-hero section-tinted">
        <div className="container">
          <p className="eyebrow">SURPLUS FOOD, READY TO BE RESCUED</p>
          <h1>Find food before the pickup window closes.</h1>
          <p>
            Browse current listings, compare quantities, and prioritize
            donations that need collection soon.
          </p>

          <div className="listing-summary-pills">
            <span>{availableDonations.length} available listings</span>
            <span>{urgentCount} urgent within 1 hour</span>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="search-panel">
            {/* ROW 1: Search + Urgent filter */}
            <div className="search-panel-top">
              <label className="search-field">
                <span aria-hidden="true">⌕</span>
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search food, provider, location or details"
                  aria-label="Search food, provider, location or details"
                />
              </label>

              <label className="urgent-only-control">
                <span className="urgent-only-icon" aria-hidden="true">
                  ⏱
                </span>

                <span className="urgent-only-text">
                  <span className="urgent-only-title">Urgent pickups only</span>
                  <span className="urgent-only-subtitle">
                    Prioritize food nearing its pickup deadline
                  </span>
                </span>

                <input
                  type="checkbox"
                  checked={showUrgentOnly}
                  onChange={(event) => setShowUrgentOnly(event.target.checked)}
                  aria-label="Show urgent pickups only"
                />

                <span className="urgent-only-switch" />
              </label>
            </div>

            {/* ROW 2: All dropdown filters */}
            <div className="search-panel-filters">
              <label className="filter-field">
                <span className="filter-field-label">Category</span>
                <select
                  value={category}
                  onChange={(event) => setCategory(event.target.value)}
                >
                  {categories.map((item) => (
                    <option key={item} value={item}>
                      {item === "All" ? "All Categories" : item}
                    </option>
                  ))}
                </select>
              </label>

              <label className="filter-field">
                <span className="filter-field-label">Location</span>
                <select
                  value={location}
                  onChange={(event) => setLocation(event.target.value)}
                >
                  {locations.map((item) => (
                    <option key={item} value={item}>
                      {item === "All" ? "All Locations" : item}
                    </option>
                  ))}
                </select>
              </label>

              <label className="filter-field">
                <span className="filter-field-label">Food type</span>
                <select
                  value={foodType}
                  onChange={(event) => setFoodType(event.target.value)}
                >
                  <option value="All">All Types</option>
                  <option value="Vegetarian">Vegetarian</option>
                  <option value="Non-Vegetarian">Non-Vegetarian</option>
                </select>
              </label>

              <label className="filter-field">
                <span className="filter-field-label">Sort by</span>
                <select
                  value={sortBy}
                  onChange={(event) => handleSortChange(event.target.value)}
                >
                  {SORT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          {(sortBy === "distance" || geoMsg) && (
            <p className="distance-note" role="status">
              {geoLoading
                ? "Detecting your location…"
                : geoMsg ||
                  (myPos
                    ? "Sorted by distance from your current location."
                    : "")}
              {!geoLoading && !myPos && (
                <button type="button" className="text-link" onClick={requestLocation}>
                  Use my location
                </button>
              )}
            </p>
          )}

          <div className="section-heading-row list-heading-row">
            <SectionHeading
              title={`${filteredDonations.length} donation${
                filteredDonations.length === 1 ? "" : "s"
              } found`}
              description="Listings are sorted by pickup urgency by default."
            />

            <button
              className="button button-secondary reset-filters-button"
              type="button"
              onClick={resetFilters}
            >
              Reset filters
            </button>
          </div>

          {filteredDonations.length > 0 ? (
            <>
            <div className="food-grid">
              {pageItems.map((donation) => {
                const myRequest =
                  session?.role === "ngo"
                    ? requests.find(
                        (request) =>
                          String(request.donationId) === String(donation.id) &&
                          String(request.ngoId) === String(session.id),
                      )
                    : null;

                const alreadyClaimed = ["Claimed", "Picked Up"].includes(
                  donation.status,
                );

                const requestPending = myRequest?.status === "Requested";
                const requestAccepted = myRequest?.status === "Accepted";

                
                const deadline = parseDeadline(donation.pickupDeadline);

                const expired =
                  donation.status === "Expired" ||
                  (deadline !== null && deadline <= now);

                const disabled =
                  alreadyClaimed ||
                  requestPending ||
                  requestAccepted ||
                  expired;

                return (
                  <FoodCard
                    donation={donation}
                    distanceLabel={
                      distanceOf(donation) != null
                        ? `${formatDistance(distanceOf(donation))} away`
                        : undefined
                    }
                    key={donation.id}
                    disabled={disabled}
                    statusLabel={
                      expired
                        ? "Expired"
                        : alreadyClaimed
                          ? donation.status === "Picked Up"
                            ? "Picked up"
                            : "Claimed"
                          : requestPending
                            ? "Request Pending"
                            : requestAccepted
                              ? "Request Accepted"
                              : undefined
                    }
                  />
                );
              })}

            </div>

            <p className="list-progress" aria-live="polite">
              Showing {pageItems.length} of {filteredDonations.length}
            </p>
            {hasMore && (
              <div className="load-more" ref={sentinelRef}>
                <button
                  type="button"
                  className="button button-secondary"
                  onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                >
                  Load more
                </button>
              </div>
            )}
            </>
          ) : (
            <div className="empty-state">
              <div>🔎</div>
              <h3>No available donations match your filters.</h3>
              <p>
                Try a different keyword or reset your filters. New listings may
                appear when providers publish donations.
              </p>
              <button
                className="button button-primary"
                type="button"
                onClick={resetFilters}
              >
                Reset filters
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
