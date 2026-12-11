import {
  addDoc,
  auth,
  authPersistenceReady,
  collection,
  collectionGroup,
  createUserWithEmailAndPassword,
  db,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  GoogleAuthProvider,
  linkWithCredential,
  onAuthStateChanged,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  sendPasswordResetEmail,
  serverTimestamp,
  setDoc,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  where,
  writeBatch,
} from "./firebase.js?v=20261210-profile";
import {
  clearPlaylistNotificationsOnSignOut,
  offerInstalledPlaylistNotifications,
  refreshPlaylistNotifications,
  setPlaylistNotificationAccount,
} from "./notifications.js?v=20261210-sheet-dismiss";

import { closeSheet, isSheetOpen, openSheet } from "./sheets.js?v=20261210-sheet-dismiss";
import { createAvatar, safeAvatarURL } from "./avatars.js";
import { watchPlaylistLikes } from "./likes.js?v=20261210-reaction-taps";

const $ = (selector) => document.querySelector(selector);

// Sheets and route changes move focus for everyone. Show navigation cues
// when someone is using the keyboard, including on touch-capable devices.
document.addEventListener("keydown", event => {
  if (event.key === "Tab" || event.key.startsWith("Arrow")) {
    document.documentElement.classList.add("keyboard-navigation");
  }
}, true);
document.addEventListener("pointerdown", () => {
  document.documentElement.classList.remove("keyboard-navigation");
}, { capture: true, passive: true });

const audio = $("#preview-audio");
const searchInput = $("#song-search");
const searchStatus = $("#search-status");
const searchResults = $("#search-results");
const selectedTrack = $("#selected-track");
const shareForm = $("#share-form");
const composer = $(".composer");
const shareContent = $("#share-content");
const shareButton = $("#share-button");
const shareStatus = $("#share-status");
const noteInput = $("#song-note");
const feedStatus = $("#feed-status");
const feedList = $("#feed-list");
const reactionsDialog = $("#reactions-dialog");
const reactionList = $("#reaction-list");
const closeReactions = $("#close-reactions");
let selectedReactionBubble = null;
const toastRoot = $("#toast-root");
const themeToggle = $("#theme-toggle");
const themeColor = $("meta[name='theme-color']");
const pageBeforeFloor = $(".page-before-floor");
const masthead = $(".masthead");
const mastheadTitle = $("#masthead-title");
const mastheadTagline = $("#masthead-tagline");
const mastheadDancers = masthead.getElementsByClassName("playlist-masthead-dancer");
const homeDancerSources = Array.from(mastheadDancers, (image) => image.getAttribute("src"));
const authDialog = $("#auth-dialog");
const homeView = $("#home-view");
const playlistView = $("#playlist-view");
const authForm = $("#auth-form");
const authTitle = $("#auth-title");
const authSubtitle = $("#auth-subtitle");
const authNameRow = $("#auth-name-row");
const authNameInput = $("#auth-name");
const authEmailRow = $("#auth-email-row");
const authEmailInput = $("#auth-email");
const authPasswordRow = $("#auth-password-row");
const authPasswordInput = $("#auth-password");
const authForgotPassword = $("#auth-forgot-password");
const authSubmit = $("#auth-submit");
const authGoogleOption = $("#auth-google-option");
const authGoogle = $("#auth-google");
const authStatus = $("#auth-status");
const authSwitch = $("#auth-switch");
const authBack = $("#auth-back");
const accountTrigger = $("#account-trigger");
const accountDialog = $("#account-dialog");
const closeAccountDialog = $("#close-account-dialog");
const accountForm = $("#account-form");
const accountNameInput = $("#account-name");
const accountEditName = $("#account-edit-name");
const accountSaveButton = $("#account-save");
const accountStatus = $("#account-status");
const accountSignOut = $("#account-sign-out");
const signOutConfirmation = $("#sign-out-confirmation");
const closeSignOutConfirmation = $("#close-sign-out-confirmation");
const cancelSignOut = $("#cancel-sign-out");
const confirmSignOut = $("#confirm-sign-out");
const signOutStatus = $("#sign-out-status");
const accountPicturePreview = $("#account-picture-preview");
const accountPictureFile = $("#account-picture-file");
const accountChoosePicture = $("#account-choose-picture");
const yourPlaylistList = $("#your-playlist-list");
const communityPlaylistList = $("#community-playlist-list");
const communityFilters = $("#community-playlist-filters");
const communityClearButton = $("#community-filter-clear");
const communityContributedButton = $("#community-filter-contributed");
const yourPlaylistsSection = $("#your-playlists-section");
const homeStatus = $("#home-status");
const showCreatePlaylist = $("#show-create-playlist");
const showJoinPlaylist = $("#show-join-playlist");
const homePlaylistPanels = $("#home-playlist-panels");
let homePanelMotion = null;
const createPlaylistForm = $("#create-playlist-form");
const createPlaylistFields = $("#create-playlist-fields");
const closeCreatePlaylist = $("#close-create-playlist");
const createPlaylistName = $("#new-playlist-name");
const selectedPlaylistVisibility = () => document.querySelector("input[name='playlist-visibility']:checked")?.value || "private";
const createPlaylistButton = $("#create-playlist-button");
const createPlaylistStatus = $("#create-playlist-status");
const joinPlaylistForm = $("#join-playlist-form");
const joinPlaylistFields = $("#join-playlist-fields");
const closeJoinPlaylist = $("#close-join-playlist");
const joinCodeInput = $("#join-code");
const joinPlaylistButton = $("#join-playlist-button");
const joinPlaylistStatus = $("#join-playlist-status");
const playlistFixedActions = $("#playlist-fixed-actions");
const backToPlaylists = $("#back-to-playlists");
const playlistActions = $("#playlist-actions");
const leavePlaylist = $("#leave-playlist");
const invitePeople = $("#invite-people");
const inviteDialog = $("#invite-dialog");
const inviteCode = $("#invite-code");
const closeInviteDialog = $("#close-invite-dialog");
const shareInviteLink = $("#share-invite-link");
const shareInviteLinkLabel = $("#share-invite-link-label");
const inviteShareStatus = $("#invite-share-status");
const leavePlaylistDialog = $("#leave-playlist-dialog");
const closeLeavePlaylistDialog = $("#close-leave-playlist-dialog");
const cancelLeavePlaylist = $("#cancel-leave-playlist");
const confirmLeavePlaylist = $("#confirm-leave-playlist");
const deleteShareDialog = $("#delete-share-dialog");
const closeDeleteShareDialog = $("#close-delete-share-dialog");
const cancelDeleteShare = $("#cancel-delete-share");
const confirmDeleteShare = $("#confirm-delete-share");
const openPlaylistSettings = $("#open-playlist-settings");
const playlistSettingsDialog = $("#playlist-settings-dialog");
const closePlaylistSettings = $("#close-playlist-settings");
const renamePlaylistForm = $("#rename-playlist-form");
const renamePlaylistName = $("#rename-playlist-name");
const renamePlaylistButton = $("#rename-playlist-button");
const renamePlaylistStatus = $("#rename-playlist-status");
const appearanceEditor = $("#playlist-appearance");
const appearancePreview = $("#appearance-preview");
const appearanceTopHue = $("#appearance-top-hue");
const appearanceBottomHue = $("#appearance-bottom-hue");
const appearanceDancerSlot = $("#appearance-dancer-slot");
const outerDancerOptions = [...appearanceDancerSlot.querySelectorAll("option[data-wide]")];
const wideDancerLayout = matchMedia("(min-width: 841px)");
const appearanceDancerChoices = $("#appearance-dancer-choices");
let appearanceDraft = null;
let appearanceEdited = false;
const deletePlaylistButton = $("#delete-playlist");
const deletePlaylistDialog = $("#delete-playlist-dialog");
const closeDeletePlaylistDialog = $("#close-delete-playlist-dialog");
const cancelDeletePlaylist = $("#cancel-delete-playlist");
const confirmDeletePlaylist = $("#confirm-delete-playlist");
const joinToShare = $("#join-to-share");
const joinToShareMessage = $("#join-to-share-message");
const joinPublicPlaylistButton = $("#join-public-playlist");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const routeStatus = $("#route-status");
const navigationSurfaces = [pageBeforeFloor, playlistFixedActions, $(".top-controls"), $(".dance-footer")];
const SPINNER_MIN_MS = 400;
const COVER_FADE_MS = 160;
const REVEAL_FADE_MS = 300;
let navigationMotion = null;
let resolveInitialReveal;
const initialReveal = new Promise(resolve => { resolveInitialReveal = resolve; });
const descriptionMeta = $("meta[name='description']");
const ogTitleMeta = $("#og-title");
const ogDescriptionMeta = $("#og-description");
const ogUrlMeta = $("#og-url");
const twitterTitleMeta = $("#twitter-title");
const twitterDescriptionMeta = $("#twitter-description");
const DISCO_ENGINE_URL = "./disco-engine.js?v=20261210-playlist-gradients";
const MAX_TRACKS_PER_SHARE = 12;
const SITE_TITLE = "Resonance";
const SITE_DESCRIPTION = "Shared playlists for the people you love.";
const GITHUB_APP_URL = "https://stepzach.github.io/music/";
const PUBLIC_PLAYLIST_AVATAR_URL = "https://us-central1-resonance-1bf87.cloudfunctions.net/publicPlaylistAvatar";
const PUBLIC_AVATAR_REFRESH_MS = 60_000;
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });
let pendingGoogleLink = null;
let googleSignInAttempt = null;
let passwordResetAttempt = null;
let currentRouteURL = window.location.href;

if ("scrollRestoration" in window.history) {
  window.history.scrollRestoration = "manual";
}
const THEME_OVERRIDE_STORAGE_KEY = "resonance-theme-override";
const LEGACY_THEME_STORAGE_KEY = "resonance-theme";
const DAY_START_HOUR = 7;
const NIGHT_START_HOUR = 19;
const DEEZER_PREVIEW_REFRESH_MS = 2 * 60 * 1000;
const DEEZER_PREVIEW_SAFETY_MS = 2 * 60 * 1000;

const state = {
  selectedTracks: [],
  searchVersion: 0,
  currentPlaybackKey: null,
  currentPreviewUrl: "",
  discoPartyOn: false,
  shares: [],
  user: null,
  profile: null,
  memberships: [],
  communityPlaylists: [],
  showContributedOnly: false,
  activePlaylist: null,
  authMode: "signUp",
  pendingInitialProfile: null,
  pendingShareDeletion: null,
  selectedShareAction: null,
  membershipUnsubscribe: null,
  communityUnsubscribe: null,
  feedUnsubscribe: null,
  feedGeneration: 0,
  playlistUnsubscribe: null,
  routeRequest: 0,
  initialRouteLoading: document.documentElement.classList.contains("is-route-loading"),
  initialRouteRevealed: false,
};
const deezerPreviewCache = new Map();
const deezerPreviewRequests = new Map();
const appleUrlCache = new Map();
const appleUrlRequests = new Map();
let accountPhotoURL = "";
let stopAccountPhoto = null;
let feedPreviewRefreshTimer = 0;
let themeBoundaryTimer = 0;
const playlistMetadataUnsubscribers = new Map();
const playlistSummaryRequests = new Map();
const playlistSummaries = new Map();
const playlistOwnerNameRequests = new Map();
const playlistAvatars = new Map();
let playlistLikes = null;

function getBubbleLikes(shareId, bubbleKey) {
  return playlistLikes?.get(shareId, bubbleKey) || [];
}

function addBubbleLikeForViewer(shareId, bubbleKey) {
  return updateBubbleLike(shareId, bubbleKey, "add");
}

function removeBubbleLike(shareId, bubbleKey) {
  return updateBubbleLike(shareId, bubbleKey, "remove");
}

async function updateBubbleLike(shareId, bubbleKey, action) {
  if (!state.profile) {
    openAuthPrompt();
    return;
  }
  const store = playlistLikes;
  if (!store || !state.activePlaylist || (!isPublicPlaylist(state.activePlaylist) && !isActivePlaylistMember())) return;
  const uid = state.user.uid;
  try {
    await store[action](shareId, bubbleKey, { uid, displayName: state.profile?.displayName || "", photoURL: accountPhotoURL });
  } catch (error) {
    if (store !== playlistLikes || state.user?.uid !== uid) return;
    console.error("Could not save the message like.", error);
    toast("Couldn’t save your like. Try again.", "error");
  }
}

function automaticTheme(now = new Date()) {
  const hour = now.getHours();
  return hour >= DAY_START_HOUR && hour < NIGHT_START_HOUR ? "light" : "dark";
}

function nextThemeBoundary(now = new Date()) {
  const boundary = new Date(now);
  const hour = now.getHours();
  const nextHour = hour < DAY_START_HOUR || hour >= NIGHT_START_HOUR ? DAY_START_HOUR : NIGHT_START_HOUR;
  boundary.setHours(nextHour, 0, 0, 0);
  if (boundary <= now) boundary.setDate(boundary.getDate() + 1);
  return boundary;
}

function storedThemeOverride() {
  try {
    const value = JSON.parse(localStorage.getItem(THEME_OVERRIDE_STORAGE_KEY) || "null");
    if (value?.theme && (value.theme === "dark" || value.theme === "light") && Number(value.expiresAt) > Date.now()) {
      return value.theme;
    }
    localStorage.removeItem(THEME_OVERRIDE_STORAGE_KEY);
    // A previous release saved a permanent preference. Let the local clock take
    // over after this update rather than preserving that old override forever.
    localStorage.removeItem(LEGACY_THEME_STORAGE_KEY);
  } catch {
    // Storage is optional; the automatic theme still works without it.
  }
  return "";
}

function applyTheme(theme) {
  const nextTheme = theme === "dark" ? "dark" : "light";
  const isDark = nextTheme === "dark";
  document.documentElement.dataset.theme = nextTheme;
  document.documentElement.style.colorScheme = nextTheme;
  if (themeToggle) {
    themeToggle.setAttribute("aria-pressed", String(isDark));
    themeToggle.dataset.theme = nextTheme;
    themeToggle.dataset.automaticTheme = automaticTheme();
    themeToggle.setAttribute("aria-label", isDark ? "Switch to light mode" : "Switch to dark mode");
    themeToggle.title = isDark ? "Switch to light mode" : "Switch to dark mode";
  }
  if (themeColor) themeColor.setAttribute("content", isDark ? "#141416" : "#ffffff");
}

function setManualTheme(theme) {
  try {
    localStorage.setItem(THEME_OVERRIDE_STORAGE_KEY, JSON.stringify({
      theme,
      expiresAt: nextThemeBoundary().getTime(),
    }));
  } catch { /* The current session still updates. */ }
  applyTheme(theme);
}

function syncThemeWithLocalTime() {
  window.clearTimeout(themeBoundaryTimer);
  applyTheme(storedThemeOverride() || automaticTheme());
  const delay = Math.max(1000, nextThemeBoundary().getTime() - Date.now() + 1000);
  themeBoundaryTimer = window.setTimeout(syncThemeWithLocalTime, delay);
}

syncThemeWithLocalTime();
themeToggle?.addEventListener("click", () => {
  setManualTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
});

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) syncThemeWithLocalTime();
});

const placeholderArtwork = `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(`
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80">
    <rect width="80" height="80" fill="#dcd8ec"/>
    <circle cx="40" cy="40" r="23" fill="#8574c9"/>
    <circle cx="40" cy="40" r="7" fill="#fffefa"/>
  </svg>
`)}`;

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function providerIcon(provider) {
  const isSpotify = provider === "Spotify";
  const icon = createElement("span", `provider-icon ${isSpotify ? "spotify-icon" : "apple-music-icon"}`);
  const mark = document.createElement("img");
  mark.src = isSpotify ? "./assets/spotify.png" : "./assets/apple-music.png";
  mark.alt = "";
  mark.decoding = "async";
  icon.append(mark);
  return icon;
}

function playbackIcon(isPlaying = false) {
  const icon = createElement("i", `play-icon fa-solid ${isPlaying ? "fa-pause" : "fa-play"}`);
  icon.setAttribute("aria-hidden", "true");
  return icon;
}

function cleanText(value, maxLength = 0) {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  return maxLength ? text.slice(0, maxLength) : text;
}

function nameWithYou(displayName, userId, fallback = "someone") {
  const name = cleanText(displayName, 40);
  const id = cleanText(userId, 128);
  if (id && id === state.user?.uid) {
    return name && name.toLocaleLowerCase() !== "you" ? `${name} (you)` : "you";
  }
  return name || fallback;
}

function safeUrl(value) {
  try {
    const url = new URL(String(value || ""));
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : "";
  } catch {
    return "";
  }
}

function image(url, alt, className = "cover") {
  const element = document.createElement("img");
  element.className = className;
  element.alt = alt;
  element.loading = "lazy";
  element.src = safeUrl(url) || placeholderArtwork;
  element.addEventListener("error", () => { element.src = placeholderArtwork; }, { once: true });
  return element;
}

function toast(message, type = "success") {
  // Routine actions are already reflected in the interface. Keep this space
  // quiet, while still surfacing errors that need a person's attention.
  if (type !== "error") return;
  const notice = createElement("div", `toast${type === "error" ? " error" : ""}`, message);
  toastRoot.append(notice);
  window.setTimeout(() => notice.remove(), 3600);
}

// The disco ball and its lighting load independently of playlist navigation.
import(DISCO_ENGINE_URL).catch((error) => {
  console.warn("The disco animation could not load.", error);
});

function cueDisco() {
  if (state.initialRouteLoading && !state.initialRouteRevealed) return;
  window.__discoCue = true;
  window.dispatchEvent(new Event("disco:cue"));
}

function sendDiscoPartyState() {
  window.dispatchEvent(new CustomEvent("disco:party", {
    detail: { on: state.discoPartyOn, getBeat: () => audio.currentTime * 2 },
  }));
}

window.addEventListener("disco:ready", () => {
  cueDisco();
  if (state.discoPartyOn) sendDiscoPartyState();
}, { once: true });
if (!state.initialRouteLoading) window.setTimeout(cueDisco, 2800);

function setDiscoParty(on) {
  if (state.discoPartyOn === on) return;
  state.discoPartyOn = on;
  sendDiscoPartyState();
}

function debounce(callback, delay = 320) {
  let timer;
  return (...args) => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => callback(...args), delay);
  };
}

