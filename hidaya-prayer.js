/* Shared prayer-times controller for pages that contain the prayer widget. */
(function () {
  "use strict";
  const locationElement = document.getElementById("hidayaPrayerLocation");
  if (!locationElement) return;

  const API = "https://api.aladhan.com/v1";
  const METHOD = 5;
  const STORAGE_KEY = "hidayaPrayerLocation";
  const NAMES = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"];
  const times = {};
  let requestId = 0;

  const el = {
    location: locationElement,
    date: document.getElementById("hidayaPrayerDate"),
    next: document.getElementById("hidayaNextPrayer"),
    countdown: document.getElementById("hidayaCountdown"),
    status: document.getElementById("hidayaPrayerStatus"),
    useLocation: document.getElementById("hidayaUseLocation"),
    refresh: document.getElementById("hidayaRefreshPrayer"),
    changeCity: document.getElementById("hidayaChangeCity")
  };
  const pad = value => String(value).padStart(2, "0");

  function setStatus(message, error = false) {
    if (!el.status) return;
    el.status.textContent = message || "";
    el.status.classList.toggle("error", error);
  }
  function parseTime(value) {
    const match = String(value || "").match(/^(\d{1,2}):(\d{2})/);
    return match ? { hours: Number(match[1]), minutes: Number(match[2]) } : null;
  }
  function formatTime(value) {
    const parsed = parseTime(value);
    if (!parsed) return "--:--";
    return (parsed.hours % 12 || 12) + ":" + pad(parsed.minutes) +
      (parsed.hours >= 12 ? " PM" : " AM");
  }
  function updateDate() {
    if (el.date) el.date.textContent = new Date().toLocaleDateString(undefined, {
      weekday: "short", day: "numeric", month: "short", year: "numeric"
    });
  }
  function updateLocation(label) {
    el.location.textContent = label || "Your location";
    const bottom = document.getElementById("hidayaBottomLocation");
    if (bottom) bottom.textContent = el.location.textContent;
  }
  function renderTimes() {
    NAMES.forEach(name => {
      const value = formatTime(times[name]);
      const direct = document.getElementById("hidaya" + name);
      const timeline = document.querySelector('[data-timeline-time="' + name + '"]');
      if (direct) direct.textContent = value;
      if (timeline) timeline.textContent = value;
    });
    updateDate();
  }
  function updateNextPrayer() {
    const now = new Date();
    let next = null;
    NAMES.forEach(name => {
      const parsed = parseTime(times[name]);
      if (!parsed) return;
      const date = new Date(now);
      date.setHours(parsed.hours, parsed.minutes, 0, 0);
      if (date > now && (!next || date < next.date)) next = { name, date };
    });
    if (!next) {
      const fajr = parseTime(times.Fajr);
      if (fajr) {
        const tomorrow = new Date(now);
        tomorrow.setDate(tomorrow.getDate() + 1);
        tomorrow.setHours(fajr.hours, fajr.minutes, 0, 0);
        next = { name: "Fajr", date: tomorrow };
      }
    }
    document.querySelectorAll(".prayer-card").forEach(card => {
      card.classList.toggle("active", Boolean(next && card.dataset.prayer === next.name));
    });
    document.querySelectorAll("[data-timeline-prayer]").forEach(item => {
      item.classList.toggle("active", Boolean(next && item.dataset.timelinePrayer === next.name));
    });
    const nextTime = document.getElementById("hidayaNextPrayerTime");
    if (!next) {
      if (el.next) el.next.textContent = "Prayer times unavailable";
      if (el.countdown) el.countdown.textContent = "--:--:--";
      if (nextTime) nextTime.textContent = "--:--";
      return;
    }
    if (el.next) el.next.textContent = next.name;
    if (nextTime) nextTime.textContent = formatTime(times[next.name]);
    if (el.countdown) {
      const remaining = Math.max(0, Math.floor((next.date - now) / 1000));
      el.countdown.textContent = pad(Math.floor(remaining / 3600)) + ":" +
        pad(Math.floor((remaining % 3600) / 60)) + ":" + pad(remaining % 60);
    }
  }
  function saveLocation(value) {
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(value)); }
    catch (_) { /* Continue to serve prayer times for the current session. */ }
  }
  function readSavedLocation() {
    try {
      const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "null");
      if (!saved || typeof saved !== "object") return null;
      if (saved.type === "address" && typeof saved.city === "string" && saved.city.trim()) {
        return { type: "address", city: saved.city.trim() };
      }
      const lat = Number(saved.lat);
      const lon = Number(saved.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lon) ||
          Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
      return { type: "coordinates", lat, lon,
        label: typeof saved.label === "string" ? saved.label : "Your location" };
    } catch (_) { return null; }
  }
  async function requestTimings(endpoint, params, label, savedValue) {
    const current = ++requestId;
    setStatus("Updating prayer times…");
    try {
      const query = new URLSearchParams(params);
      const response = await fetch(API + "/" + endpoint + "?" + query.toString(), { cache: "no-store" });
      if (!response.ok) throw new Error("Prayer-times request failed");
      const result = await response.json();
      if (!result.data || !result.data.timings) throw new Error("Invalid prayer-times response");
      if (current !== requestId) return;
      Object.assign(times, result.data.timings);
      updateLocation(label || result.data.meta?.timezone || "Your location");
      renderTimes();
      updateNextPrayer();
      setStatus("");
      saveLocation(savedValue(el.location.textContent));
    } catch (_) {
      if (current === requestId) setStatus("Could not load prayer times. Please try again.", true);
    }
  }
  function loadCoordinates(lat, lon, label) {
    const latitude = Number(lat), longitude = Number(lon);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude) ||
        Math.abs(latitude) > 90 || Math.abs(longitude) > 180) {
      setStatus("Saved location is invalid. Showing Cairo.", true);
      return loadDefault();
    }
    return requestTimings("timings", {
      latitude: String(latitude), longitude: String(longitude),
      method: String(METHOD), school: "0"
    }, label, display => ({ type: "coordinates", lat: latitude, lon: longitude, label: display }));
  }
  function loadAddress(city) {
    const clean = String(city || "").trim();
    if (!clean) return Promise.resolve();
    return requestTimings("timingsByAddress", {
      address: clean, method: String(METHOD), school: "0"
    }, clean, display => ({ type: "address", city: clean, label: display }));
  }
  function loadDefault() { return loadCoordinates(30.0444, 31.2357, "Cairo, Egypt"); }
  function restoreLocation() {
    const saved = readSavedLocation();
    if (!saved) return loadDefault();
    return saved.type === "address"
      ? loadAddress(saved.city)
      : loadCoordinates(saved.lat, saved.lon, saved.label);
  }
  function useCurrentLocation() {
    if (!navigator.geolocation) {
      setStatus("Location is not supported by this browser.", true);
      return;
    }
    setStatus("Requesting your location…");
    navigator.geolocation.getCurrentPosition(
      position => loadCoordinates(position.coords.latitude, position.coords.longitude, "Your location"),
      () => setStatus("Location permission was not granted. Showing the last available times.", true),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 300000 }
    );
  }

  if (el.useLocation) el.useLocation.addEventListener("click", useCurrentLocation);
  if (el.refresh) el.refresh.addEventListener("click", restoreLocation);
  if (el.changeCity) el.changeCity.addEventListener("click", () => {
    const city = window.prompt("Enter city and country, for example: Cairo, Egypt");
    if (city) loadAddress(city);
  });
  updateDate();
  restoreLocation();
  window.setInterval(() => { updateDate(); updateNextPrayer(); }, 1000);
})();
