const appUrl = new URL("./", self.registration.scope);
const indexUrl = new URL("index.html", appUrl);
const ownerUrl = new URL(".push-owner", appUrl).href;

self.addEventListener("install", (event) => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

async function isCurrentRecipient(recipientUid) {
  if (typeof recipientUid !== "string" || !recipientUid) return false;
  try {
    const cache = await caches.open("resonance-push-device-v1");
    const response = await cache.match(ownerUrl);
    return Boolean(response && (await response.json()).uid === recipientUid);
  } catch {
    return false;
  }
}

function isDocumentId(value) {
  return typeof value === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(value);
}

function isBubbleKey(value) {
  return typeof value === "string" && /^(note|[0-9]|1[01])$/.test(value);
}

async function showPlaylistNotification(event) {
  let payload;
  try {
    payload = event.data?.json();
  } catch {
    // A push without a usable payload must still produce a visible alert.
  }

  let title = "Resonance";
  const options = {
    body: "Open Resonance to check your playlists.",
    icon: new URL("assets/disco-ball-icon.png?v=4", appUrl).href,
  };
  if (await isCurrentRecipient(payload?.recipientUid)) {
    const { playlistId, shareId, recipientUid } = payload;
    if (typeof payload.title === "string" && payload.title) title = payload.title;
    if (typeof payload.body === "string" && payload.body) options.body = payload.body;
    if (isDocumentId(playlistId) && isDocumentId(shareId)) {
      options.data = { playlistId, shareId, recipientUid };
      options.tag = JSON.stringify([playlistId, shareId]);
      if (isBubbleKey(payload.bubbleKey) && typeof payload.reactionId === "string" &&
          /^[a-f0-9]{64}$/.test(payload.reactionId)) {
        options.data.bubbleKey = payload.bubbleKey;
        options.tag = `reaction:${payload.reactionId}`;
      }
    }
  }
  await self.registration.showNotification(title, options);
}

self.addEventListener("push", (event) => event.waitUntil(showPlaylistNotification(event)));

function isAppWindow(client) {
  const url = new URL(client.url);
  return url.origin === appUrl.origin &&
    (url.pathname === appUrl.pathname || url.pathname === indexUrl.pathname);
}

async function openPlaylistNotification(data) {
  const target = new URL(appUrl);
  if (isDocumentId(data?.playlistId) && isDocumentId(data?.shareId) &&
      await isCurrentRecipient(data.recipientUid)) {
    target.searchParams.set("listenPlaylist", data.playlistId);
    target.searchParams.set("listenShare", data.shareId);
    if (isBubbleKey(data.bubbleKey)) target.searchParams.set("listenBubble", data.bubbleKey);
  }

  const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  const existing = windows.find(isAppWindow);
  if (existing) {
    try {
      // A second reaction to the same bubble must bring it back into view,
      // even if this window still has the earlier notification's URL.
      const sameDestination = existing.url === target.href && !target.searchParams.has("listenBubble");
      const client = sameDestination ? existing : await existing.navigate(target.href);
      if (client) {
        await client.focus();
        return;
      }
    } catch {
      // An iOS Home Screen window can appear in matchAll before it is ready.
    }
  }
  await self.clients.openWindow(target.href);
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(openPlaylistNotification(event.notification.data));
});