function songKey(item) {
  return String(item.trackId || item.collectionId || `${item.artistName}-${item.trackName}`)
    .replace(/[^a-zA-Z0-9_-]/g, "")
    .slice(0, 60);
}

function normalizeTrack(item) {
  return {
    id: songKey(item),
    title: cleanText(item.trackName || "Unknown song", 120),
    artist: cleanText(item.artistName || "Unknown artist", 120),
    album: cleanText(item.collectionName || "Single", 140),
    artwork: safeUrl(String(item.artworkUrl100 || "").replace("100x100bb", "600x600bb")),
    previewUrl: safeUrl(item.previewUrl),
    appleUrl: safeUrl(item.trackViewUrl || item.collectionViewUrl),
    durationMs: Math.max(0, Math.min(Number(item.trackTimeMillis) || 0, 900000)),
    explicit: item.trackExplicitness === "explicit",
  };
}

function localCountry() {
  const candidate = (navigator.language || "en-US").split("-")[1];
  return /^[a-z]{2}$/i.test(candidate || "") ? candidate.toUpperCase() : "US";
}

function catalogUrl(queryText, callbackName = "") {
  const params = new URLSearchParams({
    term: queryText,
    entity: "song",
    media: "music",
    country: localCountry(),
    limit: "18",
  });
  if (callbackName) params.set("callback", callbackName);
  return `https://itunes.apple.com/search?${params.toString()}`;
}

function playableTracks(payload) {
  return (payload?.results || [])
    .map(normalizeTrack)
    .filter((track) => track.title && track.artist && track.previewUrl)
    .slice(0, 8);
}

function normalizeDeezerTrack(item) {
  return {
    id: `deezer-${String(item?.id || songKey({ artistName: item?.artist?.name, trackName: item?.title }))}`,
    title: cleanText(item?.title || item?.title_short || "Unknown song", 120),
    artist: cleanText(item?.artist?.name || "Unknown artist", 120),
    album: cleanText(item?.album?.title || "Single", 140),
    artwork: safeUrl(item?.album?.cover_xl || item?.album?.cover_big || item?.album?.cover_medium || ""),
    previewUrl: safeUrl(item?.preview),
    appleUrl: "",
    durationMs: Math.max(0, Math.min((Number(item?.duration) || 0) * 1000, 900000)),
    explicit: Boolean(item?.explicit_lyrics),
  };
}

function isAppleMobile() {
  const userAgent = navigator.userAgent || "";
  return /iPad|iPhone|iPod/.test(userAgent)
    || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

async function fetchAppleCatalog(queryText) {
  const controller = typeof AbortController === "function" ? new AbortController() : null;
  const timeout = controller ? window.setTimeout(() => controller.abort(), 8500) : null;

  try {
    const response = await fetch(catalogUrl(queryText), { signal: controller?.signal });
    if (!response.ok) throw new Error(`Music search returned ${response.status}.`);
    return playableTracks(await response.json());
  } finally {
    if (timeout) window.clearTimeout(timeout);
  }
}

function fetchJsonp(callbackPrefix, urlForCallback) {
  return new Promise((resolve, reject) => {
    const callbackName = `${callbackPrefix}${Date.now()}${Math.random().toString(36).slice(2)}`;
    const script = document.createElement("script");
    let settled = false;
    let timeout;
    const finish = (error, payload) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeout);
      delete window[callbackName];
      script.remove();
      if (error) reject(error);
      else resolve(payload || []);
    };
    timeout = window.setTimeout(() => finish(new Error("Search timed out. Try again.")), 9000);

    window[callbackName] = (payload) => finish(null, payload);
    script.onerror = () => finish(new Error("Couldn’t reach the music catalogue."));
    script.src = urlForCallback(callbackName);
    document.head.append(script);
  });
}

function fetchAppleCatalogJsonp(queryText) {
  return fetchJsonp("resonanceAppleSearch", (callbackName) => catalogUrl(queryText, callbackName))
    .then(playableTracks);
}

function deezerCatalogUrl(queryText, callbackName) {
  const params = new URLSearchParams({ q: queryText, limit: "18", output: "jsonp", callback: callbackName });
  return `https://api.deezer.com/search?${params.toString()}`;
}

function deezerTrackId(track) {
  const match = /^deezer-(\d+)$/.exec(String(track?.id || ""));
  return match ? match[1] : "";
}

function previewExpiryMs(url) {
  try {
    const token = new URL(url).searchParams.get("hdnea") || "";
    const match = /(?:^|~)exp=(\d+)/.exec(token);
    return match ? Number(match[1]) * 1000 : 0;
  } catch {
    return 0;
  }
}

function cachedDeezerPreview(track) {
  const trackId = deezerTrackId(track);
  const cached = trackId && deezerPreviewCache.get(trackId);
  if (!cached) return "";
  if (cached.expiresAt && cached.expiresAt - Date.now() <= DEEZER_PREVIEW_SAFETY_MS) {
    deezerPreviewCache.delete(trackId);
    return "";
  }
  return cached.url;
}

function refreshDeezerPreview(track, { force = false } = {}) {
  const trackId = deezerTrackId(track);
  if (!trackId) return Promise.resolve("");

  if (!force) {
    const cached = cachedDeezerPreview(track);
    if (cached) return Promise.resolve(cached);
  }
  if (deezerPreviewRequests.has(trackId)) return deezerPreviewRequests.get(trackId);

  const request = fetchJsonp("resonanceDeezerTrack", (callbackName) => {
    const params = new URLSearchParams({ output: "jsonp", callback: callbackName });
    return `https://api.deezer.com/track/${encodeURIComponent(trackId)}?${params.toString()}`;
  }).then((payload) => {
    const url = safeUrl(payload?.preview);
    if (url) deezerPreviewCache.set(trackId, { url, expiresAt: previewExpiryMs(url) });
    return url;
  }).catch(() => "").finally(() => {
    deezerPreviewRequests.delete(trackId);
  });

  deezerPreviewRequests.set(trackId, request);
  return request;
}

function fetchDeezerCatalogJsonp(queryText) {
  return fetchJsonp("resonanceDeezerSearch", (callbackName) => deezerCatalogUrl(queryText, callbackName))
    .then((payload) => (payload?.data || [])
      .map(normalizeDeezerTrack)
      .filter((track) => track.title && track.artist && track.previewUrl)
      .slice(0, 8));
}

async function searchCatalog(term) {
  const queryText = cleanText(term, 120);
  if (queryText.length < 2) return [];

  const requestId = ++state.searchVersion;
  const sources = isAppleMobile()
    ? [fetchDeezerCatalogJsonp, fetchAppleCatalog, fetchAppleCatalogJsonp]
    : [fetchAppleCatalog, fetchAppleCatalogJsonp, fetchDeezerCatalogJsonp];
  let lastError;

  for (const source of sources) {
    if (requestId !== state.searchVersion) return [];
    try {
      const tracks = await source(queryText);
      if (requestId !== state.searchVersion) return [];
      if (tracks.length) return tracks;
    } catch (error) {
      lastError = error;
    }
  }

  if (lastError) throw new Error("Couldn’t reach the music catalogue.");
  return [];
}

function renderSearchResults(tracks) {
  searchResults.replaceChildren();
  tracks.forEach((track) => {
    const option = createElement("button", "search-result");
    option.type = "button";
    option.setAttribute("role", "option");
    option.append(
      image(track.artwork, "", "cover"),
      (() => {
        const copy = createElement("span", "result-copy");
        copy.append(createElement("strong", "", track.title), createElement("span", "", `${track.artist} · ${track.album}`));
        return copy;
      })(),
      createElement("span", "pick-mark", "+")
    );
    option.addEventListener("click", () => selectTrack(track));
    searchResults.append(option);
  });
}

function draftPlaybackKey(track) {
  return `draft:${track.id}`;
}

function playbackButton(track, playbackKey, action, className) {
  const button = createElement("button", className);
  button.type = "button";
  button.dataset.playbackKey = playbackKey;
  button.dataset.songTitle = track.title;
  button.dataset.playLabel = `${action} ${track.title}`;
  button.setAttribute("aria-label", button.dataset.playLabel);
  button.setAttribute("aria-pressed", "false");
  button.addEventListener("click", () => toggleTrackPreview(track, playbackKey));
  return button;
}

function renderSelectedTracks() {
  selectedTrack.replaceChildren();
  if (!state.selectedTracks.length) {
    selectedTrack.hidden = true;
    shareForm.hidden = true;
    shareButton.disabled = true;
    shareStatus.textContent = "";
    return;
  }

  state.selectedTracks.forEach((track) => {
    const copy = createElement("div", "result-copy");
    copy.append(createElement("strong", "", track.title), createElement("span", "", `${track.artist} · ${track.album}`));

    const preview = playbackButton(track, draftPlaybackKey(track), "Preview", "artwork-preview");
    const overlay = createElement("span", "artwork-play-icon");
    overlay.append(playbackIcon());
    preview.append(image(track.artwork, ""), overlay);

    const remove = createElement("button", "remove-song", "×");
    remove.type = "button";
    remove.setAttribute("aria-label", `Remove ${track.title}`);
    remove.addEventListener("click", () => removeSelectedTrack(track.id));

    const summary = createElement("div", "selected-song-summary");
    summary.append(preview, copy, remove);
    selectedTrack.append(summary);
  });

  selectedTrack.hidden = false;
  shareForm.hidden = false;
  shareButton.disabled = false;
  shareStatus.textContent = "";
  updatePlaybackUI();
}

function clearSearchQuery() {
  state.searchVersion += 1;
  searchInput.value = "";
  searchStatus.textContent = "";
  searchResults.replaceChildren();
}

function selectTrack(track) {
  if (state.selectedTracks.some((selected) => selected.id === track.id)) {
    searchInput.blur();
    toast("Already added.", "error");
    return;
  }
  if (state.selectedTracks.length >= MAX_TRACKS_PER_SHARE) {
    toast("That’s enough for one share.", "error");
    return;
  }

  state.selectedTracks.push(track);
  searchInput.blur();
  clearSearchQuery();
  renderSelectedTracks();
}

function removeSelectedTrack(trackId) {
  if (state.currentPlaybackKey === `draft:${trackId}`) stopPlayback();
  state.selectedTracks = state.selectedTracks.filter((track) => track.id !== trackId);
  renderSelectedTracks();
}

async function runSearch() {
  const term = searchInput.value;
  if (cleanText(term).length < 2) {
    state.searchVersion += 1;
    searchStatus.textContent = term ? "Keep typing…" : "";
    searchResults.replaceChildren();
    return;
  }
  searchStatus.textContent = "Looking…";
  searchResults.replaceChildren();
  try {
    const tracks = await searchCatalog(term);
    if (searchInput.value !== term) return;
    if (!tracks.length) {
      searchStatus.textContent = "No playable previews found. Try another search.";
      return;
    }
    searchStatus.textContent = `${tracks.length} ${tracks.length === 1 ? "match" : "matches"}`;
    renderSearchResults(tracks);
  } catch (error) {
    if (searchInput.value !== term) return;
    searchStatus.textContent = error.message || "Search failed.";
  }
}

const debouncedSearch = debounce(runSearch, 320);
searchInput.addEventListener("input", debouncedSearch);
searchInput.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    searchResults.replaceChildren();
    searchStatus.textContent = "";
  }
});

shareForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!state.profile) return openAuthPrompt();
  if (!state.activePlaylist) {
    shareStatus.textContent = "Choose a playlist first.";
    return;
  }
  const playlist = state.activePlaylist;
  const needsMembership = !isActivePlaylistMember();
  if (needsMembership && !isPublicPlaylist(playlist)) {
    shareStatus.textContent = "Join this playlist to share a song.";
    return;
  }
  if (!state.selectedTracks.length) {
    shareStatus.textContent = "Choose a song first.";
    searchInput.focus();
    return;
  }

  if (shareButton.disabled) return;
  const playlistId = playlist.id;
  const senderUid = state.user.uid;
  const senderName = cleanText(state.profile.displayName, 40) || "someone";
  const tracks = [...state.selectedTracks];
  const note = cleanText(noteInput.value, 280);
  shareButton.disabled = true;
  shareStatus.textContent = "Uploading…";
  try {
    await Promise.all(tracks.map(async (track) => {
      const [previewUrl, appleUrl] = await Promise.all([
        refreshDeezerPreview(track),
        resolveAppleMusicUrl(track),
      ]);
      if (previewUrl) track.previewUrl = previewUrl;
      if (appleUrl) track.appleUrl = appleUrl;
    }));
    if (state.user?.uid !== senderUid) return;
    const { shareRef, membership } = await postPlaylistShare(playlistId, {
      tracks,
      senderName,
      note,
      senderUid,
      createdAt: serverTimestamp(),
    }, needsMembership);
    if (state.user?.uid !== senderUid) return;
    if (membership) {
      upsertMembership({ ...playlist, ...membership });
      if (state.activePlaylist?.id === playlistId) {
        renderPlaylistDetails();
        renderFeed();
      }
    }
    if (state.activePlaylist?.id !== playlistId || !state.shares.some((item) => item.id === shareRef.id)) {
      loadPlaylistSummary(playlistId, true);
    }
    if (state.activePlaylist?.id !== playlistId) return;
    if (state.currentPlaybackKey?.startsWith("draft:")) stopPlayback();
    noteInput.value = "";
    state.selectedTracks = [];
    clearSearchQuery();
    renderSelectedTracks();
  } catch (error) {
    if (state.user?.uid !== senderUid || state.activePlaylist?.id !== playlistId) return;
    shareButton.disabled = false;
    shareStatus.textContent = "Couldn’t upload that. Try again.";
    toast("Couldn’t upload that. Try again.", "error");
    console.error(error);
  }
});

async function postPlaylistShare(playlistId, share, needsMembership) {
  const shares = collection(db, "sharedPlaylists", playlistId, "shares");
  if (!needsMembership) return { shareRef: await addDoc(shares, share) };

  // Allocate the share ID once, including when Firestore retries after another tab joins.
  const shareRef = doc(shares);
  const playlistRef = doc(db, "sharedPlaylists", playlistId);
  const memberRef = doc(playlistRef, "members", share.senderUid);
  const membership = await runTransaction(db, async transaction => {
    const existing = await transaction.get(memberRef);
    let member = existing.data();
    if (!existing.exists()) {
      const playlist = await transaction.get(playlistRef);
      if (!playlist.exists() || playlist.data().visibility !== "public") throw new Error("This playlist is no longer public.");
      const { name, joinCode } = playlist.data();
      member = newPlaylistMember(share.senderUid, share.senderName, name, joinCode);
      transaction.set(memberRef, member);
    }
    transaction.set(shareRef, share);
    return member;
  });
  return { shareRef, membership };
}

function trackFromRaw(raw) {
  const value = raw && typeof raw === "object" ? raw : {};
  const track = {
    id: cleanText(value.id, 60),
    title: cleanText(value.title, 120) || "Unknown song",
    artist: cleanText(value.artist, 120) || "Unknown artist",
    album: cleanText(value.album, 140),
    artwork: safeUrl(value.artwork),
    previewUrl: safeUrl(value.previewUrl),
    appleUrl: safeUrl(value.appleUrl),
    spotifyUrl: safeUrl(value.spotifyUrl),
  };
  return {
    ...track,
    previewUrl: cachedDeezerPreview(track) || track.previewUrl,
    appleUrl: cachedAppleMusicUrl(track) || track.appleUrl,
  };
}

function tracksFromShare(share) {
  const rawTracks = Array.isArray(share.tracks) && share.tracks.length
    ? share.tracks
    : share.track ? [share.track] : [];
  return rawTracks
    .filter((track) => track && typeof track === "object")
    .map(trackFromRaw);
}

function createPlaylistCardArtwork(tracks) {
  const grid = createElement("span", "playlist-card-artwork");
  grid.setAttribute("aria-hidden", "true");

  for (let index = 0; index < 4; index += 1) {
    const artwork = safeUrl(tracks[index]?.artwork);
    const tile = createElement("span", "playlist-card-artwork-tile");
    if (artwork) {
      tile.append(image(artwork, "", "playlist-card-artwork-tile-image"));
    } else {
      tile.classList.add("is-empty");
    }
    grid.append(tile);
  }

  return grid;
}

function appleMusicUrl(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || !["music.apple.com", "geo.music.apple.com"].includes(url.hostname)) return "";
    return url.href;
  } catch {
    return "";
  }
}

function spotifyUrl(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.hostname !== "open.spotify.com") return "";
    return url.href;
  } catch {
    return "";
  }
}

function spotifySearchUrl(track) {
  // Artist-and-title filters reduce common-title false matches.
  const query = cleanText(`track:${track.title} artist:${track.artist}`, 240);
  return `https://open.spotify.com/search/${encodeURIComponent(query)}`;
}

function appleTrackKey(track) {
  return `${track.id}:${cleanText(track.title, 120).toLowerCase()}:${cleanText(track.artist, 120).toLowerCase()}`;
}

function cachedAppleMusicUrl(track) {
  const direct = appleMusicUrl(track.appleUrl);
  return direct || appleUrlCache.get(appleTrackKey(track)) || "";
}

function appleResultScore(candidate, track) {
  const title = cleanText(track.title, 120).toLowerCase();
  const artist = cleanText(track.artist, 120).toLowerCase();
  const candidateTitle = cleanText(candidate.title, 120).toLowerCase();
  const candidateArtist = cleanText(candidate.artist, 120).toLowerCase();
  return (candidateTitle === title ? 4 : candidateTitle.includes(title) || title.includes(candidateTitle) ? 2 : 0)
    + (candidateArtist === artist ? 3 : candidateArtist.includes(artist) || artist.includes(candidateArtist) ? 1 : 0);
}

function resolveAppleMusicUrl(track) {
  const known = cachedAppleMusicUrl(track);
  if (known) return Promise.resolve(known);

  const key = appleTrackKey(track);
  if (appleUrlRequests.has(key)) return appleUrlRequests.get(key);

  const request = (async () => {
    const searchText = cleanText(`${track.title} ${track.artist}`, 240);
    const sources = [fetchAppleCatalog, fetchAppleCatalogJsonp];
    for (const source of sources) {
      try {
        const results = await source(searchText);
        const match = [...results].sort((a, b) => appleResultScore(b, track) - appleResultScore(a, track))[0];
        const url = appleMusicUrl(match?.appleUrl);
        if (url) {
          appleUrlCache.set(key, url);
          return url;
        }
      } catch {
        // The JSONP source below covers browsers that block a direct catalogue request.
      }
    }
    return "";
  })().finally(() => appleUrlRequests.delete(key));

  appleUrlRequests.set(key, request);
  return request;
}

