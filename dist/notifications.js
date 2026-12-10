import { auth, db, deleteDoc, doc, getDoc, serverTimestamp, setDoc } from "./firebase.js?v=20261210-profile";
import { closeSheet, isSheetOpen, openSheet } from "./sheets.js?v=20261210-sheet-dismiss";

const button = document.querySelector("#playlist-push-button");
const retryButton = document.querySelector("#playlist-push-retry");
const skeleton = document.querySelector("#playlist-push-skeleton");
const status = document.querySelector("#playlist-push-status");
const invitation = document.querySelector("#push-invitation");
const invitationCopy = document.querySelector("#push-invitation-copy");
const invitationEnable = document.querySelector("#push-invitation-enable");
const invitationDismiss = document.querySelector("#push-invitation-dismiss");
const scope = new URL("./", import.meta.url).href;
const ownerUrl = new URL(".push-owner", scope).href;
const invitationUrl = new URL(".push-invitation-seen", scope).href;
const cacheName = "resonance-push-device-v1";
const notificationStateMaxAge = 5 * 60 * 1000;
let device = null;
let transition = Promise.resolve();

function unavailableMessage() {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent)
    || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const installed = navigator.standalone || matchMedia("(display-mode: standalone)").matches
    || matchMedia("(display-mode: fullscreen)").matches;
  if (ios && !installed) {
    return "On iPhone or iPad, use Share → Add to Home Screen, then open Resonance from its icon.";
  }
  if (!window.isSecureContext || !("serviceWorker" in navigator) || !("Notification" in window)
    || !("PushManager" in window) || !("caches" in window)) {
    return "This browser doesn’t support playlist notifications. On iPhone or iPad, use iOS 16.4 or later.";
  }
  return "";
}

function display(session, action, message) {
  if (session !== device) return;
  session.action = action;
  const isOn = action === "disable" || action === "disabling";
  const changing = action === "enabling" || action === "disabling";
  const unavailable = action === "unavailable";
  skeleton.hidden = action !== "loading";
  retryButton.hidden = action !== "retry";
  button.hidden = !(isOn || changing || action === "enable" || unavailable);
  button.disabled = button.hidden || unavailable;
  button.setAttribute("aria-disabled", String(button.disabled || changing));
  button.setAttribute("aria-busy", String(changing));
  button.setAttribute("aria-checked", String(isOn));
  button.title = unavailable ? "Notifications unavailable" : isOn ? "Turn off notifications" : "Turn on notifications";
  status.textContent = message;
}

function withTimeout(operation, ms = 15000) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error("Timed out waiting for playlist notifications.")), ms);
  });
  return Promise.race([operation, timeout]).finally(() => clearTimeout(timer));
}

function isCurrent(session) {
  return device === session && session.uid === auth.currentUser?.uid;
}

async function getOwner() {
  const cache = await caches.open(cacheName);
  const response = await cache.match(ownerUrl);
  return response ? response.json() : null;
}

async function installedRegistration() {
  const registration = await navigator.serviceWorker.getRegistration(scope);
  return registration?.scope === scope ? registration : null;
}

async function clearOtherNotificationOwner(session) {
  if (device !== session || unavailableMessage()) return;
  const owner = await getOwner();
  if (device === session && owner && owner.uid !== session.uid) {
    await forgetDevice(owner, await installedRegistration());
  }
}

async function prepareWorker() {
  const registration = await navigator.serviceWorker.register(new URL("service-worker.js", scope), { scope });
  if (!registration.active) {
    // serviceWorker.ready could belong to a different app on the same origin.
    const worker = registration.installing || registration.waiting;
    if (!worker) throw new Error("Push worker unavailable.");
    await withTimeout(new Promise((resolve, reject) => {
      const changed = () => {
        if (worker.state !== "activated" && worker.state !== "redundant") return;
        worker.removeEventListener("statechange", changed);
        if (worker.state === "activated") resolve();
        else reject(new Error("Push worker installation failed."));
      };
      worker.addEventListener("statechange", changed);
      changed();
    }));
  }
  if (!registration.pushManager) throw new Error("Push manager unavailable.");
  return registration;
}

function subscriptionRef(uid, id) {
  return doc(db, "profiles", uid, "pushSubscriptions", id);
}

async function forgetDevice(owner, registration) {
  // Remove local authorization first, including while offline. The worker checks
  // this before showing any names or song details from an already queued push.
  const cache = await caches.open(cacheName);
  await cache.delete(ownerUrl);
  const subscription = await registration?.pushManager?.getSubscription();
  const closeNotifications = registration?.getNotifications?.().then((messages) => {
    messages.forEach((message) => message.close());
  });
  const canDeleteRecord = owner?.uid === auth.currentUser?.uid && Boolean(owner?.id);
  const removeRecord = canDeleteRecord
    ? withTimeout(deleteDoc(subscriptionRef(owner.uid, owner.id)), 4000)
    : Promise.resolve();
  const [revoked, removed] = await Promise.allSettled([
    subscription ? withTimeout(subscription.unsubscribe()) : Promise.resolve(true),
    removeRecord,
    closeNotifications,
  ]);
  // A browser-revoked endpoint cannot receive pushes. If the app couldn't reach
  // Firestore, the sender removes that expired endpoint on its next delivery.
  if (revoked.status === "rejected" && (!canDeleteRecord || removed.status === "rejected")) {
    throw revoked.reason;
  }
}

