const { createHash, ECDH } = require("node:crypto");
const { initializeApp, getApps } = require("firebase-admin/app");
const { FieldValue, getFirestore } = require("firebase-admin/firestore");
const { onDocumentCreated, onDocumentDeleted } = require("firebase-functions/v2/firestore");
const { HttpsError, onCall, onRequest } = require("firebase-functions/v2/https");
const webpush = require("web-push");

if (!getApps().length) initializeApp();

const APP_URL = "https://stepzach.github.io/music/";
const SHARE_URL = "https://resonance-1bf87.web.app/share";
const ICON_URL = "https://stepzach.github.io/music/assets/disco-ball-icon.png?v=3";
const SITE_TITLE = "Resonance";
const SITE_DESCRIPTION = "Shared playlists for the people you love.";

function cleanText(value, maxLength = 60) {
  const source = Array.isArray(value) ? value[0] : value;
  return String(source || "")
    .normalize("NFKC")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

function playlistCode(value) {
  const code = cleanText(value, 4);
  return /^\d{4}$/.test(code) ? code : "";
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#39;",
  })[character]);
}

function appLink(code) {
  const url = new URL(APP_URL);
  if (code) url.searchParams.set("playlist", code);
  return url.toString();
}

function previewLink(code, name) {
  const url = new URL(SHARE_URL);
  if (code) url.searchParams.set("playlist", code);
  if (name) url.searchParams.set("name", name);
  return url.toString();
}