function providerUrl(track, provider) {
  const text = encodeURIComponent(`${track.title} ${track.artist}`);
  if (provider === "Apple Music") {
    return appleMusicUrl(track.appleUrl)
      || `https://music.apple.com/${localCountry().toLowerCase()}/search?term=${text}`;
  }
  return spotifyUrl(track.spotifyUrl) || spotifySearchUrl(track);
}

function canDeleteShare(share) {
  return isActivePlaylistMember() && share.senderUid === state.user.uid;
}

async function deleteShare(share, button) {
  if (!state.user || !state.activePlaylist) return;
  if (!canDeleteShare(share)) return;

  const playlistId = state.activePlaylist.id;
  const userId = state.user.uid;
  button.disabled = true;
  try {
    await deleteDoc(doc(db, "sharedPlaylists", playlistId, "shares", share.id));
    if (state.user?.uid !== userId) return;
    if (state.activePlaylist?.id !== playlistId || state.shares.some((item) => item.id === share.id)) {
      loadPlaylistSummary(playlistId, true);
    }
  } catch (error) {
    button.disabled = false;
    toast("Couldn’t delete that. Try again.", "error");
    console.error(error);
  }
}

function timestampValue(value) {
  let date = null;
  if (value instanceof Date) date = value;
  else if (typeof value?.toDate === "function") date = value.toDate();
  else if (value?.seconds != null) date = new Date(value.seconds * 1000);
  return date instanceof Date && Number.isFinite(date.getTime()) ? date : null;
}