async function loadKey() {
  const { getFunctions, httpsCallable } = await import("https://www.gstatic.com/firebasejs/11.4.0/firebase-functions.js");
  const getKey = httpsCallable(getFunctions(auth.app, "us-central1"), "getPlaylistPushKey", { timeout: 12000 });
  const { data } = await getKey();
  const key = Uint8Array.from(atob(data.publicKey.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
  if (key.length !== 65 || key[0] !== 4) throw new Error("Invalid notification server key.");
  return key;
}

async function subscriptionId(endpoint) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(endpoint));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function saveSubscription(session, subscription, id) {
  const { endpoint, keys } = subscription.toJSON();
  if (!isCurrent(session)) return;
  await withTimeout(setDoc(subscriptionRef(session.uid, id), {
    endpoint, keys: { auth: keys.auth, p256dh: keys.p256dh }, updatedAt: serverTimestamp(),
  }));
  if (!isCurrent(session)) return;
  const cache = await caches.open(cacheName);
  await cache.put(ownerUrl, new Response(JSON.stringify({ uid: session.uid, id })));
}

const onMessage = "New songs in private playlists and likes on your songs and notes.";

function reportError(session) {
  if (!isCurrent(session)) return;
  if (window.Notification?.permission === "denied") {
    session.permission = "denied";
    display(session, "unavailable", "Notifications are blocked. Allow them in your device or browser settings, then reopen your profile.");
  } else {
    display(session, "retry", "Couldn’t finish notification setup. Check your connection and try again.");
  }
}

async function prepare(session) {
  const permission = window.Notification?.permission;
  const samePermission = session.permission === permission;
  session.permission = permission;
  const unavailable = unavailableMessage();
  if (unavailable) return display(session, "unavailable", unavailable);
  if (samePermission && ["enable", "disable"].includes(session.action)) {
    // Keep the last confirmed switch in place while checking it again.
    button.setAttribute("aria-busy", "true");
    button.setAttribute("aria-disabled", "true");
  } else {
    display(session, "loading", "Checking notifications on this device…");
  }
  await transition;
  await clearOtherNotificationOwner(session);
  if (!isCurrent(session)) return;
  const registration = await withTimeout(prepareWorker());
  const [owner, subscription] = await Promise.all([getOwner(), registration.pushManager.getSubscription()]);
  if (!isCurrent(session)) return;
  if (Notification.permission === "denied") {
    if (owner || subscription) await forgetDevice(owner, registration);
    return reportError(session);
  }

  let key;
  try {
    key = await withTimeout(loadKey());
  } catch {
    const action = owner?.uid === session.uid && subscription && Notification.permission === "granted" ? "disable" : "retry";
    display(session, action, "The notification server is unavailable. Try again later.");
    return;
  }
  if (!isCurrent(session)) return;
  session.key = key;
  session.registration = registration;
  const previousKey = subscription?.options?.applicationServerKey;
  const sameKey = !previousKey || (previousKey.byteLength === key.length
    && new Uint8Array(previousKey).every((byte, i) => byte === key[i]));

  if (subscription && owner?.uid === session.uid && sameKey && Notification.permission === "granted") {
    const id = await subscriptionId(subscription.endpoint);
    const record = await withTimeout(getDoc(subscriptionRef(session.uid, id))).catch(() => null);
    if (!isCurrent(session)) return;
    if (!record || record.metadata.fromCache) {
      display(session, "disable", "This device is registered, but Resonance couldn’t check its subscription with the server.");
      return;
    }
    if (!record.exists() || owner.id !== id) await saveSubscription(session, subscription, id);
    if (owner.id !== id) await withTimeout(deleteDoc(subscriptionRef(session.uid, owner.id)));
    display(session, "disable", onMessage);
    return;
  }
  if (owner || subscription) await forgetDevice(owner, registration);
  display(session, "enable", "Get alerts for new songs in private playlists and likes on your songs and notes.");
}

function run(session, operation) {
  if (session.pending) return session.pending;
  session.pending = operation().catch(() => reportError(session)).finally(() => {
    session.pending = null;
    session.checkedAt = Date.now();
  });
  return session.pending;
}

export function refreshPlaylistNotifications({ force = false } = {}) {
  const session = device;
  if (!session?.uid || !isCurrent(session)) return;
  if (session.pending) return session.pending;
  if (!force && session.permission === window.Notification?.permission &&
      Date.now() - session.checkedAt < notificationStateMaxAge) return;
  return run(session, () => prepare(session));
}

export async function offerInstalledPlaylistNotifications(uid) {
  const session = device;
  if (!session?.uid || session.uid !== uid || !isCurrent(session) || session.invitationChecked) return;
  // A browser tab can enter fullscreen. Only the installed app gets this invitation.
  const installed = navigator.standalone === true || matchMedia("(display-mode: standalone)").matches
    || matchMedia("(display-mode: window-controls-overlay)").matches;
  if (!installed || unavailableMessage() || Notification.permission !== "default") return;
  session.invitationChecked = true;
  try {
    const cache = await caches.open(cacheName);
    if (await cache.match(invitationUrl)) return;
    if (!isCurrent(session)) return;
    await refreshPlaylistNotifications();
    const canShow = () => isCurrent(session) && session.action === "enable" &&
      Notification.permission === "default" && !document.hidden && !document.querySelector("dialog[open]");
    if (!canShow()) return;
    // Persist before presenting so dismissing, pressing Escape, or closing the
    // app immediately never causes another invitation on the next launch.
    await cache.put(invitationUrl, new Response("seen"));
    if (canShow()) openSheet(invitation);
  } catch {
    // If the installation can't retain a decision, the Profile control remains available.
  }
}

export function setPlaylistNotificationAccount(user) {
  const uid = user && !user.isAnonymous ? user.uid : null;
  if (device?.uid === uid) return;
  const previous = device;
  closeSheet(invitation, { immediate: true });
  const session = { uid };
  device = session;
  display(session, "", "");
  // Wait for an old account's writes before revoking its endpoint. This also
  // covers sign-outs received from another tab and restored browser sessions.
  transition = Promise.allSettled([transition, previous?.pending]).then(() => {
    if (!uid) return clearOtherNotificationOwner(session);
  });
  void transition.catch(() => {});
  // Start discovery alongside the rest of the signed-in page. Signed-in
  // cleanup runs within prepare() so temporary storage errors can be retried.
  if (uid) void refreshPlaylistNotifications();
}

export async function clearPlaylistNotificationsOnSignOut() {
  const session = device;
  if (!session?.uid || unavailableMessage()) return;
  await Promise.allSettled([transition, session.pending]);
  const registration = await installedRegistration();
  if (!registration) return;
  // Storage policies can block CacheStorage even when the API is present.
  // An unused device must still be able to sign out in that case.
  const owner = await getOwner().catch(() => null);
  if (owner?.uid === session.uid) {
    await forgetDevice(owner, registration);
  } else if (!owner) {
    const subscription = await registration.pushManager?.getSubscription();
    if (subscription) await withTimeout(subscription.unsubscribe());
  }
}

function enableNotifications(session) {
  // Start subscribe directly inside the tap. On iOS, awaiting worker readiness
  // or a request to Firebase first can lose the gesture needed for the prompt.
  return run(session, async () => {
    const subscriptionRequest = session.registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: session.key,
    });
    display(session, "enabling", "Waiting for this device…");
    const subscription = await subscriptionRequest;
    const id = await subscriptionId(subscription.endpoint);
    await saveSubscription(session, subscription, id);
    if (isCurrent(session)) {
      session.permission = Notification.permission;
      display(session, "disable", onMessage);
    }
  });
}