function previewDocument({ title, description, previewUrl, targetUrl }) {
  const escapedTitle = escapeHtml(title);
  const escapedDescription = escapeHtml(description);
  const escapedPreviewUrl = escapeHtml(previewUrl);
  const escapedTargetUrl = escapeHtml(targetUrl);
  const redirect = JSON.stringify(targetUrl).replace(/</g, "\\u003c");

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex, nofollow, noarchive, nosnippet" />
    <title>${escapedTitle}</title>
    <meta name="description" content="${escapedDescription}" />
    <meta property="og:title" content="${escapedTitle}" />
    <meta property="og:description" content="${escapedDescription}" />
    <meta property="og:type" content="website" />
    <meta property="og:url" content="${escapedPreviewUrl}" />
    <meta property="og:image" content="${ICON_URL}" />
    <meta property="og:image:alt" content="Resonance disco ball" />
    <meta name="twitter:card" content="summary" />
    <meta name="twitter:title" content="${escapedTitle}" />
    <meta name="twitter:description" content="${escapedDescription}" />
    <meta name="twitter:image" content="${ICON_URL}" />
    <script>window.location.replace(${redirect});</script>
  </head>
  <body>
    <a href="${escapedTargetUrl}">Open Resonance</a>
  </body>
</html>`;
}

exports.sharePreview = onRequest(
  {
    region: "us-central1",
    invoker: "public",
    maxInstances: 3,
  },
  (request, response) => {
    if (!["GET", "HEAD"].includes(request.method)) {
      response.set("Allow", "GET, HEAD").status(405).send("Method not allowed");
      return;
    }

    const code = playlistCode(request.query.playlist);
    // The intentionally shared link supplies the title. This function never
    // looks up four-digit invite codes, so playlist names cannot be guessed.
    const name = code ? cleanText(request.query.name) : "";
    const title = name ? `${name} · ${SITE_TITLE}` : SITE_TITLE;
    const description = name
      ? `Open ${name} on ${SITE_TITLE}.`
      : SITE_DESCRIPTION;
    const previewUrl = previewLink(code, name);
    const targetUrl = appLink(code);

    response.set({
      "Cache-Control": "private, no-store",
      "Content-Type": "text/html; charset=utf-8",
      "X-Robots-Tag": "noindex, nofollow, noarchive, nosnippet",
    });

    if (request.method === "HEAD") {
      response.status(200).end();
      return;
    }

    response.status(200).send(previewDocument({ title, description, previewUrl, targetUrl }));
  }
);

function validDocumentId(value) {
  return typeof value === "string" && value.length > 0 && value.length <= 128 &&
    !/[\/\u0000-\u001f\u007f]/.test(value) && value !== "." && value !== ".." &&
    !/^__.*__$/.test(value);
}

function publicPhotoURL(value) {
  if (typeof value !== "string" || !value || value.length > 32768) return null;
  if (/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(value)) return value;
  if (value.length > 2048) return null;
  try {
    const url = new URL(value);
    if (url.protocol === "https:" && !url.username && !url.password && !url.port &&
        (url.hostname === "googleusercontent.com" || url.hostname.endsWith(".googleusercontent.com") ||
         url.hostname === "lh3.google.com")) return url.href;
  } catch {
    // Older records may contain an invalid URL.
  }
  return null;
}

exports.publicPlaylistAvatar = onRequest({
  region: "us-central1",
  invoker: "public",
  cors: true,
  maxInstances: 3,
}, async (request, response) => {
  response.set("Cache-Control", "no-store");
  if (request.method !== "GET") {
    response.set("Allow", "GET").status(405).end();
    return;
  }
  const { playlistId, shareId } = request.query;
  if (!validDocumentId(playlistId) || (shareId !== undefined && !validDocumentId(shareId))) {
    response.status(400).json({ error: "Invalid playlist or share ID." });
    return;
  }
  try {
    const db = getFirestore();
    const playlistRef = db.collection("sharedPlaylists").doc(playlistId);
    // Derive the account from a public credit at the same snapshot as its
    // photo. Callers never provide an arbitrary account ID for lookup.
    const result = await db.runTransaction(async (transaction) => {
      const playlist = await transaction.get(playlistRef);
      if (!playlist.exists || playlist.get("visibility") !== "public") return null;
      let uid = playlist.get("ownerUid");
      if (shareId !== undefined) {
        const share = await transaction.get(playlistRef.collection("shares").doc(shareId));
        if (!share.exists) return null;
        uid = share.get("senderUid");
      }
      if (!validDocumentId(uid)) return { photoURL: null };
      const avatar = await transaction.get(db.collection("avatars").doc(uid));
      return { photoURL: publicPhotoURL(avatar.get("photoURL")) };
    }, { readOnly: true });
    if (!result) {
      response.status(404).json({ error: "Public playlist or share unavailable." });
      return;
    }
    response.json(result);
  } catch (error) {
    console.error("Could not read a public playlist avatar.", error?.code);
    response.status(503).json({ error: "Avatar unavailable." });
  }
});

const DELIVERY_WINDOW_MS = 24 * 60 * 60 * 1000;
const SEND_LEASE_MS = 90 * 1000;

// Concurrent cold starts must return the same key, including after a redeploy.
// This document has no client access. Only the public part leaves the server.
let pushKeysPromise;
function getPushKeys() {
  if (!pushKeysPromise) {
    const db = getFirestore();
    const ref = db.collection("_playlistPushConfig").doc("vapid");
    pushKeysPromise = db.runTransaction(async (tx) => {
      const snapshot = await tx.get(ref);
      if (snapshot.exists) return snapshot.data();
      const keys = webpush.generateVAPIDKeys();
      tx.create(ref, keys);
      return keys;
    }).catch((error) => {
      pushKeysPromise = undefined;
      throw error;
    });
  }
  return pushKeysPromise;
}

exports.getPlaylistPushKey = onCall({
  region: "us-central1",
  invoker: "public",
  maxInstances: 5,
}, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Sign in to enable playlist alerts.");
  const { publicKey } = await getPushKeys();
  return { publicKey };
});

function digest(value) {
  return createHash("sha256").update(value).digest("hex");
}

function validSubscription(device) {
  const { endpoint, keys } = device.data();
  // Legacy rows have flat keys and used a different application-server key.
  if (typeof endpoint !== "string" || endpoint.length > 4096 || digest(endpoint) !== device.id ||
      !/^[A-Za-z0-9_-]{87}$/.test(keys?.p256dh) || !/^[A-Za-z0-9_-]{22}$/.test(keys?.auth)) return false;
  try {
    const url = new URL(endpoint);
    if (url.href !== endpoint || url.protocol !== "https:" || url.port || url.username ||
        url.password || url.hash || url.pathname.length < 2) return false;
    const trustedHost = url.hostname === "fcm.googleapis.com" ||
      [".push.apple.com", ".push.services.mozilla.com", ".notify.windows.com"].some(suffix => url.hostname.endsWith(suffix));
    if (!trustedHost) return false;
    const key = Buffer.from(keys.p256dh, "base64url");
    return key[0] === 4 && ECDH.convertKey(key, "prime256v1").length === 65;
  } catch {
    return false;
  }
}

// This ledger holds only recent event hashes, in one admin-only document per
// device. An individual provider failure can be retried without resending the
// successful devices. Topic and notification tag also cover a crash after the
// provider accepts a message and before the receipt is saved.
async function claimDevice(db, deviceRef, memberRef, eventKey, createdAt, allowPublicReader) {
  const ledger = db.collection("_playlistPushDeliveries").doc(deviceRef.id);
  return db.runTransaction(async (tx) => {
    const [device, member, receipts] = await tx.getAll(deviceRef, memberRef, ledger);
    if (!device.exists || device.createTime.toMillis() > createdAt || !validSubscription(device)) return null;
    const wasMember = member.exists && member.get("userId") === member.id &&
      member.get("joinedAt")?.toMillis() <= createdAt;
    if (!wasMember) {
      if (!allowPublicReader) return null;
      // Authors can still see and receive reactions to their public shares after leaving.
      const playlist = await tx.get(memberRef.parent.parent);
      if (!playlist.exists || playlist.get("visibility") !== "public" || playlist.createTime.toMillis() > createdAt) return null;
    }
    const now = Date.now();
    const entries = receipts.data()?.entries || {};
    const entry = entries[eventKey];
    if (entry?.sentUntil > now) return null;
    if (entry?.leaseUntil > now) throw new Error("Delivery already in progress");
    const active = Object.fromEntries(Object.entries(entries).filter(([, value]) =>
      (value.sentUntil || value.leaseUntil) > now));
    active[eventKey] = { leaseUntil: now + SEND_LEASE_MS };
    tx.set(ledger, { entries: active });
    return { device, ledger };
  });
}

async function deliverToDevice(db, deviceRef, memberRef, eventKey, createdAt, payload, vapidDetails, allowPublicReader) {
  const claim = await claimDevice(db, deviceRef, memberRef, eventKey, createdAt, allowPublicReader);
  if (!claim) return;
  const { device, ledger } = claim;
  const entryPath = `entries.${eventKey}`;
  const { endpoint, keys } = device.data();
  try {
    await webpush.sendNotification({ endpoint, keys }, payload, {
      vapidDetails,
      TTL: Math.max(0, Math.floor((createdAt + DELIVERY_WINDOW_MS - Date.now()) / 1000)),
      urgency: "high",
      topic: eventKey.slice(0, 32),
      timeout: 12000,
    });
  } catch (error) {
    if (error.statusCode !== 404 && error.statusCode !== 410) {
      await ledger.update({ [entryPath]: FieldValue.delete() });
      // Provider errors may include the secret endpoint. Log only a status.
      throw new Error(`Push transport failed (${error.statusCode || "network"})`);
    }
    // Avoid deleting a newly refreshed registration while a send was in flight.
    try {
      await device.ref.delete({ lastUpdateTime: device.updateTime });
    } catch (deleteError) {
      if (deleteError.code !== 5 && deleteError.code !== 9) throw deleteError;
    }
  }
  await ledger.update({ [entryPath]: { sentUntil: createdAt + DELIVERY_WINDOW_MS } });
}

async function forEachBatch(items, fn) {
  let firstError;
  for (let i = 0; i < items.length; i += 8) {
    const results = await Promise.allSettled(items.slice(i, i + 8).map(fn));
    firstError ||= results.find((result) => result.status === "rejected")?.reason;
  }
  if (firstError) throw firstError;
}

async function notifyRecipient(memberRef, eventKey, createdAt, message, allowPublicReader = false) {
  const db = memberRef.firestore;
  const devices = await db.collection("profiles").doc(memberRef.id).collection("pushSubscriptions").get();
  const enrolled = devices.docs.filter(validSubscription);
  if (!enrolled.length) return;
  const { publicKey, privateKey } = await getPushKeys();
  const vapid = { subject: APP_URL, publicKey, privateKey };
  const payload = JSON.stringify({ ...message, recipientUid: memberRef.id });
  await forEachBatch(enrolled, device =>
    deliverToDevice(db, device.ref, memberRef, eventKey, createdAt, payload, vapid, allowPublicReader));
}

// Firestore doesn't cascade deletes. Share and playlist events may overlap,
// retry, or arrive after someone has re-created a document at the same path.
async function cleanupDeletedLikes(event) {
  if (!event.data) return;
  const deletedRef = event.data.ref;
  const { shareId } = event.params;
  const playlistRef = shareId ? deletedRef.parent.parent : deletedRef;
  const likes = playlistRef.collection("likes");
  const matchingLikes = shareId ? likes.where("shareId", "==", shareId) : likes;
  const pageSize = 100;
  const query = matchingLikes.select().limit(pageSize);
  let cursor = null;
  do {
    cursor = await deletedRef.firestore.runTransaction(async transaction => {
      const [parent, page] = await Promise.all([
        transaction.get(deletedRef),
        transaction.get(cursor ? query.startAfter(cursor) : query),
      ]);
      for (const like of page.docs) {
        if (!parent.exists || like.createTime < parent.createTime) transaction.delete(like.ref);
      }
      return page.size === pageSize ? page.docs[page.size - 1] : null;
    });
  } while (cursor);
}

const likeCleanupOptions = { region: "europe-west1", retry: true, timeoutSeconds: 300, maxInstances: 3 };
exports.cleanupDeletedShareLikes = onDocumentDeleted({
  ...likeCleanupOptions, document: "sharedPlaylists/{playlistId}/shares/{shareId}",
}, cleanupDeletedLikes);
exports.cleanupDeletedPlaylistLikes = onDocumentDeleted({
  ...likeCleanupOptions, document: "sharedPlaylists/{playlistId}",
}, cleanupDeletedLikes);

exports.notifyPrivatePlaylistShare = onDocumentCreated({
  document: "sharedPlaylists/{playlistId}/shares/{shareId}",
  region: "europe-west1",
  retry: true,
  timeoutSeconds: 300,
  maxInstances: 5,
}, async (event) => {
  if (!event.data) return;
  const createdAt = event.data.createTime.toMillis();
  if (Date.now() >= createdAt + DELIVERY_WINDOW_MS) return;

  const { playlistId, shareId } = event.params;
  const db = getFirestore();
  const playlistRef = event.data.ref.parent.parent;
  const [playlist, share] = await db.getAll(playlistRef, event.data.ref);
  if (!playlist.exists || !share.exists || !share.createTime.isEqual(event.data.createTime) ||
      ![undefined, "private"].includes(playlist.get("visibility"))) return;

  const { senderUid, senderName, tracks, track, note } = share.data();
  const songs = Array.isArray(tracks) ? tracks : [track];
  const songTitle = cleanText(songs[0]?.title, 120);
  if (!senderUid || !senderName || !songTitle) return;
  const extraCount = songs.length - 1;
  const addition = extraCount ? ` and ${extraCount} more ${extraCount === 1 ? "song" : "songs"}` : "";
  const title = cleanText(playlist.get("name"), 60) || SITE_TITLE;
  const summary = `${cleanText(senderName, 40)} added “${songTitle}”${addition}`;
  const noteText = typeof note === "string" ? note.replace(/\s+/g, " ").trim().slice(0, 280) : "";
  const body = noteText ? `${summary} and said “${noteText}”` : `${summary}.`;
  const eventKey = digest(event.id);
  const members = await playlistRef.collection("members").get();
  const recipients = members.docs.filter((member) => member.id !== senderUid &&
    member.get("userId") === member.id && member.get("joinedAt")?.toMillis() <= createdAt);

  await forEachBatch(recipients, member =>
    notifyRecipient(member.ref, eventKey, createdAt, { title, body, playlistId, shareId }));
});

exports.notifyPlaylistMessageLike = onDocumentCreated({
  document: "sharedPlaylists/{playlistId}/likes/{likeId}",
  region: "europe-west1",
  retry: true,
  timeoutSeconds: 300,
  maxInstances: 5,
}, async (event) => {
  const snapshot = event.data;
  if (!snapshot) return;
  const createdAt = snapshot.createTime.toMillis();
  if (Date.now() >= createdAt + DELIVERY_WINDOW_MS) return;
  const { shareId, bubbleKey, uid, displayName } = snapshot.data();
  const name = cleanText(displayName, 40);
  if (!validDocumentId(shareId) || !validDocumentId(uid) || !name ||
      (bubbleKey !== "note" && !/^([0-9]|1[01])$/.test(bubbleKey)) ||
      snapshot.id !== `${shareId}~${bubbleKey}~${uid}`) return;

  const playlistRef = snapshot.ref.parent.parent;
  const [playlist, share, like] = await playlistRef.firestore.getAll(
    playlistRef, playlistRef.collection("shares").doc(shareId), snapshot.ref);
  // Skip unlikes and delayed events for earlier versions of this message or reaction.
  if (!playlist.exists || !share.exists || !like.exists || !like.createTime.isEqual(snapshot.createTime) ||
      playlist.createTime > snapshot.createTime || share.createTime > snapshot.createTime) return;
  const { senderUid, tracks, track, note } = share.data();
  if (!validDocumentId(senderUid) || senderUid === uid) return;
  const isNote = bubbleKey === "note";
  const songs = Array.isArray(tracks) && tracks.length ? tracks : [track];
  const subject = isNote ? cleanText(note, 280) : cleanText(songs[Number(bubbleKey)]?.title, 120);
  if (!subject) return;
  const eventKey = digest(`like:${event.id}`);
  const author = playlistRef.collection("members").doc(senderUid);
  await notifyRecipient(author, eventKey, createdAt, {
    title: cleanText(playlist.get("name"), 60) || SITE_TITLE,
    body: isNote ? `${name} liked your note “${subject}”` : `${name} liked “${subject}”`,
    playlistId: playlistRef.id, shareId, bubbleKey, reactionId: eventKey,
  }, playlist.get("visibility") === "public");
});