function relativeTime(date) {
  if (!date) return "just now";
  const seconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (seconds < 60) return "just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`;
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function updatePlaybackUI() {
  const playing = Boolean(state.currentPlaybackKey && !audio.paused);
  document.documentElement.classList.toggle("is-playing", playing);
  setDiscoParty(playing);

  document.querySelectorAll("button[data-playback-key]").forEach((button) => {
    const current = playing && button.dataset.playbackKey === state.currentPlaybackKey;
    button.classList.toggle("is-current", current);
    const icon = button.querySelector(".artwork-play-icon .play-icon");
    if (icon) icon.className = `play-icon fa-solid ${current ? "fa-pause" : "fa-play"}`;
    button.setAttribute("aria-label", current ? `Pause ${button.dataset.songTitle}` : button.dataset.playLabel);
    button.setAttribute("aria-pressed", String(current));
  });
}

function stopPlayback() {
  audio.pause();
  state.currentPlaybackKey = null;
  state.currentPreviewUrl = "";
  updatePlaybackUI();
}

function updateMediaSession(track) {
  if (!navigator.mediaSession || typeof MediaMetadata === "undefined") return;
  navigator.mediaSession.metadata = new MediaMetadata({
    title: track.title,
    artist: track.artist,
    album: track.album,
    artwork: track.artwork ? [{ src: track.artwork, sizes: "600x600", type: "image/jpeg" }] : [],
  });
}

async function toggleTrackPreview(track, playbackKey) {
  const freshPreview = cachedDeezerPreview(track);
  if (freshPreview) track.previewUrl = freshPreview;
  if (!track.previewUrl) {
    toast("This song doesn’t have a preview.", "error");
    return;
  }
  if (state.currentPlaybackKey === playbackKey && !audio.paused) {
    audio.pause();
    // Some browsers report the pause state before dispatching the media event.
    // Update immediately so the button and lights never look stuck playing.
    updatePlaybackUI();
    return;
  }
  state.currentPlaybackKey = playbackKey;
  state.currentPreviewUrl = track.previewUrl;
  if (audio.src !== track.previewUrl) audio.src = track.previewUrl;
  try {
    await audio.play();
    updateMediaSession(track);
    // Keep the visual state in lockstep even before a browser dispatches play.
    updatePlaybackUI();
  } catch (error) {
    state.currentPlaybackKey = null;
    state.currentPreviewUrl = "";
    updatePlaybackUI();
    if (deezerTrackId(track)) {
      void refreshDeezerPreview(track, { force: true }).then((previewUrl) => {
        if (previewUrl) {
          track.previewUrl = previewUrl;
        } else {
          toast("Preview couldn’t play in this browser.", "error");
        }
      });
    } else {
      toast("Preview couldn’t play in this browser.", "error");
    }
  }
}

audio.addEventListener("play", updatePlaybackUI);
audio.addEventListener("pause", updatePlaybackUI);
audio.addEventListener("ended", () => {
  state.currentPlaybackKey = null;
  state.currentPreviewUrl = "";
  updatePlaybackUI();
});
audio.addEventListener("error", () => {
  state.currentPlaybackKey = null;
  state.currentPreviewUrl = "";
  updatePlaybackUI();
});

function createPlaylistAvatar(uid, name) {
  const photo = uid && uid === state.user?.uid ? accountPhotoURL : playlistAvatars.get(uid)?.photoURL;
  const avatar = createAvatar(name, photo);
  if (uid) {
    avatar.dataset.avatarUid = uid;
    avatar.dataset.avatarName = name || "";
  }
  return avatar;
}

function refreshPlaylistAvatar(uid) {
  const selector = `[data-avatar-uid="${CSS.escape(uid)}"]`;
  for (const avatar of feedList.querySelectorAll(selector)) {
    avatar.replaceWith(createPlaylistAvatar(uid, avatar.dataset.avatarName));
  }
}

function loadPublicPlaylistAvatar(playlistId, shareId, updatePhoto) {
  const url = new URL(PUBLIC_PLAYLIST_AVATAR_URL);
  url.searchParams.set("playlistId", playlistId);
  if (shareId) url.searchParams.set("shareId", shareId);
  const controller = new AbortController();
  fetch(url, { signal: controller.signal, credentials: "omit" })
    .then(async (response) => {
      if (response.status === 404) return updatePhoto(null);
      if (!response.ok) throw new Error(`Avatar lookup failed (${response.status}).`);
      const result = await response.json();
      updatePhoto(result.photoURL);
    })
    .catch((error) => {
      if (!controller.signal.aborted) console.warn("Could not load a public playlist avatar.", error);
    });
  return () => controller.abort();
}

function syncPlaylistAvatars(refreshGuests = false) {
  const playlist = state.activePlaylist;
  if (!playlist || (!state.user && playlist.visibility !== "public")) return;
  // One existing share identifies each sender whose avatar is shown in the feed.
  const contributors = new Map(state.shares.map(share => [share.senderUid, share.id]));
  for (const [uid, entry] of playlistAvatars) {
    if (!contributors.has(uid)) {
      entry.unsubscribe();
      playlistAvatars.delete(uid);
    }
  }
  for (const [uid, shareId] of contributors) {
    if (typeof uid !== "string" || !uid.length || uid.length > 128 || uid.includes("/") || uid === state.user?.uid) continue;
    const previous = playlistAvatars.get(uid);
    if (previous) {
      const stale = refreshGuests && Date.now() - previous.requestedAt >= PUBLIC_AVATAR_REFRESH_MS;
      if (state.user || (previous.shareId === shareId && !stale)) continue;
      previous.unsubscribe();
    }
    const entry = { photoURL: previous?.photoURL || "", shareId, requestedAt: Date.now(), unsubscribe: null };
    playlistAvatars.set(uid, entry);
    const updatePhoto = (value) => {
      if (playlistAvatars.get(uid) !== entry) return;
      const photo = safeAvatarURL(value);
      if (entry.photoURL === photo) return;
      entry.photoURL = photo;
      refreshPlaylistAvatar(uid);
    };
    entry.unsubscribe = state.user
      ? onSnapshot(doc(db, "avatars", uid), snapshot => updatePhoto(snapshot.data()?.photoURL),
        error => console.error("Could not load a playlist avatar.", error))
      : loadPublicPlaylistAvatar(playlist.id, shareId, updatePhoto);
  }
}

document.addEventListener("visibilitychange", () => {
  if (!document.hidden && !state.user) syncPlaylistAvatars(true);
});

function setShareActionsExpanded(article, expanded, bubbleIndex = 0) {
  article.classList.toggle("is-selected", expanded);
  article.querySelector(".share-actions-toggle").setAttribute("aria-expanded", String(expanded));
  const remove = article.querySelector(".delete-share");
  if (expanded) {
    const bubbles = article.querySelectorAll(".message-bubble");
    (bubbles[bubbleIndex] || bubbles[0]).prepend(remove);
  }
  remove.hidden = !expanded;
}

function paintBubbleLike(bubble, shareId) {
  const button = bubble.querySelector(".message-like");
  const addButton = bubble.querySelector(".message-add-like");
  const likes = getBubbleLikes(shareId, bubble.dataset.bubbleKey);
  const count = likes.length;
  bubble.classList.toggle("has-likes", count > 0);
  const likedByViewer = likes.some(like => like.uid === state.user?.uid);
  button.setAttribute("aria-label", count
    ? `View ${count} ${count === 1 ? "reaction" : "reactions"} to ${button.dataset.subject}`
    : `Like ${button.dataset.subject}`);
  if (count) {
    button.setAttribute("aria-haspopup", "dialog");
    button.setAttribute("aria-controls", reactionsDialog.id);
  } else {
    button.removeAttribute("aria-haspopup");
    button.removeAttribute("aria-controls");
  }
  const addWasFocused = document.activeElement === addButton;
  addButton.hidden = !count || likedByViewer;
  if (addWasFocused && addButton.hidden) button.focus({ preventScroll: true });
  const names = count && count <= 3 ? `Liked by ${likes.map(like => like.displayName).join(", ")}.` : "";
  const description = [likedByViewer ? "You liked this message." : "", names].filter(Boolean).join(" ");
  if (description) button.setAttribute("aria-description", description);
  else button.removeAttribute("aria-description");
  button.title = names || button.getAttribute("aria-label");
  const people = count <= 3
    ? likes.map(like => createAvatar(like.displayName, like.photoURL))
    : [createElement("span", "like-count", `${count}×`)];
  button.replaceChildren(...people, createElement("span", "like-heart"));
  // Keep even a one-character note wide enough for its attached badge.
  if (count) {
    const badgeWidth = count <= 3 ? 44 + 22 * count : 52 + String(count).length * 9;
    bubble.style.setProperty("--like-width", `${badgeWidth}px`);
  } else {
    bubble.style.removeProperty("--like-width");
  }
}

function addBubbleLike(bubble, shareId, key, subject) {
  bubble.dataset.bubbleKey = key;
  const button = createElement("button", "message-like");
  button.type = "button";
  button.id = `like-${shareId}-${key}`;
  button.dataset.subject = subject;
  // Keyboard and screen-reader users can add a like while the badge opens the roster.
  const addButton = createElement("button", "message-add-like", "Like");
  addButton.type = "button";
  addButton.id = `add-like-${shareId}-${key}`;
  addButton.setAttribute("aria-label", `Like ${subject}`);
  bubble.append(button, addButton);
  paintBubbleLike(bubble, shareId);
}

function refreshMessageLikes(shareId) {
  const container = shareId ? document.getElementById(`share-${shareId}`) : feedList;
  for (const bubble of container?.querySelectorAll(".message-bubble[data-bubble-key]") || []) {
    paintBubbleLike(bubble, bubble.closest(".feed-item").dataset.shareId);
  }
  const selected = selectedReactionBubble;
  if (selected && (!shareId || selected.shareId === shareId)) {
    const likes = getBubbleLikes(selected.shareId, selected.bubbleKey);
    if (likes.length) renderReactionList(likes);
    else closeReactionsDialog();
  }
}

function renderReactionList(likes) {
  const uid = state.user?.uid;
  const fragment = document.createDocumentFragment();
  const refocus = reactionList.contains(document.activeElement);
  for (const like of likes) {
    const own = Boolean(uid && like.uid === uid);
    const name = (own && state.profile?.displayName) || like.displayName;
    const item = document.createElement("li");
    const row = createElement(own ? "button" : "div", "reaction-row");
    const avatar = createElement("span", "reaction-avatar");
    avatar.append(createAvatar(name, (own && accountPhotoURL) || like.photoURL));
    const copy = createElement("span", "reaction-copy");
    copy.append(createElement("strong", "", name));
    const heart = createElement("span", "like-heart");
    heart.setAttribute("aria-hidden", "true");
    row.append(avatar, copy, heart);
    item.append(row);
    if (own) {
      row.type = "button";
      row.id = "remove-own-like";
      copy.append(createElement("span", "", "Press to remove"));
      fragment.prepend(item);
    } else {
      fragment.append(item);
    }
  }
  reactionList.replaceChildren(fragment);
  if (refocus) (reactionList.querySelector("button") || closeReactions).focus({ preventScroll: true });
}

function showReactionsDialog(button, shareId, bubbleKey, likes) {
  lastMessageTap = null;
  selectedReactionBubble = { buttonId: button.id, shareId, bubbleKey, playlistId: state.activePlaylist.id };
  renderReactionList(likes);
  openSheet(reactionsDialog);
}

function closeReactionsDialog(restoreFocus = true) {
  if (!reactionsDialog.open) return;
  const previous = selectedReactionBubble;
  selectedReactionBubble = null;
  closeSheet(reactionsDialog, {
    immediate: !restoreFocus,
    onClose() {
      reactionList.replaceChildren();
      if (!restoreFocus || !previous || previous.playlistId !== state.activePlaylist?.id) return;
      const button = document.getElementById(previous.buttonId);
      const bubble = button?.closest(".message-bubble");
      let target = button;
      if (!bubble?.classList.contains("has-likes")) {
        target = bubble || $("#feed");
        target.tabIndex = -1;
      }
      target.focus({ preventScroll: true });
    },
  });
}

closeReactions.addEventListener("click", () => closeReactionsDialog());
reactionsDialog.addEventListener("cancel", event => {
  event.preventDefault();
  closeReactionsDialog();
});
reactionList.addEventListener("click", event => {
  if (!event.target.closest("#remove-own-like")) return;
  const selected = selectedReactionBubble;
  if (!selected || selected.playlistId !== state.activePlaylist?.id || !state.user ||
      !getBubbleLikes(selected.shareId, selected.bubbleKey).some(like => like.uid === state.user.uid)) return;
  void removeBubbleLike(selected.shareId, selected.bubbleKey);
  closeReactionsDialog();
});

const doubleTapInterval = 450;
const tapSlop = 24;
let activeMessagePress = null;
let lastMessageTap = null;

function clearShareActions() {
  const previous = feedList.querySelector(".feed-item.is-selected");
  if (previous) setShareActionsExpanded(previous, false);
  state.selectedShareAction = null;
  return previous;
}

function toggleShareActions(article, bubble) {
  if (clearShareActions() === article || !article.classList.contains("has-share-actions")) return;
  const bubbles = Array.from(article.querySelectorAll(".message-bubble"));
  const bubbleIndex = Math.max(0, bubbles.indexOf(bubble));
  state.selectedShareAction = { shareId: article.dataset.shareId, bubbleIndex };
  setShareActionsExpanded(article, true, bubbleIndex);
}

function messageSurface(target) {
  // Playback, provider links, reactions, and delete have their own actions.
  const surface = target.closest("a, button, .message-bubble");
  return surface?.matches(".message-bubble") ? surface : null;
}

function likeMessageSurface(bubble) {
  clearShareActions();
  const { shareId } = bubble.closest(".feed-item").dataset;
  const { bubbleKey } = bubble.dataset;
  if (!getBubbleLikes(shareId, bubbleKey).some(like => like.uid === state.user?.uid)) {
    void addBubbleLikeForViewer(shareId, bubbleKey);
  }
}

feedList.addEventListener("pointerdown", event => {
  const bubble = messageSurface(event.target);
  if (!event.isPrimary || event.button !== 0 || !bubble) {
    activeMessagePress = lastMessageTap = null;
    return;
  }
  activeMessagePress = {
    id: event.pointerId, bubble, x: event.clientX, y: event.clientY, time: event.timeStamp,
  };
});

feedList.addEventListener("pointercancel", () => {
  activeMessagePress = lastMessageTap = null;
});

feedList.addEventListener("pointermove", event => {
  const press = activeMessagePress;
  if (press?.id === event.pointerId && Math.hypot(event.clientX - press.x, event.clientY - press.y) > tapSlop) {
    activeMessagePress = lastMessageTap = null;
  }
});

feedList.addEventListener("pointerup", event => {
  const press = activeMessagePress;
  activeMessagePress = null;
  const bubble = messageSurface(event.target);
  if (!press || press.id !== event.pointerId || !bubble || bubble !== press.bubble ||
      event.timeStamp - press.time > doubleTapInterval ||
      Math.hypot(event.clientX - press.x, event.clientY - press.y) > tapSlop) {
    lastMessageTap = null;
    return;
  }
  const article = bubble.closest(".feed-item");
  const { shareId } = article.dataset;
  const { bubbleKey } = bubble.dataset;
  const previous = lastMessageTap;
  // Native touch releases still arrive when a browser omits a compatibility
  // click. Match stable message IDs in case a feed snapshot replaced its DOM.
  if (previous?.shareId === shareId && previous.bubbleKey === bubbleKey &&
      previous.pointerType === event.pointerType && event.timeStamp - previous.time <= doubleTapInterval &&
      Math.hypot(event.clientX - previous.x, event.clientY - previous.y) <= tapSlop) {
    lastMessageTap = null;
    likeMessageSurface(bubble);
    return;
  }
  lastMessageTap = { shareId, bubbleKey, pointerType: event.pointerType, time: event.timeStamp, x: event.clientX, y: event.clientY };
  toggleShareActions(article, bubble);
});

// Respect the native mouse double-click speed, including accessibility settings.
feedList.addEventListener("dblclick", event => {
  const bubble = messageSurface(event.target);
  if (event.button === 0 && bubble) {
    lastMessageTap = null;
    likeMessageSurface(bubble);
  }
});

feedList.addEventListener("mousedown", event => {
  if (event.detail === 2 && messageSurface(event.target)) event.preventDefault();
});

feedList.addEventListener("click", event => {
  const button = event.target.closest("button");
  if (!button) return;
  const article = button.closest(".feed-item");
  if (button.matches(".share-actions-toggle")) {
    toggleShareActions(article, null);
  } else if (button.matches(".message-like, .message-add-like")) {
    const bubble = button.closest(".message-bubble");
    const { shareId } = article.dataset;
    const { bubbleKey } = bubble.dataset;
    clearShareActions();
    const likes = getBubbleLikes(shareId, bubbleKey);
    if (likes.length && button.matches(".message-like")) showReactionsDialog(button, shareId, bubbleKey, likes);
    else void addBubbleLikeForViewer(shareId, bubbleKey);
  }
});

function sameShareSender(share, neighbor) {
  return typeof share.senderUid === "string" && share.senderUid.trim() !== "" &&
    share.senderUid === neighbor?.senderUid && share.exampleSide === neighbor.exampleSide;
}

function continuationTime(date, previousDate) {
  if (!date) return "";
  const time = { hour: "numeric", minute: "2-digit" };
  if (!previousDate || date.toDateString() !== previousDate.toDateString()) {
    return date.toLocaleString(undefined, { month: "short", day: "numeric", year: "numeric", ...time });
  }
  if (Math.floor(date.getTime() / 60000) === Math.floor(previousDate.getTime() / 60000)) return "";
  return date.toLocaleTimeString(undefined, time);
}

// Measure both the title slot and its text. Either can resize independently
// when the viewport changes or a web font finishes loading.
const feedTitleSizes = new ResizeObserver(entries => {
  const titles = new Set(entries.map(({ target }) => target.closest(".feed-title")));
  for (const title of titles) {
    const width = title.getBoundingClientRect().width;
    const overflow = title.firstElementChild.getBoundingClientRect().width - width;
    const scrolls = width > 0 && overflow > 0.5;
    title.classList.toggle("is-overflowing", scrolls);
    if (scrolls) {
      const duration = Math.max(1, overflow / 32) + 1.5;
      title.tabIndex = 0;
      title.style.setProperty("--title-end", `-${Math.ceil(overflow)}px`);
      title.style.setProperty("--title-time", `${duration}s`);
      title.style.setProperty("--title-hold", `${75 / duration}%`);
    } else {
      title.removeAttribute("tabindex");
    }
  }
});

const visibleFeedTitles = new IntersectionObserver(entries => {
  for (const { target, isIntersecting } of entries) {
    target.classList.toggle("is-in-view", isIntersecting);
  }
});

function clearFeedMessages() {
  visibleFeedTitles.disconnect();
  feedTitleSizes.disconnect();
  feedList.replaceChildren();
}

function renderShare({ share, tracks, note }, previousShare, nextShare) {
  // The curated example conversation has a fixed layout for every viewer.
  const side = share.exampleSide ?? (state.user && state.user.uid === share.senderUid ? "right" : "left");
  const continues = sameShareSender(share, previousShare);
  const authorName = nameWithYou(share.senderName, share.senderUid);
  const article = createElement("article", `feed-item ${side === "right" ? "is-outgoing" : "is-incoming"}`);
  article.id = `share-${share.id}`;
  article.dataset.shareId = share.id;
  if (share.exampleSide) article.dataset.exampleSide = share.exampleSide;
  article.classList.toggle("is-continuation", continues);
  article.setAttribute("aria-label", `Share from ${authorName}`);

  const meta = createElement("div", "shared-meta share-meta");
  if (!continues) meta.append(createElement("b", "share-author", authorName));

  const date = timestampValue(share.createdAt);
  const label = continues ? continuationTime(date, timestampValue(previousShare.createdAt)) : relativeTime(date);
  if (label) {
    const time = createElement("time", "share-time", label);
    if (date) {
      time.setAttribute("datetime", date.toISOString());
      time.title = date.toLocaleString();
    }
    meta.append(time);
  }

  if (canDeleteShare(share)) {
    article.classList.add("has-share-actions");
    const toggle = createElement("button", "share-actions-toggle", "Message actions");
    toggle.type = "button";
    toggle.id = `action-toggle-share-${share.id}`;
    const remove = createElement("button", "delete-share");
    remove.type = "button";
    remove.id = `action-delete-share-${share.id}`;
    toggle.setAttribute("aria-controls", remove.id);
    remove.setAttribute("aria-label", "Delete this share");
    remove.title = "Delete this share";
    remove.addEventListener("click", () => setDeleteShareDialogOpen(true, share, remove));
    meta.append(toggle, remove);
  }

  const messages = createElement("div", "shared-tracks");
  tracks.forEach((track, index) => {
    const row = createElement("div", "feed-track message-bubble");
    const playbackKey = `share:${share.id}:${index}`;
    const play = playbackButton(track, playbackKey, "Play", "play-button");
    const cover = image(track.artwork, "");
    cover.draggable = false;

    const copy = createElement("div", "track-copy");
    const title = createElement("h3", "feed-title");
    title.title = track.title;
    const titleText = createElement("span", "", track.title);
    title.append(titleText);
    copy.append(title, createElement("p", "", track.artist));
    visibleFeedTitles.observe(title);
    feedTitleSizes.observe(title);
    feedTitleSizes.observe(titleText);

    const providers = createElement("span", "provider-set");
    ["Spotify", "Apple Music"].forEach((provider) => {
      const link = createElement("a", `quick-link provider-link ${provider === "Spotify" ? "spotify-link" : "apple-music-link"}`);
      link.href = providerUrl(track, provider);
      link.setAttribute("aria-label", `Open ${track.title} in ${provider}`);
      link.append(providerIcon(provider));
      providers.append(link);
    });
    row.append(play, cover, copy, providers);
    addBubbleLike(row, share.id, String(index), `${track.title} by ${track.artist}`);
    messages.append(row);
  });
  if (note) {
    const message = createElement("p", "note message-bubble", note);
    addBubbleLike(message, share.id, "note", `note from ${authorName}`);
    messages.append(message);
  }
  if (meta.childElementCount) article.append(meta);
  // The feed is newest first, so the bottom bubble of the run belongs to its oldest share.
  if (!sameShareSender(share, nextShare)) {
    messages.lastElementChild.classList.add("has-tail");
    article.append(createPlaylistAvatar(share.senderUid, cleanText(share.senderName, 40)));
  }
  article.append(messages);
  if (article.classList.contains("has-share-actions")) {
    const selection = state.selectedShareAction;
    setShareActionsExpanded(article, share.id === selection?.shareId, selection?.bubbleIndex);
  }

  return article;
}

function renderFeed() {
  const focused = document.activeElement;
  const focusedActionId = focused?.matches(".message-like, .message-add-like, .share-actions-toggle, .delete-share") ? focused.id : "";
  clearFeedMessages();
  feedStatus.textContent = "";
  const entries = state.shares.map(share => ({
    share,
    tracks: tracksFromShare(share),
    note: cleanText(share.note, 280),
  })).filter(entry => entry.tracks.length || entry.note);
  if (!entries.length) {
    state.selectedShareAction = null;
    feedList.append(createElement("p", "empty-feed", "No songs yet."));
    closeReactionsDialog();
    return;
  }
  const fragment = document.createDocumentFragment();
  entries.forEach((entry, index) => {
    fragment.append(renderShare(entry, entries[index - 1]?.share, entries[index + 1]?.share));
  });
  feedList.append(fragment);
  if (selectedReactionBubble && !document.getElementById(selectedReactionBubble.buttonId)) closeReactionsDialog();
  if (state.selectedShareAction && !feedList.querySelector(".feed-item.is-selected")) state.selectedShareAction = null;
  if (focusedActionId) document.getElementById(focusedActionId)?.focus({ preventScroll: true });
  updatePlaybackUI();
}

function refreshFeedPreviews() {
  const tracks = new Map();
  state.shares.forEach((share) => {
    tracksFromShare(share).forEach((track) => {
      const trackId = deezerTrackId(track);
      if (trackId && !cachedDeezerPreview(track)) tracks.set(trackId, track);
    });
  });
  if (!tracks.size) return;

  void Promise.all([...tracks.values()].map((track) => refreshDeezerPreview(track)))
    .then((previews) => {
      if (previews.some(Boolean)) renderFeed();
    });
}

function refreshAppleMusicLinks() {
  const tracks = new Map();
  state.shares.forEach((share) => {
    tracksFromShare(share).forEach((track) => {
      if (!cachedAppleMusicUrl(track)) tracks.set(appleTrackKey(track), track);
    });
  });
  if (!tracks.size) return;

  void Promise.all([...tracks.values()].map((track) => resolveAppleMusicUrl(track)))
    .then((urls) => {
      if (urls.some(Boolean)) renderFeed();
    });
}

function scheduleFeedPreviewRefresh() {
  window.clearTimeout(feedPreviewRefreshTimer);
  if (!state.shares.some((share) => tracksFromShare(share).some((track) => deezerTrackId(track)))) return;
  feedPreviewRefreshTimer = window.setTimeout(() => {
    refreshFeedPreviews();
    scheduleFeedPreviewRefresh();
  }, DEEZER_PREVIEW_REFRESH_MS);
}

function playlistVisualSeed(playlistId) {
  // The permanent ID keeps the dancers and colours consistent across visits and renames.
  let hash = 2166136261;
  for (let i = 0; i < playlistId.length; i++) {
    hash = Math.imul(hash ^ playlistId.charCodeAt(i), 16777619);
  }
  return hash >>> 0;
}

function playlistDancerCast(seed) {
  const available = Array.from({ length: 12 }, (_, index) => index + 1);
  function takePair() {
    const partners = available.length - 1;
    const combinations = available.length * partners;
    const pair = seed % combinations;
    seed = Math.floor(seed / combinations);
    const [left] = available.splice(Math.floor(pair / partners), 1);
    const [right] = available.splice(pair % partners, 1);
    return [left, right];
  }

  // Keep the original pair beside the title. Draw the outer pair from the rest.
  const [left, right] = takePair();
  const [outerLeft, outerRight] = takePair();
  return [outerLeft, left, right, outerRight];
}

function validPlaylistAppearance(appearance) {
  const validHue = (hue) => Number.isFinite(hue) && hue >= 0 && hue < 360;
  return validHue(appearance?.topHue) && validHue(appearance?.bottomHue)
    && Array.isArray(appearance.dancers) && appearance.dancers.length === 4
    && appearance.dancers.every((id) => Number.isInteger(id) && id >= 1 && id <= 12)
    && new Set(appearance.dancers).size === 4;
}

function getPlaylistAppearance(playlist) {
  if (validPlaylistAppearance(playlist.appearance)) {
    const { topHue, bottomHue, dancers } = playlist.appearance;
    return { topHue, bottomHue, dancers: [...dancers] };
  }
  const seed = playlistVisualSeed(playlist.id);
  const topHue = (seed >>> 3) % 360;
  // Keep the two generated hues within 35–95 degrees for a soft transition.
  const hueSpread = 35 + 60 * (seed & 0xffff) / 0xffff;
  const bottomHue = Number(((topHue + hueSpread) % 360).toFixed(2)) % 360;
  return { topHue, bottomHue, dancers: playlistDancerCast(seed) };
}

function playlistDancerSrc(id) {
  const sheet = id <= 6 ? "dancers.svg?v=20261210-redraw" : "playlist-dancers.svg?v=20261210-cast";
  return `./assets/${sheet}#dancer-${id}`;
}

function showDancer(image, src) {
  if (image.getAttribute("src") === src) return image;
  // Two dancers can come from different fragments of the same SVG. Give
  // each selection a fresh image so the browser paints the selected figure.
  const portrait = new Image();
  portrait.alt = image.alt;
  portrait.className = image.className;
  if (image.loading) portrait.loading = image.loading;
  portrait.src = src;
  image.replaceWith(portrait);
  return portrait;
}

function renderMasthead() {
  const playlistName = state.activePlaylist?.playlistName || "";
  let dancerSources = homeDancerSources;
  if (state.activePlaylist) {
    const { topHue, bottomHue, dancers } = getPlaylistAppearance(state.activePlaylist);
    pageBeforeFloor.style.setProperty("--playlist-hue-top", topHue);
    pageBeforeFloor.style.setProperty("--playlist-hue-bottom", bottomHue);
    dancerSources = dancers.map(playlistDancerSrc);
  } else {
    pageBeforeFloor.style.removeProperty("--playlist-hue-top");
    pageBeforeFloor.style.removeProperty("--playlist-hue-bottom");
  }
  dancerSources.forEach((src, index) => showDancer(mastheadDancers[index], src));
  masthead.classList.toggle("is-playlist", Boolean(playlistName));
  mastheadTitle.textContent = playlistName || SITE_TITLE;
  mastheadTagline.hidden = Boolean(playlistName);
  mastheadTagline.textContent = playlistName ? "" : (state.user ? "Your shared playlists" : "Shared playlists");
  setPageMetadata(playlistName);
}

function setPageMetadata(playlistName = "") {
  const name = cleanText(playlistName, 60);
  const title = name ? `${name} · ${SITE_TITLE}` : SITE_TITLE;
  const description = name
    ? `${name} — a shared playlist on ${SITE_TITLE}.`
    : SITE_DESCRIPTION;

  document.title = title;
  descriptionMeta?.setAttribute("content", description);
  ogTitleMeta?.setAttribute("content", title);
  ogDescriptionMeta?.setAttribute("content", description);
  ogUrlMeta?.setAttribute("content", window.location.href);
  twitterTitleMeta?.setAttribute("content", title);
  twitterDescriptionMeta?.setAttribute("content", description);
}

function scrollToPageTop() {
  window.scrollTo(0, 0);
}

function showView(name) {
  homeView.hidden = name !== "home";
  playlistView.hidden = name !== "playlist";
  playlistFixedActions.hidden = name !== "playlist";
  accountTrigger.hidden = false;
  scrollToPageTop();
}

function waitForMotion(ms) {
  return reducedMotion.matches || ms <= 0 ? Promise.resolve() : new Promise(resolve => window.setTimeout(resolve, ms));
}

function waitForSpinner(startedAt) {
  return waitForMotion(SPINNER_MIN_MS - (performance.now() - startedAt));
}

async function finishInitialRouteLoad() {
  if (!state.initialRouteLoading || state.initialRouteRevealed) return;
  await waitForSpinner(performance.getEntriesByName("first-paint")[0]?.startTime ?? 0);
  if (state.initialRouteRevealed) return;
  state.initialRouteRevealed = true;

  routeStatus.textContent = "";
  document.documentElement.classList.add("is-route-revealing");
  window.__discoHold = false;
  window.__discoSkipEntrance = true;

  cueDisco();
  window.setTimeout(() => {
    document.documentElement.classList.remove("is-route-loading", "is-route-revealing");
    resolveInitialReveal();
  }, reducedMotion.matches ? 0 : REVEAL_FADE_MS);
}

// Share the cover between a history lookup and the view it resolves to.
// Each navigation owns its reveal, so late snapshots can't dismiss a newer one.
function coverNavigation(label, startedAt) {
  closeReactionsDialog(false);
  if (state.initialRouteLoading && !state.initialRouteRevealed) return null;
  const root = document.documentElement;
  const previous = navigationMotion;
  const coverInProgress = previous && !previous.revealing;
  // A route lookup and its feed share one spinner interval, even if the lookup was slow.
  startedAt ??= coverInProgress ? previous.startedAt : performance.now();
  clearTimeout(previous?.timer);
  root.classList.remove("is-route-loading", "is-route-revealing", "is-navigation-revealing");
  root.classList.add("is-navigating");
  if (routeStatus.textContent !== label) routeStatus.textContent = label;
  for (const surface of navigationSurfaces) surface.inert = true;
  const motion = {
    startedAt,
    covered: coverInProgress ? previous.covered : waitForMotion(COVER_FADE_MS),
    minimumElapsed: waitForSpinner(startedAt),
    focusOnReveal: false,
    revealing: false,
    timer: 0,
  };
  navigationMotion = motion;
  // A slow or offline read must leave the page usable, including its Back button.
  const timeLeft = Math.max(COVER_FADE_MS, 1500 - (performance.now() - startedAt));
  motion.timer = window.setTimeout(() => revealNavigation(motion, motion.focusOnReveal), timeLeft);
  return motion;
}

async function revealNavigation(motion, focusHeading = false) {
  if (!motion || navigationMotion !== motion || motion.revealing) return;
  await motion.minimumElapsed;
  if (navigationMotion !== motion || motion.revealing) return;
  clearTimeout(motion.timer);
  motion.revealing = true;
  const root = document.documentElement;
  root.classList.add("is-navigation-revealing");
  routeStatus.textContent = "";
  for (const surface of navigationSurfaces) surface.inert = false;
  if (focusHeading && !document.querySelector("dialog[open]")) mastheadTitle.focus({ preventScroll: true });
  motion.timer = window.setTimeout(() => {
    if (navigationMotion !== motion) return;
    root.classList.remove("is-navigating", "is-navigation-revealing");
    navigationMotion = null;
  }, reducedMotion.matches ? 0 : REVEAL_FADE_MS);
}

function readableError(error, fallback = "Something went wrong. Try again.") {
  const code = String(error?.code || "");
  const messages = {
    "auth/email-already-in-use": "That email already has an account. Try signing in.",
    "auth/invalid-credential": "That email or password isn’t right.",
    "auth/invalid-email": "Enter a valid email address.",
    "auth/weak-password": "Use at least 6 characters for your password.",
    "auth/operation-not-allowed": "This sign-in option isn’t available right now.",
    "auth/popup-blocked": "Allow pop-ups for this site, then try Google again.",
    "auth/unauthorized-domain": "Google sign-in isn’t configured for this site address.",
    "auth/network-request-failed": "Check your connection and try again.",
    "auth/too-many-requests": "Too many requests. Wait a little and try again.",
    "auth/web-storage-unsupported": "Allow browser storage for this site, then try again.",
    "permission-denied": "You don’t have access to that yet.",
  };
  return messages[code] || fallback;
}

function updateAccountLabels() {
  const name = cleanText(state.profile?.displayName, 40);
  const isReady = Boolean(state.user && state.profile);
  const prompt = state.user && !state.profile ? "Finish your profile" : "Log in or sign up";
  yourPlaylistsSection.hidden = !isReady;
  for (const fields of [createPlaylistFields, joinPlaylistFields]) {
    fields.disabled = !isReady;
    fields.inert = !isReady;
    const gate = fields.nextElementSibling;
    gate.querySelector("p").textContent = prompt + " to continue";
    gate.querySelector("button").textContent = prompt;
  }
  accountTrigger.setAttribute("aria-controls", isReady ? "account-dialog" : "auth-dialog");
  accountTrigger.setAttribute("aria-label", name ? `Open ${name}'s profile` : "Open profile");
  accountTrigger.title = name || "Profile";
  renderAccountPictures();
}

function renderAccountPictures() {
  const name = state.profile?.displayName || state.user?.displayName || "";
  if (state.user) {
    accountTrigger.replaceChildren(createAvatar(name, accountPhotoURL));
  } else {
    const icon = createElement("i", "fa-solid fa-user");
    icon.setAttribute("aria-hidden", "true");
    accountTrigger.replaceChildren(icon);
  }
  accountPicturePreview.replaceChildren(createAvatar(name, accountPhotoURL));
}

function watchAccountPhoto(user) {
  stopAccountPhoto?.();
  stopAccountPhoto = null;
  setAccountBusy(false);
  const googleAccount = user?.providerData.find((account) => account.providerId === "google.com");
  const googlePhoto = safeAvatarURL(googleAccount?.photoURL);
  accountPhotoURL = googlePhoto;
  if (!user || user.isAnonymous) return;

  const ref = doc(db, "avatars", user.uid);
  let seeding = false;
  stopAccountPhoto = onSnapshot(ref, { includeMetadataChanges: true }, (snapshot) => {
    if (auth.currentUser?.uid !== user.uid) return;
    const photo = safeAvatarURL(snapshot.data()?.photoURL) || googlePhoto;
    if (photo !== accountPhotoURL) {
      accountPhotoURL = photo;
      refreshPlaylistAvatar(user.uid);
    }
    renderAccountPictures();
    if (snapshot.exists() || snapshot.metadata.fromCache || !googlePhoto || seeding) return;
    seeding = true;
    // An upload in another tab must win over the provider default.
    void runTransaction(db, async (transaction) => {
      if (!(await transaction.get(ref)).exists()) transaction.set(ref, { photoURL: googlePhoto });
    }).catch((error) => console.warn("Could not save Google profile picture", error))
      .finally(() => { seeding = false; });
  }, (error) => console.warn("Could not load profile picture", error));
}

function showAuth(mode = "signUp") {
  state.authMode = mode;
  const isSignIn = mode === "signIn";
  const isProfile = mode === "profile";
  authBack.setAttribute("aria-label", isProfile ? "Close profile setup" : "Close sign in or registration");

  authNameRow.hidden = isSignIn;
  authEmailRow.hidden = isProfile;
  authPasswordRow.hidden = isProfile;
  passwordResetAttempt = null;
  authForgotPassword.hidden = !isSignIn;
  authForgotPassword.disabled = authSubmit.disabled;
  authSwitch.hidden = isProfile;
  authGoogleOption.hidden = isProfile;
  authNameInput.disabled = isSignIn;
  authEmailInput.disabled = isProfile;
  authPasswordInput.disabled = isProfile;
  authNameInput.required = !isSignIn;
  authEmailInput.required = !isProfile;
  authPasswordInput.required = !isProfile;
  authPasswordInput.autocomplete = isSignIn ? "current-password" : "new-password";
  authStatus.textContent = "";

  if (isProfile) {
    authTitle.textContent = "One small thing";
    authSubtitle.textContent = "What should your friends call you?";
    authSubmit.textContent = "Continue";
    const googleAccount = state.user?.providerData?.find((provider) => provider.providerId === "google.com");
    authNameInput.value = cleanText(googleAccount?.displayName?.split(" ")[0] || state.user?.displayName, 10);
  } else if (isSignIn) {
    authTitle.textContent = "Welcome back";
    authSubtitle.textContent = "Pick up where you left off.";
    authSubmit.textContent = "Sign in";
    authSwitch.textContent = "New here? Create an account";
  } else {
    authTitle.textContent = "Welcome";
    authSubtitle.textContent = "Make a space for the songs you share.";
    authSubmit.textContent = "Create account";
    authSwitch.textContent = "Already have an account? Sign in";
  }

  if (!isSheetOpen(authDialog)) {
    if (homeView.hidden && playlistView.hidden) backToHome({ updateRoute: false });
    openSheet(authDialog);
    authTitle.focus({ preventScroll: true });
  }
}

function openAuthPrompt() {
  if (isSheetOpen(authDialog)) return;
  if (state.user) {
    if (!state.profile) showAuth("profile");
    return;
  }
  const panel = !createPlaylistForm.hidden ? "create" : !joinPlaylistForm.hidden ? "join" : null;
  window.history.pushState({ ...window.history.state, resonanceAuth: { mode: "signUp", panel } }, "");
  showAuth("signUp");
}

function restoreGuestAuth() {
  const entry = window.history.state?.resonanceAuth;
  if (state.user || !entry || isSheetOpen(authDialog)) return;
  if (!homeView.hidden && ((entry.panel === "create" && createPlaylistForm.hidden)
    || (entry.panel === "join" && joinPlaylistForm.hidden))) {
    showHomePanel(entry.panel);
  }
  showAuth(entry.mode === "signIn" ? "signIn" : "signUp");
}

function closeAuthDialog(immediate = false) {
  if (!authDialog.open) return;
  closeSheet(authDialog, { immediate });
  passwordResetAttempt = null;
  authPasswordInput.value = "";
  pendingGoogleLink = null;
  if (googleSignInAttempt) {
    googleSignInAttempt = null;
    setAuthBusy(false);
  }
}

function dismissAuth() {
  if (!isSheetOpen(authDialog)) return;
  closeAuthDialog();
  if (state.user && !state.profile) {
    if (!state.communityUnsubscribe) startCommunityListener();
    if (window.history.state?.resonanceAuth) window.history.back();
    if (!state.activePlaylist && (playlistRouteCode() || notificationRoute())) void openPlaylistFromRoute();
    return;
  }
  if (window.history.state?.resonanceAuth) window.history.back();
  else clearPlaylistRoute({ replace: true });
}

function clearFeedSubscription() {
  state.selectedShareAction = null;
  state.feedGeneration += 1;
  if (state.feedUnsubscribe) state.feedUnsubscribe();
  state.feedUnsubscribe = null;
}

function clearMembershipSubscription() {
  if (state.membershipUnsubscribe) state.membershipUnsubscribe();
  state.membershipUnsubscribe = null;
  playlistMetadataUnsubscribers.forEach((unsubscribe) => unsubscribe());
  playlistMetadataUnsubscribers.clear();
}

function clearCommunitySubscription() {
  if (state.communityUnsubscribe) state.communityUnsubscribe();
  state.communityUnsubscribe = null;
  state.communityPlaylists = [];
}

function clearPlaylistSubscriptions() {
  activeMessagePress = lastMessageTap = null;
  closeReactionsDialog(false);
  clearFeedSubscription();
  playlistLikes?.close();
  playlistLikes = null;
  for (const entry of playlistAvatars.values()) entry.unsubscribe();
  playlistAvatars.clear();
  if (state.playlistUnsubscribe) state.playlistUnsubscribe();
  state.playlistUnsubscribe = null;
  state.shares = [];
  clearFeedMessages();
  feedStatus.textContent = "";
  joinToShare.hidden = true;
  composer.hidden = false;
  shareContent.hidden = false;
  renamePlaylistStatus.textContent = "";
  for (const dialog of [inviteDialog, leavePlaylistDialog, deleteShareDialog, deletePlaylistDialog, playlistSettingsDialog]) {
    closeSheet(dialog, { immediate: true });
  }
  state.pendingShareDeletion = null;
}

function clearPlaylistDraft() {
  stopPlayback();
  state.selectedTracks = [];
  clearSearchQuery();
  noteInput.value = "";
  renderSelectedTracks();
}

function membershipFromDocument(document) {
  const playlistRef = document.ref.parent.parent;
  if (!playlistRef) return null;
  return { id: playlistRef.id, ...document.data() };
}

function playlistVisibility(value) {
  return value === "public" ? "public" : "private";
}

function knownPublicPlaylist(playlistId) {
  const id = cleanText(playlistId, 128);
  if (!id) return null;
  return state.communityPlaylists.find((playlist) =>
    playlist.id === id && playlistVisibility(playlist.visibility) === "public"
  ) || null;
}

function membershipWithKnownDetails(membership, previousMembership = null) {
  if (!membership?.id) return membership;
  const publicPlaylist = knownPublicPlaylist(membership.id);
  return {
    ...membership,
    visibility: publicPlaylist ? "public" : membership.visibility || previousMembership?.visibility,
    appearance: publicPlaylist ? publicPlaylist.appearance : membership.appearance ?? previousMembership?.appearance,
  };
}

function isPublicPlaylist(playlist) {
  return playlistVisibility(playlist?.visibility) === "public"
    || Boolean(knownPublicPlaylist(playlist?.id));
}

function ownerNameForPlaylist(playlist, membership = null) {
  const storedName = cleanText(playlist?.ownerName || membership?.ownerName, 40);
  if (storedName) return storedName;
  if (cleanText(playlist?.ownerUid, 128) === state.user?.uid) {
    return cleanText(state.profile?.displayName, 40) || "You";
  }
  if (membership?.role === "owner") return cleanText(membership.displayName, 40) || "You";
  return "Someone";
}

function playlistDescriptor(id, data = {}, membership = null) {
  return {
    id,
    playlistName: cleanText(data.name || membership?.playlistName, 60) || "Untitled playlist",
    ownerUid: cleanText(data.ownerUid, 128),
    ownerName: ownerNameForPlaylist(data, membership),
    inviteCode: cleanText(data.joinCode || membership?.inviteCode, 4),
    visibility: playlistVisibility(data.visibility || membership?.visibility),
    createdAt: data.createdAt || membership?.createdAt || null,
    updatedAt: data.updatedAt || membership?.updatedAt || null,
    appearance: data.appearance,
    role: membership?.role || "viewer",
  };
}

function membershipForPlaylist(playlistId) {
  return state.memberships.find((membership) => membership.id === playlistId) || null;
}

function activePlaylistMembership() {
  if (!state.user || !state.activePlaylist) return null;
  return membershipForPlaylist(state.activePlaylist.id)
    || (state.activePlaylist.role === "owner" || state.activePlaylist.role === "member" ? state.activePlaylist : null);
}

function isActivePlaylistMember() {
  return Boolean(activePlaylistMembership());
}

function isActivePlaylistOwner() {
  return Boolean(state.user && state.activePlaylist?.ownerUid === state.user.uid);
}

function canLeaveActivePlaylist() {
  return Boolean(state.activePlaylist?.ownerUid && isActivePlaylistMember() && !isActivePlaylistOwner());
}

function songTotalLabel(playlistId) {
  const total = playlistSummaries.get(playlistId)?.songCount;
  if (!Number.isFinite(total)) return "… songs";
  return `${total} ${total === 1 ? "song" : "songs"}`;
}

function updatePlaylistSummary(playlistId, shares) {
  let songCount = 0;
  let contributed = false;
  const artwork = [];
  for (const share of shares) {
    const tracks = tracksFromShare(share);
    songCount += tracks.length;
    if (artwork.length < 4) artwork.push(...tracks.slice(0, 4 - artwork.length));
    if (tracks.length && state.user && share.senderUid === state.user.uid) contributed = true;
  }
  playlistSummaries.set(playlistId, { songCount, artwork, contributed });
}

function loadPlaylistSummary(playlistId, refresh = false) {
  if (!refresh && (playlistSummaries.has(playlistId) || playlistSummaryRequests.has(playlistId))) return;
  const sharesQuery = query(
    collection(db, "sharedPlaylists", playlistId, "shares"),
    orderBy("createdAt", "desc")
  );
  const request = getDocs(sharesQuery)
    .then((snapshot) => {
      if (playlistSummaryRequests.get(playlistId) !== request) return;
      updatePlaylistSummary(playlistId, snapshot.docs.map((document) => document.data()));
      renderHome();
    })
    .catch((error) => console.error(error))
    .finally(() => {
      if (playlistSummaryRequests.get(playlistId) === request) playlistSummaryRequests.delete(playlistId);
    });
  playlistSummaryRequests.set(playlistId, request);
}

function loadLegacyPlaylistOwnerName(playlistId, ownerUid) {
  if (!playlistId || !ownerUid || playlistOwnerNameRequests.has(playlistId)) return;
  const userId = state.user?.uid;
  const request = getDoc(doc(db, "sharedPlaylists", playlistId, "members", ownerUid))
    .then((snapshot) => {
      if (!userId || state.user?.uid !== userId) return;
      const ownerName = cleanText(snapshot.data()?.displayName, 40);
      if (!ownerName) return;
      state.memberships = state.memberships.map((membership) => membership.id === playlistId ? { ...membership, ownerName } : membership);
      if (state.activePlaylist?.id === playlistId) state.activePlaylist = { ...state.activePlaylist, ownerName };
      renderHome();
      renderPlaylistDetails();
    })
    .catch((error) => console.error(error));
  playlistOwnerNameRequests.set(playlistId, request);
}

function sortMemberships(items) {
  return items.sort((left, right) => {
    const leftTime = timestampValue(left.joinedAt)?.getTime() || 0;
    const rightTime = timestampValue(right.joinedAt)?.getTime() || 0;
    return rightTime - leftTime;
  });
}

function upsertMembership(membership) {
  if (!membership?.id) return;
  const existingMembership = membershipForPlaylist(membership.id);
  const resolvedMembership = membershipWithKnownDetails(membership, existingMembership);
  state.memberships = sortMemberships([
    ...state.memberships.filter((item) => item.id !== membership.id),
    resolvedMembership,
  ]);
  syncMembershipMetadataSubscriptions();
  renderHome();
}

function syncMembershipMetadataSubscriptions() {
  const activeIds = new Set(state.memberships.map((membership) => membership.id));
  playlistMetadataUnsubscribers.forEach((unsubscribe, playlistId) => {
    if (!activeIds.has(playlistId)) {
      unsubscribe();
      playlistMetadataUnsubscribers.delete(playlistId);
    }
  });

  state.memberships.forEach((membership) => {
    if (playlistMetadataUnsubscribers.has(membership.id)) return;
    const playlistRef = doc(db, "sharedPlaylists", membership.id);
    const unsubscribe = onSnapshot(playlistRef, (snapshot) => {
      if (!snapshot.exists()) {
        state.memberships = state.memberships.filter((item) => item.id !== membership.id);
        playlistSummaries.delete(membership.id);
        playlistSummaryRequests.delete(membership.id);
        renderHome();
        return;
      }
      const playlist = snapshot.data();
      state.memberships = state.memberships.map((item) => item.id === membership.id
        ? { ...item, ...playlistDescriptor(membership.id, playlist, item) }
        : item);
      if (!cleanText(playlist.ownerName, 40)) {
        loadLegacyPlaylistOwnerName(membership.id, cleanText(playlist.ownerUid, 128));
      }
      renderHome();
    }, (error) => console.error(error));
    playlistMetadataUnsubscribers.set(membership.id, unsubscribe);
  });
}

function renderPlaylistCard(playlist, { community = false } = {}) {
  const item = createElement("button", `playlist-card${community ? " community-playlist-card" : ""}`);
  item.type = "button";
  const ownerName = ownerNameForPlaylist(playlist, membershipForPlaylist(playlist.id));
  const ownerCopy = playlist.ownerUid === state.user?.uid ? "you" : ownerName;
  const copy = createElement("span", "playlist-card-copy");
  const metadata = createElement("span", "playlist-card-meta");
  metadata.append(
    createElement("span", "", `by ${ownerCopy}`),
    createElement("span", "", songTotalLabel(playlist.id))
  );
  if (!isPublicPlaylist(playlist)) {
    metadata.append(createElement("span", "playlist-visibility-label", "Private"));
  }
  copy.append(
    createElement("strong", "", cleanText(playlist.playlistName, 60) || "Untitled playlist"),
    metadata
  );
  item.append(
    createPlaylistCardArtwork(playlistSummaries.get(playlist.id)?.artwork || []),
    copy
  );
  item.addEventListener("click", () => enterPlaylist(playlist));
  return item;
}

function renderPlaylistGroup(target, playlists, emptyText, options) {
  target.replaceChildren();
  if (!playlists.length) {
    target.append(createElement("p", "empty-feed", emptyText));
    return;
  }
  const fragment = document.createDocumentFragment();
  playlists.forEach((playlist) => fragment.append(renderPlaylistCard(playlist, options)));
  target.append(fragment);
}

function homePlaylistGroups() {
  const personal = new Map();
  for (const playlist of state.memberships) {
    if (playlist.visibility === "private" || (playlist.visibility === "public" && playlist.role === "owner")) {
      personal.set(playlist.id, playlist);
    }
  }
  const community = [];
  for (const playlist of state.communityPlaylists) {
    if (state.user && playlist.ownerUid === state.user.uid) {
      personal.set(playlist.id, playlist);
    } else {
      personal.delete(playlist.id);
      community.push(playlist);
    }
  }
  return { personal: [...personal.values()], community };
}

function renderHome() {
  homeStatus.textContent = "";
  updateAccountLabels();
  const { personal, community } = homePlaylistGroups();
  for (const playlist of [...personal, ...community]) loadPlaylistSummary(playlist.id);
  const contributed = community.filter((playlist) => playlistSummaries.get(playlist.id)?.contributed);
  communityFilters.hidden = !state.user || !contributed.length;
  if (communityFilters.hidden) state.showContributedOnly = false;
  communityClearButton.hidden = !state.showContributedOnly;
  communityContributedButton.setAttribute("aria-pressed", String(state.showContributedOnly));
  renderPlaylistGroup(yourPlaylistList, personal, "Nothing here yet.", {});
  renderPlaylistGroup(communityPlaylistList, state.showContributedOnly ? contributed : community, "No community playlists to show.", { community: true });
}

communityClearButton.addEventListener("click", () => {
  state.showContributedOnly = false;
  renderHome();
  communityContributedButton.focus({ preventScroll: true });
});
communityContributedButton.addEventListener("click", () => {
  state.showContributedOnly = true;
  renderHome();
});

function startMembershipListener() {
  if (!state.user) return;
  clearMembershipSubscription();
  const membershipsQuery = query(
    collectionGroup(db, "members"),
    where("userId", "==", state.user.uid)
  );
  state.membershipUnsubscribe = onSnapshot(membershipsQuery, (snapshot) => {
    const existingMemberships = new Map(state.memberships.map((membership) => [membership.id, membership]));
    state.memberships = sortMemberships(snapshot.docs
      .map(membershipFromDocument)
      .filter(Boolean)
      .map((membership) => membershipWithKnownDetails(membership, existingMemberships.get(membership.id))));
    syncMembershipMetadataSubscriptions();
    renderPlaylistDetails();
    renderHome();
  }, (error) => {
    console.error(error);
    homeStatus.textContent = "";
  });
}

function startCommunityListener() {
  clearCommunitySubscription();
  const communityQuery = query(
    collection(db, "sharedPlaylists"),
    where("visibility", "==", "public")
  );
  state.communityUnsubscribe = onSnapshot(communityQuery, (snapshot) => {
    state.communityPlaylists = snapshot.docs.map((document) => {
      const membership = membershipForPlaylist(document.id);
      return playlistDescriptor(document.id, document.data(), membership);
    }).sort((left, right) => (timestampValue(right.createdAt)?.getTime() || 0) - (timestampValue(left.createdAt)?.getTime() || 0));
    state.memberships = state.memberships.map((membership) => membershipWithKnownDetails(membership));
    renderHome();
  }, (error) => {
    console.error(error);
    homeStatus.textContent = "Couldn’t load community playlists.";
  });
}

function renderPlaylistDetails() {
  if (!state.activePlaylist) return;
  syncPlaylistAvatars();
  const isMember = isActivePlaylistMember();
  const isPublic = isPublicPlaylist(state.activePlaylist);
  const isOwner = isActivePlaylistOwner();
  const canLeave = canLeaveActivePlaylist();
  const code = cleanText(state.activePlaylist?.inviteCode, 4);
  playlistActions.hidden = !isMember && !isOwner;
  invitePeople.hidden = !isMember;
  invitePeople.disabled = !isMember || !code;
  invitePeople.setAttribute("aria-label", isMember && code ? "Invite friends to this playlist" : "No invite code available");
  inviteCode.textContent = code || "—";
  leavePlaylist.hidden = !canLeave;
  // Reset the control whenever a playlist is rendered. Without this, a
  // successful leave could leave the same shared button disabled on the next
  // playlist until the page was refreshed.
  leavePlaylist.disabled = !canLeave;
  openPlaylistSettings.hidden = !isOwner;
  openPlaylistSettings.disabled = !isOwner;
  if (!isOwner) {
    closeSheet(deletePlaylistDialog, { immediate: true });
    closeSheet(playlistSettingsDialog, { immediate: true });
  }
  const needsProfile = isPublic && !state.profile;
  joinToShare.hidden = !needsProfile;
  const joinAction = state.user ? "Finish your profile" : "Log in or sign up";
  joinToShareMessage.textContent = joinAction + " to share a song";
  joinPublicPlaylistButton.textContent = joinAction;
  composer.hidden = false;
  shareContent.hidden = needsProfile || (!isPublic && !isMember);
  if (!playlistSettingsDialog.open) {
    renamePlaylistName.value = cleanText(state.activePlaylist?.playlistName, 60);
  }
}

function subscribeToActivePlaylist() {
  if (!state.activePlaylist) return;
  if (state.playlistUnsubscribe) state.playlistUnsubscribe();
  const playlistId = state.activePlaylist.id;
  state.playlistUnsubscribe = onSnapshot(doc(db, "sharedPlaylists", playlistId), (snapshot) => {
    if (!state.activePlaylist || state.activePlaylist.id !== playlistId) return;
    if (!snapshot.exists()) {
      toast("This playlist was deleted.", "error");
      backToHome();
      return;
    }
    const playlist = snapshot.data();
    const membership = membershipForPlaylist(playlistId);
    const details = playlistDescriptor(playlistId, playlist, membership);
    state.activePlaylist = { ...state.activePlaylist, ...details, role: membership?.role || state.activePlaylist.role || "viewer" };
    if (membership) {
      state.memberships = state.memberships.map((item) => item.id === playlistId ? { ...item, ...details, role: item.role } : item);
    }
    state.communityPlaylists = state.communityPlaylists.map((item) => item.id === playlistId ? { ...item, ...details } : item);
    renderMasthead();
    renderPlaylistDetails();
    renderHome();
  }, (error) => console.error(error));
}

function subscribeToPlaylistShares(notificationTarget = null, motion = null) {
  clearFeedSubscription();
  if (!state.activePlaylist) return;
  const generation = state.feedGeneration;
  const playlistId = state.activePlaylist.id;
  feedStatus.textContent = "Loading songs…";
  const sharesQuery = query(
    collection(db, "sharedPlaylists", playlistId, "shares"),
    orderBy("createdAt", "desc")
  );
  let waitingForFirstSongs = true;
  state.feedUnsubscribe = onSnapshot(sharesQuery, { includeMetadataChanges: true }, (snapshot) => {
    // Firestore can deliver a snapshot that was already queued just as a
    // person switches playlists. Never let that older listener paint its
    // songs into the newly active playlist.
    if (generation !== state.feedGeneration) return;
    // An empty local cache can precede a populated feed on a first visit.
    // Listen for the server confirmation too, including a genuinely empty playlist.
    if (waitingForFirstSongs && !snapshot.docs.length && snapshot.metadata.fromCache && navigator.onLine) return;
    if (!waitingForFirstSongs && !notificationTarget && snapshot.docChanges().length === 0) return;
    waitingForFirstSongs = false;
    state.shares = snapshot.docs.map((document) => ({ id: document.id, ...document.data() }));
    playlistSummaryRequests.delete(playlistId);
    updatePlaylistSummary(playlistId, state.shares);
    renderPlaylistDetails();
    renderFeed();
    const visible = revealNavigation(motion, !notificationTarget);
    if (notificationTarget) {
      const { shareId, bubbleKey } = notificationTarget;
      const articleId = `share-${shareId}`;
      if (document.getElementById(articleId)) {
        // A cached snapshot can arrive before the feed becomes visible on a direct link.
        const ready = !motion && state.initialRouteLoading ? initialReveal : visible;
        ready.then(() => requestAnimationFrame(() => {
          if (generation !== state.feedGeneration || (navigationMotion && navigationMotion !== motion)) return;
          const article = document.getElementById(articleId);
          if (!article) return;
          const bubble = bubbleKey && article.querySelector(`.message-bubble[data-bubble-key="${bubbleKey}"]`);
          (bubble || article).scrollIntoView({ block: "center" });
          if (!bubbleKey) article.querySelector(".play-button")?.focus({ preventScroll: true });
        }));
        notificationTarget = null;
      } else if (!snapshot.metadata.fromCache) {
        toast("That song is no longer in this playlist.");
        notificationTarget = null;
      }
    }
    refreshFeedPreviews();
    refreshAppleMusicLinks();
    scheduleFeedPreviewRefresh();
  }, (error) => {
    if (generation !== state.feedGeneration) return;
    console.error(error);
    feedStatus.textContent = "Couldn’t load the songs. Try opening the playlist again.";
    revealNavigation(motion, true);
  });
}

async function enterPlaylist(playlist, { updateRoute = true, notificationTarget = null, startedAt } = {}) {
  if (!playlist?.id || (!state.user && playlist.visibility !== "public")) return;
  const request = ++state.routeRequest;
  const membership = membershipForPlaylist(playlist.id);
  const code = cleanText(playlist.inviteCode || membership?.inviteCode, 4);
  if (updateRoute && code) writePlaylistRoute(code);
  const motion = coverNavigation("Opening playlist…", startedAt);
  if (motion) {
    await motion.covered;
    if (request !== state.routeRequest) return;
  }
  clearPlaylistSubscriptions();
  clearPlaylistDraft();
  state.activePlaylist = {
    ...playlist,
    ...membership,
    id: playlist.id,
    playlistName: cleanText(playlist.playlistName || membership?.playlistName, 60) || "Shared playlist",
    // A deep link may supply only a membership. The playlist listener sets the creator UID.
    ownerUid: "",
    ownerName: cleanText(playlist.ownerName || membership?.ownerName, 40) || ownerNameForPlaylist(playlist, membership),
    inviteCode: code,
    appearance: playlist.appearance ?? membership?.appearance,
    visibility: isPublicPlaylist(playlist) || isPublicPlaylist(membership)
      ? "public"
      : playlistVisibility(playlist.visibility || membership?.visibility),
    createdAt: playlist.createdAt || membership?.createdAt || null,
    role: membership?.role || playlist.role || "viewer",
  };
  renderMasthead();
  showView("playlist");
  if (motion) motion.focusOnReveal = !notificationTarget;
  renderPlaylistDetails();
  playlistLikes = watchPlaylistLikes(playlist.id, refreshMessageLikes, error => {
    console.error("Could not load playlist likes.", error);
    toast("Couldn’t load likes. Reopen the playlist to try again.", "error");
  });
  subscribeToActivePlaylist();
  subscribeToPlaylistShares(notificationTarget, motion);
}

async function backToHome({ updateRoute = true, animate = true } = {}) {
  const request = ++state.routeRequest;
  if (updateRoute) clearPlaylistRoute();
  const motion = animate && !playlistView.hidden ? coverNavigation("Opening all playlists…") : null;
  if (motion) {
    await motion.covered;
    if (request !== state.routeRequest) return false;
  }
  clearPlaylistSubscriptions();
  clearPlaylistDraft();
  state.activePlaylist = null;
  state.shares = [];
  renderMasthead();
  showView("home");
  renderHome();
  await revealNavigation(motion || navigationMotion, Boolean(motion));
  return request === state.routeRequest;
}

function playlistRouteCode() {
  const code = cleanText(new URLSearchParams(window.location.search).get("playlist"), 4);
  return /^\d{4}$/.test(code) ? code : "";
}

function notificationRoute() {
  const query = new URLSearchParams(window.location.search);
  const playlistId = query.get("listenPlaylist");
  const shareId = query.get("listenShare");
  const validId = (id) => typeof id === "string" && /^[a-zA-Z0-9_-]{1,128}$/.test(id);
  if (!validId(playlistId) || !validId(shareId)) return null;
  const key = query.get("listenBubble");
  return { playlistId, shareId, bubbleKey: /^(note|[0-9]|1[01])$/.test(key) ? key : null };
}

const notificationParams = ["listenPlaylist", "listenShare", "listenBubble"];

function writePlaylistRoute(code, { replace = false } = {}) {
  if (!/^\d{4}$/.test(cleanText(code, 4))) return;
  const url = new URL(window.location.href);
  if (playlistRouteCode() === code && !notificationParams.some(key => url.searchParams.has(key))) return;
  for (const key of notificationParams) url.searchParams.delete(key);
  url.searchParams.set("playlist", code);
  window.history[replace ? "replaceState" : "pushState"]({}, "", `${url.pathname}${url.search}${url.hash}`);
  currentRouteURL = window.location.href;
  ogUrlMeta?.setAttribute("content", window.location.href);
}

function clearPlaylistRoute({ replace = false } = {}) {
  const url = new URL(window.location.href);
  const routeParams = ["playlist", ...notificationParams];
  if (!routeParams.some(key => url.searchParams.has(key))) return;
  for (const key of routeParams) url.searchParams.delete(key);
  window.history[replace ? "replaceState" : "pushState"]({}, "", `${url.pathname}${url.search}${url.hash}`);
  currentRouteURL = window.location.href;
  ogUrlMeta?.setAttribute("content", window.location.href);
}

async function showJoinForRoute(code) {
  if (!await backToHome({ updateRoute: false })) return;
  showHomePanel("join");
  joinCodeInput.value = code;
  joinPlaylistStatus.textContent = "Join this playlist to open it.";
}

async function openPlaylistFromRoute() {
  const code = playlistRouteCode();
  const target = notificationRoute();
  if (!code && !target) return;
  const request = ++state.routeRequest;
  const lookup = coverNavigation("Opening playlist…");
  const routeOptions = { updateRoute: false, startedAt: lookup?.startedAt, notificationTarget: target };
  try {
    if (target) {
      const playlistRef = doc(db, "sharedPlaylists", target.playlistId);
      const member = state.user ? await getDoc(doc(playlistRef, "members", state.user.uid)) : null;
      if (request !== state.routeRequest) return;
      if (member?.exists()) {
        return enterPlaylist({ ...member.data(), id: target.playlistId }, routeOptions);
      }
      const playlist = await getDoc(playlistRef).catch((error) => {
        if (error.code !== "permission-denied") throw error;
        return null;
      });
      if (request !== state.routeRequest) return;
      if (playlist?.data()?.visibility === "public") {
        return enterPlaylist(playlistDescriptor(playlist.id, playlist.data()), routeOptions);
      } else if (!state.user) {
        if (await backToHome({ updateRoute: false })) showAuth("signIn");
      } else {
        clearPlaylistRoute({ replace: true });
        if (await backToHome({ updateRoute: false })) toast("This playlist is no longer available to this account.", "error");
      }
      return;
    }
    if (!state.user) {
      // Resolve existing invite URLs through public playlists. The invite-code
      // collection also contains private playlist names and is account-only.
      const publicByCode = query(collection(db, "sharedPlaylists"),
        where("visibility", "==", "public"), where("joinCode", "==", code));
      const matches = await getDocs(publicByCode);
      if (request !== state.routeRequest) return;
      const match = matches.docs[0];
      if (match) return enterPlaylist(playlistDescriptor(match.id, match.data()), routeOptions);
      return showJoinForRoute(code);
    }
    const codeSnapshot = await getDoc(doc(db, "playlistCodes", code));
    if (request !== state.routeRequest) return;
    if (!codeSnapshot.exists()) {
      toast("That playlist no longer exists.", "error");
      clearPlaylistRoute({ replace: true });
      return backToHome({ updateRoute: false });
    }
    const invite = codeSnapshot.data();
    const playlistId = cleanText(invite.playlistId, 128);
    const playlistName = cleanText(invite.playlistName, 60);
    if (!playlistId || !playlistName) throw new Error("That playlist link isn’t valid.");

    const membershipSnapshot = await getDoc(doc(db, "sharedPlaylists", playlistId, "members", state.user.uid));
    if (request !== state.routeRequest) return;
    if (membershipSnapshot.exists()) {
      return enterPlaylist({ id: playlistId, ...membershipSnapshot.data() }, routeOptions);
    }

    try {
      const playlistSnapshot = await getDoc(doc(db, "sharedPlaylists", playlistId));
      if (request !== state.routeRequest) return;
      if (playlistSnapshot.exists() && isPublicPlaylist(playlistSnapshot.data())) {
        return enterPlaylist(playlistDescriptor(playlistId, playlistSnapshot.data()), routeOptions);
      }
    } catch (error) {
      if (error?.code !== "permission-denied") throw error;
    }
    return showJoinForRoute(code);
  } catch (error) {
    if (request !== state.routeRequest) return;
    console.error(error);
    toast("Couldn’t open that playlist. Try again.", "error");
    return backToHome({ updateRoute: false });
  }
}

async function showResolvedDestination() {
  if (state.user) {
    closeAuthDialog(true);
    if (window.history.state?.resonanceAuth) window.history.back();
  }
  if (notificationRoute() || playlistRouteCode()) {
    await openPlaylistFromRoute();
  } else {
    await backToHome({ updateRoute: false });
  }
  restoreGuestAuth();
}

function randomJoinCode() {
  const values = new Uint32Array(1);
  if (window.crypto?.getRandomValues) window.crypto.getRandomValues(values);
  else values[0] = Math.floor(Math.random() * 10000);
  return String(values[0] % 10000).padStart(4, "0");
}

function codeTakenError() {
  const error = new Error("That code was taken.");
  error.code = "resonance/code-taken";
  return error;
}

async function createSharedPlaylist(name, visibility = "private") {
  if (!state.user || !state.profile) throw new Error("Sign in first.");
  const safeVisibility = playlistVisibility(visibility);
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const code = randomJoinCode();
    const playlistRef = doc(collection(db, "sharedPlaylists"));
    const codeRef = doc(db, "playlistCodes", code);
    const memberRef = doc(db, "sharedPlaylists", playlistRef.id, "members", state.user.uid);
    try {
      await runTransaction(db, async (transaction) => {
        const existingCode = await transaction.get(codeRef);
        if (existingCode.exists()) throw codeTakenError();
        transaction.set(playlistRef, {
          name,
          ownerUid: state.user.uid,
          ownerName: state.profile.displayName,
          joinCode: code,
          visibility: safeVisibility,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        transaction.set(codeRef, {
          playlistId: playlistRef.id,
          playlistName: name,
          createdAt: serverTimestamp(),
        });
        transaction.set(memberRef, {
          userId: state.user.uid,
          displayName: state.profile.displayName,
          playlistName: name,
          role: "owner",
          inviteCode: code,
          joinedAt: serverTimestamp(),
        });
      });
      return {
        id: playlistRef.id,
        userId: state.user.uid,
        displayName: state.profile.displayName,
        playlistName: name,
        ownerUid: state.user.uid,
        ownerName: state.profile.displayName,
        role: "owner",
        inviteCode: code,
        visibility: safeVisibility,
      };
    } catch (error) {
      if (error?.code === "resonance/code-taken") continue;
      throw error;
    }
  }
  throw new Error("Couldn’t find a free code. Try again.");
}

function newPlaylistMember(userId, displayName, playlistName, inviteCode) {
  return { userId, displayName, playlistName, role: "member", inviteCode, joinedAt: serverTimestamp() };
}

async function joinPlaylistWithDetails(playlist) {
  if (!state.user || !state.profile) throw new Error("Sign in first.");
  const playlistId = cleanText(playlist?.id, 128);
  const playlistName = cleanText(playlist?.playlistName, 60);
  const inviteCode = cleanText(playlist?.inviteCode, 4);
  if (!playlistId || !playlistName || !/^\d{4}$/.test(inviteCode)) throw new Error("That playlist can’t be joined right now.");

  const membershipRef = doc(db, "sharedPlaylists", playlistId, "members", state.user.uid);
  const existingMembership = await getDoc(membershipRef);
  if (existingMembership.exists()) {
    return { ...playlist, id: playlistId, ...existingMembership.data() };
  }

  const membership = newPlaylistMember(state.user.uid, state.profile.displayName, playlistName, inviteCode);
  await setDoc(membershipRef, membership);
  return { ...playlist, id: playlistId, ...membership };
}

async function joinSharedPlaylist(code) {
  if (!state.user || !state.profile) throw new Error("Sign in first.");
  const codeSnapshot = await getDoc(doc(db, "playlistCodes", code));
  if (!codeSnapshot.exists()) throw new Error("No playlist has that code.");
  const invite = codeSnapshot.data();
  const playlistId = cleanText(invite.playlistId, 128);
  const playlistName = cleanText(invite.playlistName, 60);
  if (!playlistId || !playlistName) throw new Error("That code doesn’t look right.");

  // Public playlists are readable before joining. Hydrating one here keeps its
  // visibility correct on the very first home render; private
  // playlists deliberately fall back to the code-only path until membership exists.
  const playlist = { id: playlistId, playlistName, inviteCode: code };
  try {
    const playlistSnapshot = await getDoc(doc(db, "sharedPlaylists", playlistId));
    if (playlistSnapshot.exists()) {
      Object.assign(playlist, playlistDescriptor(playlistId, playlistSnapshot.data()));
    }
  } catch (error) {
    if (error?.code !== "permission-denied") throw error;
  }

  return joinPlaylistWithDetails(playlist);
}

async function leaveActivePlaylist() {
  if (!canLeaveActivePlaylist()) {
    if (isActivePlaylistOwner()) toast("The creator can’t leave this playlist.", "error");
    return;
  }

  const playlist = state.activePlaylist;
  const membershipRef = doc(db, "sharedPlaylists", playlist.id, "members", state.user.uid);
  leavePlaylist.disabled = true;
  try {
    await deleteDoc(membershipRef);
  } catch (error) {
    // The live membership listener can be one step behind a leave completed
    // in another tab. If the row has already gone, treat the request as
    // complete and return the person to All playlists rather than trapping
    // them on a stale page.
    if (error?.code !== "permission-denied") {
      console.error(error);
      toast("Couldn’t leave this playlist. Try again.", "error");
      leavePlaylist.disabled = false;
      return;
    }

    try {
      const membershipSnapshot = await getDoc(membershipRef);
      if (membershipSnapshot.exists()) {
        if (membershipSnapshot.data()?.role === "owner") {
          toast("The creator can’t leave this playlist.", "error");
        } else {
          toast("Couldn’t leave this playlist. Try again.", "error");
        }
        leavePlaylist.disabled = false;
        return;
      }
    } catch (membershipError) {
      console.error(membershipError);
      toast("Couldn’t leave this playlist. Try again.", "error");
      leavePlaylist.disabled = false;
      return;
    }
  }

  state.memberships = state.memberships.filter((membership) => membership.id !== playlist.id);
  // Navigate before reconciling background home-list listeners, so that
  // cleanup can never hold up the promised return to All playlists.
  backToHome();
  try {
    syncMembershipMetadataSubscriptions();
  } catch (error) {
    console.error(error);
  }
}

function setDeleteShareDialogOpen(open, share = null, button = null) {
  if (open) {
    if (!share || !button || !canDeleteShare(share)) return;
    state.pendingShareDeletion = { share, button };
    openSheet(deleteShareDialog);
    return;
  }
  state.pendingShareDeletion = null;
  closeSheet(deleteShareDialog);
}

function setDeletePlaylistDialogOpen(open) {
  if (open) {
    if (!isActivePlaylistOwner()) return;
    openSheet(deletePlaylistDialog);
    return;
  }
  closeSheet(deletePlaylistDialog);
}

function setInviteDialogOpen(open) {
  if (open) {
    if (!isActivePlaylistMember() || !cleanText(state.activePlaylist?.inviteCode, 4)) return;
    inviteShareStatus.textContent = "";
    shareInviteLinkLabel.textContent = navigator.share ? "Share link" : "Copy link";
    openSheet(inviteDialog);
    return;
  }
  closeSheet(inviteDialog);
}

function playlistShareUrl(playlist = state.activePlaylist) {
  const code = cleanText(playlist?.inviteCode, 4);
  if (!/^\d{4}$/.test(code)) return "";
  const url = new URL(GITHUB_APP_URL);
  url.searchParams.set("playlist", code);
  return url.toString();
}

async function shareActiveInviteLink() {
  const url = playlistShareUrl();
  if (!url) return;
  const name = cleanText(state.activePlaylist?.playlistName, 60) || "this playlist";
  const code = cleanText(state.activePlaylist?.inviteCode, 4);
  inviteShareStatus.textContent = "";

  if (navigator.share) {
    try {
      await navigator.share({
        title: `${name} · ${SITE_TITLE}`,
        text: `Join ${name} on ${SITE_TITLE}. Code: ${code}`,
        url,
      });
      return;
    } catch (error) {
      if (error?.name === "AbortError") return;
    }
  }

  try {
    await navigator.clipboard.writeText(url);
    inviteShareStatus.textContent = "Copied.";
  } catch (error) {
    console.error(error);
    inviteShareStatus.textContent = "Couldn’t copy the link. Try again.";
  }
}

function setLeavePlaylistDialogOpen(open) {
  if (open) {
    if (!canLeaveActivePlaylist()) return;
    openSheet(leavePlaylistDialog);
    return;
  }
  closeSheet(leavePlaylistDialog);
}

const dancerDescriptions = [
  "Teal shirt and pale trousers", "Pink hoodie and jeans", "Red shirt and yellow shorts",
  "Purple sportswear", "Blue overalls", "Yellow jacket and orange trousers",
  "Coral top and teal trousers", "Striped yellow top and green trousers", "Cream top and lilac trousers",
  "Striped teal shirt and red trousers", "Peach shirt and purple trousers", "Yellow blouse and red skirt",
];

function syncDancerPositions() {
  if (wideDancerLayout.matches) {
    appearanceDancerSlot.append(...outerDancerOptions);
  } else {
    if (appearanceDancerSlot.value === "0") appearanceDancerSlot.value = "1";
    if (appearanceDancerSlot.value === "3") appearanceDancerSlot.value = "2";
    outerDancerOptions.forEach(option => option.remove());
  }
  if (playlistSettingsDialog.open && appearanceDraft) refreshAppearancePreview();
}

function refreshAppearancePreview() {
  appearancePreview.querySelector("strong").textContent = renamePlaylistName.value.trim() || "Playlist";
  const hues = [[appearanceTopHue, "top", appearanceDraft.topHue], [appearanceBottomHue, "bottom", appearanceDraft.bottomHue]];
  const colorNames = ["Red", "Orange", "Yellow", "Lime", "Green", "Mint", "Cyan", "Sky blue", "Blue", "Violet", "Magenta", "Rose"];
  for (const [input, end, hue] of hues) {
    input.value = Math.round(hue) % 360;
    input.style.setProperty("--chosen-hue", hue);
    input.setAttribute("aria-valuetext", colorNames[Math.round(hue / 30) % 12] + ", " + input.value + " degrees");
    appearancePreview.style.setProperty("--playlist-hue-" + end, hue);
  }
  const slot = Number(appearanceDancerSlot.value);
  appearancePreview.querySelectorAll("img").forEach((img, index) => {
    const portrait = showDancer(img, playlistDancerSrc(appearanceDraft.dancers[index]));
    portrait.classList.toggle("is-editing-position", index === slot);
  });
  for (const input of appearanceDancerChoices.querySelectorAll("input")) {
    input.checked = Number(input.value) === appearanceDraft.dancers[slot];
  }
}

function prepareAppearanceEditor() {
  appearanceDraft = null;
  appearanceEdited = false;
  appearanceEditor.hidden = false;
  if (!appearanceDancerChoices.childElementCount) {
    dancerDescriptions.forEach((description, index) => {
      const choice = createElement("label", "appearance-choice");
      const radio = document.createElement("input");
      radio.type = "radio";
      radio.name = "appearance-dancer";
      radio.value = index + 1;
      radio.setAttribute("aria-label", description);
      const img = document.createElement("img");
      img.alt = "";
      img.src = playlistDancerSrc(index + 1);
      choice.title = description;
      choice.append(radio, img);
      appearanceDancerChoices.append(choice);
    });
  }
  const current = getPlaylistAppearance(state.activePlaylist);
  appearanceDraft = { ...current, dancers: [...current.dancers] };
  appearanceDancerSlot.value = "1";
  refreshAppearancePreview();
}

function setPlaylistSettingsOpen(open) {
  renamePlaylistStatus.textContent = "";
  if (open) {
    if (!isActivePlaylistOwner()) return;
    renamePlaylistName.defaultValue = cleanText(state.activePlaylist?.playlistName, 60);
    renamePlaylistName.value = renamePlaylistName.defaultValue;
    prepareAppearanceEditor();
    openSheet(playlistSettingsDialog);
    window.setTimeout(() => {
      if (!isSheetOpen(playlistSettingsDialog)) return;
      if (matchMedia("(pointer: coarse)").matches) {
        $("#playlist-settings-title").focus();
      } else {
        renamePlaylistName.focus();
        renamePlaylistName.select();
      }
    }, 0);
    return;
  }
  closeSheet(playlistSettingsDialog);
}

function setAccountBusy(busy) {
  accountEditName.disabled = busy;
  accountChoosePicture.disabled = busy;
  accountSaveButton.disabled = busy;
  accountNameInput.disabled = busy;
}

function setNameEditing(editing) {
  accountNameInput.readOnly = !editing;
  accountNameInput.tabIndex = editing ? 0 : -1;
  accountEditName.hidden = editing;
  accountSaveButton.hidden = !editing;
  if (editing) {
    accountNameInput.focus();
    accountNameInput.select();
  } else {
    accountNameInput.value = cleanText(state.profile?.displayName, 10);
  }
}

function setSignOutConfirmation(open) {
  if (!open) {
    closeSheet(signOutConfirmation);
    return;
  }
  signOutStatus.textContent = "";
  confirmSignOut.disabled = false;
  cancelSignOut.disabled = false;
  closeSignOutConfirmation.disabled = false;
  openSheet(signOutConfirmation);
  cancelSignOut.focus({ preventScroll: true });
}

function setAccountDialogOpen(open) {
  if (open) {
    if (!state.profile) return openAuthPrompt();
    if (!accountSaveButton.disabled) accountStatus.textContent = "";
    accountPictureFile.value = "";
    renderAccountPictures();
    setNameEditing(false);
    openSheet(accountDialog);
    if (state.user) void refreshPlaylistNotifications();
    return;
  }
  closeSheet(signOutConfirmation, { immediate: true });
  closeSheet(accountDialog);
}

async function prepareProfilePicture(file) {
  if (file.size > 25 * 1024 * 1024) throw new Error("Choose a picture smaller than 25 MB.");
  if (file.type === "image/svg+xml") throw new Error("Choose a photo such as a JPEG or PNG.");
  const source = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = source;
    await image.decode().catch(() => { throw new Error("This picture couldn’t open. Try a JPEG or PNG."); });
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 192;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("This browser couldn’t resize the picture.");
    const side = Math.min(image.naturalWidth, image.naturalHeight);
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2,
      side, side, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.85, 0.7, 0.5, 0.3]) {
      const photo = canvas.toDataURL("image/jpeg", quality);
      if (safeAvatarURL(photo)) return photo;
    }
    throw new Error("This picture couldn’t be resized. Try another photo.");
  } finally {
    URL.revokeObjectURL(source);
  }
}