button.addEventListener("click", () => {
  const session = device;
  if (!session || !isCurrent(session) || session.pending) return;
  const action = session.action;
  if (action === "enable") return void enableNotifications(session);
  if (action === "disable") {
    void run(session, async () => {
      display(session, "disabling", "Turning off notifications…");
      await forgetDevice(await getOwner(), await installedRegistration());
      display(session, session.key ? "enable" : "retry", "Off for this device.");
    });
  }
});

retryButton.addEventListener("click", () => {
  if (device?.action === "retry") void refreshPlaylistNotifications({ force: true });
});

invitationDismiss.addEventListener("click", () => closeSheet(invitation));
document.querySelector("#close-push-invitation").addEventListener("click", () => closeSheet(invitation));
invitationEnable.addEventListener("click", async () => {
  const session = device;
  if (!session || !isCurrent(session) || session.action !== "enable" || session.pending) return;
  const enrollment = enableNotifications(session);
  invitationEnable.hidden = true;
  invitationDismiss.textContent = "Close";
  invitationCopy.textContent = "Waiting for this device…";
  await enrollment;
  if (!isSheetOpen(invitation) || !isCurrent(session)) return;
  invitationCopy.textContent = session.action === "retry"
    ? "Couldn’t finish notification setup. Open your profile to try again."
    : status.textContent;
  invitationDismiss.textContent = "Done";
  invitationDismiss.focus();
});