async function updateAccountName(user, name) {
  const displayName = cleanText(name, 10);
  if (!displayName) throw new Error("Add the name you’d like to use.");
  if (displayName !== state.profile.displayName) {
    await setDoc(doc(db, "profiles", user.uid), { displayName, updatedAt: serverTimestamp() }, { merge: true });
  }
  if (auth.currentUser !== user) return;
  state.profile = { ...state.profile, displayName };
  renderHome();
  renderPlaylistDetails();
  if (displayName !== user.displayName) await updateProfile(user, { displayName });
}

async function queuePlaylistRename(batch, playlist, playlistName) {
  const codeRef = doc(db, "playlistCodes", playlist.inviteCode);
  const [codeSnapshot, membersSnapshot] = await Promise.all([
    getDoc(codeRef),
    getDocs(collection(db, "sharedPlaylists", playlist.id, "members")),
  ]);
  if (!codeSnapshot.exists() || cleanText(codeSnapshot.data().playlistId, 128) !== playlist.id) {
    throw new Error("That playlist can’t be renamed right now.");
  }
  if (membersSnapshot.size + 2 > 450) {
    throw new Error("This playlist has too many people to rename here.");
  }
  batch.update(codeRef, { playlistName });
  membersSnapshot.docs.forEach((member) => batch.update(member.ref, { playlistName }));
}

async function renameActivePlaylist(name, appearance = null) {
  const playlist = state.activePlaylist;
  const user = state.user;
  if (!playlist) throw new Error("Choose a playlist first.");
  if (!isActivePlaylistOwner()) throw new Error("Only the creator can edit this playlist.");
  const playlistName = name === null ? playlist.playlistName : cleanText(name, 60);
  if (!playlistName) throw new Error("Give it a name first.");
  if (appearance !== null && !validPlaylistAppearance(appearance)) {
    throw new Error("Choose two gradient colours and four different dancers.");
  }
  const rename = playlistName !== playlist.playlistName;
  if (!rename && appearance === null) return;

  const batch = writeBatch(db);
  const fields = { updatedAt: serverTimestamp() };
  const details = {};
  if (appearance !== null) {
    // Take a snapshot of the form before any asynchronous rename or save.
    const { topHue, bottomHue, dancers } = appearance;
    fields.appearance = { topHue, bottomHue, dancers: [...dancers] };
    details.appearance = fields.appearance;
  }
  if (rename) {
    await queuePlaylistRename(batch, playlist, playlistName);
    fields.name = playlistName;
    details.playlistName = playlistName;
  }
  batch.update(doc(db, "sharedPlaylists", playlist.id), fields);
  await batch.commit();

  if (state.user !== user) return;
  if (state.activePlaylist?.id === playlist.id) {
    Object.assign(state.activePlaylist, details);
    renderMasthead();
    renderPlaylistDetails();
  }
  const mergeDetails = (item) => item.id === playlist.id ? { ...item, ...details } : item;
  state.memberships = state.memberships.map(mergeDetails);
  state.communityPlaylists = state.communityPlaylists.map(mergeDetails);
  renderHome();
}

async function deleteActivePlaylist() {
  if (!state.activePlaylist) return;
  if (!isActivePlaylistOwner()) {
    toast("Only the creator can delete this playlist.", "error");
    return;
  }

  const playlist = state.activePlaylist;
  const playlistRef = doc(db, "sharedPlaylists", playlist.id);
  const codeRef = doc(db, "playlistCodes", playlist.inviteCode);
  deletePlaylistButton.disabled = true;
  try {
    const [membersSnapshot, sharesSnapshot, codeSnapshot] = await Promise.all([
      getDocs(collection(db, "sharedPlaylists", playlist.id, "members")),
      getDocs(collection(db, "sharedPlaylists", playlist.id, "shares")),
      getDoc(codeRef),
    ]);
    const deleteCount = membersSnapshot.size + sharesSnapshot.size + 1 + (codeSnapshot.exists() ? 1 : 0);
    if (deleteCount > 450) throw new Error("This playlist has too much history to delete here.");

    const batch = writeBatch(db);
    sharesSnapshot.docs.forEach((share) => batch.delete(share.ref));
    membersSnapshot.docs.forEach((member) => batch.delete(member.ref));
    if (codeSnapshot.exists()) batch.delete(codeRef);
    batch.delete(playlistRef);
    await batch.commit();

    state.memberships = state.memberships.filter((membership) => membership.id !== playlist.id);
    playlistSummaries.delete(playlist.id);
    playlistSummaryRequests.delete(playlist.id);
    syncMembershipMetadataSubscriptions();
    backToHome();
  } catch (error) {
    console.error(error);
    toast(error?.message || "Couldn’t delete that playlist. Try again.", "error");
  } finally {
    deletePlaylistButton.disabled = false;
  }
}

async function saveProfile(user, name) {
  const displayName = cleanText(name, 10);
  if (!displayName) throw new Error("Add the name you’d like to use.");
  await updateProfile(user, { displayName });
  await setDoc(doc(db, "profiles", user.uid), {
    uid: user.uid,
    displayName,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  state.user = user;
  state.profile = { displayName };
  updateAccountLabels();
  startMembershipListener();
  startCommunityListener();
  await showResolvedDestination();
  finishInitialRouteLoad();
  void offerInstalledPlaylistNotifications(user.uid);
}

async function activateUser(user) {
  state.routeRequest += 1;
  revealNavigation(navigationMotion);
  const pendingProfile = state.pendingInitialProfile;
  if (user && pendingProfile && (!pendingProfile.uid || pendingProfile.uid === user.uid)) {
    pendingProfile.uid = user.uid;
    return;
  }

  if (state.user && state.user.uid !== user?.uid) {
    closeAuthDialog(true);
    showHomePanel(null);
    createPlaylistForm.reset();
    joinPlaylistForm.reset();
    authForm.reset();
  }
  clearPlaylistSubscriptions();
  clearPlaylistDraft();
  clearMembershipSubscription();
  clearCommunitySubscription();
  closeSheet(signOutConfirmation, { immediate: true });
  closeSheet(accountDialog, { immediate: true });
  state.activePlaylist = null;
  state.shares = [];
  state.memberships = [];
  state.showContributedOnly = false;
  playlistSummaries.clear();
  playlistSummaryRequests.clear();
  playlistOwnerNameRequests.clear();
  state.user = user || null;
  state.profile = null;
  renderMasthead();
  renderHome();

  if (!user) {
    // Clear the previous account's screen before resolving a shared link.
    backToHome({ updateRoute: false, animate: false });
    startCommunityListener();
    await showResolvedDestination();
    finishInitialRouteLoad();
    return;
  }
  if (user.isAnonymous) {
    await signOut(auth).catch(() => undefined);
    return;
  }

  try {
    const profileSnapshot = await getDoc(doc(db, "profiles", user.uid));
    if (state.user?.uid !== user.uid) return;
    if (!profileSnapshot.exists()) {
      showAuth("profile");
      finishInitialRouteLoad();
      return;
    }
    state.profile = profileSnapshot.data();
    updateAccountLabels();
    startMembershipListener();
    startCommunityListener();
    await showResolvedDestination();
    finishInitialRouteLoad();
    void offerInstalledPlaylistNotifications(user.uid);
  } catch (error) {
    if (state.user?.uid !== user.uid) return;
    console.error(error);
    showAuth("profile");
    authStatus.textContent = "Your account couldn’t open. Try again.";
    finishInitialRouteLoad();
  }
}

function setAuthBusy(busy, method = "password") {
  passwordResetAttempt = null;
  authForgotPassword.disabled = busy;
  authSubmit.disabled = busy;
  authSwitch.disabled = busy;
  authGoogle.disabled = busy && method !== "google";
}

document.querySelectorAll("[data-open-auth]").forEach((button) => {
  button.addEventListener("click", openAuthPrompt);
});

authBack.addEventListener("click", dismissAuth);
authDialog.addEventListener("cancel", (event) => {
  event.preventDefault();
  dismissAuth();
});

authSwitch.addEventListener("click", () => {
  pendingGoogleLink = null;
  const mode = state.authMode === "signIn" ? "signUp" : "signIn";
  const entry = window.history.state?.resonanceAuth;
  if (entry) window.history.replaceState({ ...window.history.state, resonanceAuth: { ...entry, mode } }, "");
  showAuth(mode);
});

authForgotPassword.addEventListener("click", async () => {
  if (state.authMode !== "signIn" || !isSheetOpen(authDialog) || authForgotPassword.disabled) return;
  const email = authEmailInput.value.trim();
  if (!email || !authEmailInput.checkValidity()) {
    authStatus.textContent = "Enter your email address above to get a password reset link.";
    authEmailInput.focus();
    return;
  }

  const attempt = Symbol();
  passwordResetAttempt = attempt;
  authForgotPassword.disabled = true;
  authStatus.textContent = "Sending reset link…";
  let message = `If there’s an account for ${email}, check that inbox for a password reset link.`;
  try {
    await sendPasswordResetEmail(auth, email);
  } catch (error) {
    if (error.code !== "auth/user-not-found" && error.code !== "auth/user-disabled") {
      message = readableError(error, "Couldn’t send the reset link. Try again.");
    }
  } finally {
    if (attempt === passwordResetAttempt) {
      passwordResetAttempt = null;
      authForgotPassword.disabled = false;
      authStatus.textContent = message;
    }
  }
});

authGoogle.addEventListener("click", async () => {
  const attempt = Symbol();
  googleSignInAttempt = attempt;
  const pendingMessage = "Choose an account in the Google window. Select Continue with Google again to reopen it.";
  setAuthBusy(true, "google");
  pendingGoogleLink = null;
  authStatus.textContent = pendingMessage;
  try {
    // Start the popup in the tap event, including on Safari/Home Screen.
    await signInWithPopup(auth, googleProvider);
  } catch (error) {
    // The SDK cancels the previous popup when a new one opens.
    if (attempt !== googleSignInAttempt) return;
    const email = error.customData?.email;
    if (error.code === "auth/account-exists-with-different-credential" && email) {
      const credential = GoogleAuthProvider.credentialFromError(error);
      showAuth("signIn");
      authEmailInput.value = email;
      authPasswordInput.value = "";
      authPasswordInput.focus();
      if (credential) {
        pendingGoogleLink = { email: email.toLowerCase(), credential, confirmed: false };
        authStatus.textContent = "Sign in with your existing password to connect this Google account.";
      } else {
        authStatus.textContent = "An account already exists for this email. Sign in with your password.";
      }
    } else if (error.code !== "auth/popup-closed-by-user" && error.code !== "auth/cancelled-popup-request") {
      authStatus.textContent = readableError(error, "Couldn’t sign in with Google. Try again.");
    }
  } finally {
    if (attempt === googleSignInAttempt) {
      googleSignInAttempt = null;
      if (authStatus.textContent === pendingMessage) authStatus.textContent = "";
      setAuthBusy(false);
    }
  }
});

authForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  setAuthBusy(true);
  authStatus.textContent = "";
  try {
    await authPersistenceReady;
    if (state.authMode === "profile") {
      if (!state.user) throw new Error("Sign in first.");
      await saveProfile(state.user, authNameInput.value);
    } else if (state.authMode === "signIn") {
      const email = cleanText(authEmailInput.value, 120);
      if (pendingGoogleLink) pendingGoogleLink.confirmed = email.toLowerCase() === pendingGoogleLink.email;
      await signInWithEmailAndPassword(auth, email, authPasswordInput.value);
    } else {
      const displayName = cleanText(authNameInput.value, 10);
      if (!displayName) throw new Error("Add the name you’d like to use.");
      let createdUser = null;
      state.pendingInitialProfile = { displayName, uid: "" };
      try {
        const credential = await createUserWithEmailAndPassword(auth, cleanText(authEmailInput.value, 120), authPasswordInput.value);
        createdUser = credential.user;
        state.pendingInitialProfile.uid = createdUser.uid;
        await saveProfile(createdUser, displayName);
      } catch (error) {
        if (createdUser) {
          state.user = createdUser;
          state.profile = null;
          showAuth("profile");
          authNameInput.value = displayName;
        }
        throw error;
      } finally {
        state.pendingInitialProfile = null;
      }
    }
  } catch (error) {
    console.error(error);
    authStatus.textContent = readableError(error, error?.message || "Couldn’t continue. Try again.");
  } finally {
    setAuthBusy(false);
  }
});

async function handleSignOut() {
  const uid = auth.currentUser?.uid;
  if (!uid || !isSheetOpen(signOutConfirmation) || confirmSignOut.disabled) return;
  confirmSignOut.disabled = true;
  cancelSignOut.disabled = true;
  closeSignOutConfirmation.disabled = true;
  signOutStatus.textContent = "Signing out…";
  try {
    await clearPlaylistNotificationsOnSignOut();
    if (auth.currentUser?.uid !== uid) return;
    await signOut(auth);
    if (!auth.currentUser || auth.currentUser.uid === uid) setAccountDialogOpen(false);
  } catch (error) {
    console.error(error);
    if (auth.currentUser?.uid !== uid || !isSheetOpen(signOutConfirmation)) return;
    signOutStatus.textContent = "Couldn’t sign out. Try again.";
    confirmSignOut.disabled = false;
    cancelSignOut.disabled = false;
    closeSignOutConfirmation.disabled = false;
    confirmSignOut.focus({ preventScroll: true });
    void refreshPlaylistNotifications({ force: true });
  }
}

accountTrigger.addEventListener("click", () => setAccountDialogOpen(true));
closeAccountDialog.addEventListener("click", () => setAccountDialogOpen(false));
accountSignOut.addEventListener("click", () => setSignOutConfirmation(true));
cancelSignOut.addEventListener("click", () => setSignOutConfirmation(false));
closeSignOutConfirmation.addEventListener("click", () => setSignOutConfirmation(false));
confirmSignOut.addEventListener("click", handleSignOut);
signOutConfirmation.addEventListener("cancel", (event) => {
  if (confirmSignOut.disabled) event.preventDefault();
});
accountEditName.addEventListener("click", () => {
  accountStatus.textContent = "";
  setNameEditing(true);
});
accountChoosePicture.addEventListener("click", () => accountPictureFile.click());
accountPictureFile.addEventListener("change", async () => {
  const file = accountPictureFile.files[0];
  const user = auth.currentUser;
  if (!file || !user || !state.profile || accountChoosePicture.disabled) return;
  accountPictureFile.value = "";
  setAccountBusy(true);
  accountStatus.textContent = "Saving photo…";
  try {
    const photoURL = await prepareProfilePicture(file);
    if (auth.currentUser !== user) return;
    await setDoc(doc(db, "avatars", user.uid), { photoURL });
    if (auth.currentUser === user) accountStatus.textContent = "";
  } catch (error) {
    if (auth.currentUser !== user) return;
    const message = readableError(error, error?.message || "Couldn’t save your photo. Try again.");
    if (accountDialog.open) accountStatus.textContent = message;
    else toast(message, "error");
  } finally {
    if (auth.currentUser === user) setAccountBusy(false);
  }
});

accountForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const user = auth.currentUser;
  if (!user || !state.profile || accountNameInput.readOnly || accountSaveButton.disabled) return;
  setAccountBusy(true);
  accountStatus.textContent = "Saving name…";
  try {
    await updateAccountName(user, accountNameInput.value);
    if (auth.currentUser !== user) return;
    setNameEditing(false);
    accountStatus.textContent = "";
  } catch (error) {
    if (auth.currentUser !== user) return;
    const message = readableError(error, error?.message || "Couldn’t save your name. Try again.");
    if (accountDialog.open) accountStatus.textContent = message;
    else toast(message, "error");
  } finally {
    if (auth.currentUser === user) {
      setAccountBusy(false);
      if (accountDialog.open && accountNameInput.readOnly) accountEditName.focus();
    }
  }
});

function showHomePanel(panel) {
  const outgoing = !createPlaylistForm.hidden ? createPlaylistForm : !joinPlaylistForm.hidden ? joinPlaylistForm : null;
  const animate = !homeView.hidden && homePlaylistPanels.animate && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fromHeight = animate ? homePlaylistPanels.getBoundingClientRect().height : 0;
  homePanelMotion?.cancel();
  homePanelMotion = null;
  homePlaylistPanels.querySelector(".panel-exiting")?.classList.remove("panel-exiting");
  createPlaylistForm.hidden = panel !== "create";
  joinPlaylistForm.hidden = panel !== "join";
  createPlaylistForm.inert = createPlaylistForm.hidden;
  joinPlaylistForm.inert = joinPlaylistForm.hidden;
  showCreatePlaylist.setAttribute("aria-expanded", String(!createPlaylistForm.hidden));
  showJoinPlaylist.setAttribute("aria-expanded", String(!joinPlaylistForm.hidden));
  createPlaylistStatus.textContent = "";
  joinPlaylistStatus.textContent = "";

  if (!animate) return;
  const toHeight = homePlaylistPanels.getBoundingClientRect().height;
  if (fromHeight === toHeight) return;
  // Keep the outgoing surface visible as it recedes, but out of the layout
  // and tab order. A second click starts at the current interpolated height.
  if (outgoing?.hidden) outgoing.classList.add("panel-exiting");
  const motion = homePlaylistPanels.animate(
    [{ height: `${fromHeight}px` }, { height: `${toHeight}px` }],
    { duration: 260, easing: "cubic-bezier(.25,.7,.3,1)" }
  );
  homePanelMotion = motion;
  motion.onfinish = () => {
    if (homePanelMotion !== motion) return;
    outgoing?.classList.remove("panel-exiting");
    homePanelMotion = null;
  };
}

showCreatePlaylist.addEventListener("click", () => {
  showHomePanel(createPlaylistForm.hidden ? "create" : null);
});
showJoinPlaylist.addEventListener("click", () => {
  showHomePanel(joinPlaylistForm.hidden ? "join" : null);
});

function dismissHomePanel(form, opener) {
  if (playlistRouteCode()) {
    // An invite lookup may still be in flight when the visitor dismisses it.
    state.routeRequest += 1;
    clearPlaylistRoute({ replace: true });
  }
  showHomePanel(null);
  opener.focus({ preventScroll: true });
  form.reset();
}

closeCreatePlaylist.addEventListener("click", () => dismissHomePanel(createPlaylistForm, showCreatePlaylist));
closeJoinPlaylist.addEventListener("click", () => dismissHomePanel(joinPlaylistForm, showJoinPlaylist));

joinCodeInput.addEventListener("input", () => {
  joinCodeInput.value = joinCodeInput.value.replace(/\D/g, "").slice(0, 4);
});

createPlaylistForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!state.user || !state.profile) return;
  const name = cleanText(createPlaylistName.value, 60);
  if (!name) {
    createPlaylistStatus.textContent = "Give it a name first.";
    createPlaylistName.focus();
    return;
  }
  createPlaylistButton.disabled = true;
  createPlaylistStatus.textContent = "Making it…";
  try {
    const membership = await createSharedPlaylist(name, selectedPlaylistVisibility());
    createPlaylistForm.reset();
    showHomePanel(null);
    upsertMembership(membership);
    enterPlaylist(membership);
  } catch (error) {
    console.error(error);
    createPlaylistStatus.textContent = readableError(error, error?.message || "Couldn’t make that playlist.");
  } finally {
    createPlaylistButton.disabled = false;
  }
});

joinPlaylistForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!state.user || !state.profile) return;
  const code = cleanText(joinCodeInput.value, 4);
  if (!/^\d{4}$/.test(code)) {
    joinPlaylistStatus.textContent = "Enter all four digits.";
    joinCodeInput.focus();
    return;
  }
  joinPlaylistButton.disabled = true;
  joinPlaylistStatus.textContent = "Joining…";
  try {
    const membership = await joinSharedPlaylist(code);
    joinPlaylistForm.reset();
    showHomePanel(null);
    upsertMembership(membership);
    enterPlaylist(membership);
  } catch (error) {
    console.error(error);
    joinPlaylistStatus.textContent = readableError(error, error?.message || "Couldn’t join that playlist.");
  } finally {
    joinPlaylistButton.disabled = false;
  }
});

backToPlaylists.addEventListener("click", backToHome);

invitePeople.addEventListener("click", () => setInviteDialogOpen(true));
shareInviteLink.addEventListener("click", () => {
  void shareActiveInviteLink();
});
leavePlaylist.addEventListener("click", () => setLeavePlaylistDialogOpen(true));
closeInviteDialog.addEventListener("click", () => setInviteDialogOpen(false));
closeLeavePlaylistDialog.addEventListener("click", () => setLeavePlaylistDialogOpen(false));
cancelLeavePlaylist.addEventListener("click", () => setLeavePlaylistDialogOpen(false));
confirmLeavePlaylist.addEventListener("click", () => {
  setLeavePlaylistDialogOpen(false);
  void leaveActivePlaylist();
});
closeDeleteShareDialog.addEventListener("click", () => setDeleteShareDialogOpen(false));
cancelDeleteShare.addEventListener("click", () => setDeleteShareDialogOpen(false));
confirmDeleteShare.addEventListener("click", () => {
  const pendingDeletion = state.pendingShareDeletion;
  setDeleteShareDialogOpen(false);
  if (pendingDeletion) void deleteShare(pendingDeletion.share, pendingDeletion.button);
});
deleteShareDialog.addEventListener("close", () => {
  if (deleteShareDialog.open) return;
  state.pendingShareDeletion = null;
  const selection = state.selectedShareAction;
  if (!selection) return;
  state.selectedShareAction = null;
  const toggle = document.getElementById(`action-toggle-share-${selection.shareId}`);
  const article = toggle?.closest(".feed-item");
  if (!article) return;
  const remove = article.querySelector(".delete-share");
  const restoreFocus = document.activeElement === remove || document.activeElement === document.body;
  setShareActionsExpanded(article, false);
  if (restoreFocus) toggle.focus({ preventScroll: true });
});
openPlaylistSettings.addEventListener("click", () => setPlaylistSettingsOpen(true));
closePlaylistSettings.addEventListener("click", () => setPlaylistSettingsOpen(false));

renamePlaylistName.addEventListener("input", () => {
  if (appearanceDraft) refreshAppearancePreview();
});
for (const [input, key] of [[appearanceTopHue, "topHue"], [appearanceBottomHue, "bottomHue"]]) {
  input.addEventListener("input", () => {
    if (!appearanceDraft) return;
    appearanceDraft[key] = input.valueAsNumber;
    appearanceEdited = true;
    refreshAppearancePreview();
  });
}
syncDancerPositions();
wideDancerLayout.addEventListener("change", syncDancerPositions);
appearanceDancerSlot.addEventListener("change", refreshAppearancePreview);
appearanceDancerChoices.addEventListener("change", (event) => {
  if (!appearanceDraft || !event.target.matches('input[name="appearance-dancer"]')) return;
  const slot = Number(appearanceDancerSlot.value);
  const dancer = Number(event.target.value);
  const otherSlot = appearanceDraft.dancers.indexOf(dancer);
  if (otherSlot >= 0) appearanceDraft.dancers[otherSlot] = appearanceDraft.dancers[slot];
  appearanceDraft.dancers[slot] = dancer;
  appearanceEdited = true;
  refreshAppearancePreview();
});

renamePlaylistForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  renamePlaylistButton.disabled = true;
  renamePlaylistStatus.textContent = "";
  try {
    const name = renamePlaylistName.value.trim();
    await renameActivePlaylist(name === renamePlaylistName.defaultValue ? null : name, appearanceEdited ? appearanceDraft : null);
    setPlaylistSettingsOpen(false);
  } catch (error) {
    console.error(error);
    renamePlaylistStatus.textContent = readableError(error, error?.message || "Couldn’t save your changes.");
  } finally {
    renamePlaylistButton.disabled = false;
  }
});

deletePlaylistButton.addEventListener("click", () => {
  setDeletePlaylistDialogOpen(true);
});
closeDeletePlaylistDialog.addEventListener("click", () => setDeletePlaylistDialogOpen(false));
cancelDeletePlaylist.addEventListener("click", () => setDeletePlaylistDialogOpen(false));
confirmDeletePlaylist.addEventListener("click", () => {
  closeSheet(playlistSettingsDialog, { immediate: true });
  setDeletePlaylistDialogOpen(false);
  void deleteActivePlaylist();
});

joinPublicPlaylistButton.addEventListener("click", openAuthPrompt);

window.addEventListener("popstate", () => {
  const sameRoute = currentRouteURL === window.location.href;
  currentRouteURL = window.location.href;
  closeAuthDialog(!sameRoute);
  // A signed-in visitor can revisit an old auth history entry with Forward.
  if (state.user && window.history.state?.resonanceAuth) {
    const { resonanceAuth, ...otherState } = window.history.state;
    window.history.replaceState(otherState, "");
  }
  if (sameRoute) restoreGuestAuth();
  else void showResolvedDestination();
});

void authPersistenceReady.finally(() => {
  authGoogle.disabled = false;
  onAuthStateChanged(auth, async (user) => {
    if (user && pendingGoogleLink) {
      const pending = pendingGoogleLink;
      pendingGoogleLink = null;
      if (pending.confirmed && user.email?.toLowerCase() === pending.email) {
        try {
          await linkWithCredential(user, pending.credential);
        } catch {
          toast("You’re signed in. Google couldn’t be connected this time.", "error");
        }
        if (auth.currentUser?.uid !== user.uid) return;
      }
    }
    watchAccountPhoto(user);
    setPlaylistNotificationAccount(user);
    void activateUser(user);
  });
});
