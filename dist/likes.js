import { collection, db, doc, onSnapshot, runTransaction, serverTimestamp } from "./firebase.js?v=20261210-profile";
import { safeAvatarURL } from "./avatars.js";

async function writeLike(playlistId, shareId, bubbleKey, uid, liked) {
  const ref = doc(db, "sharedPlaylists", playlistId, "likes", `${shareId}~${bubbleKey}~${uid}`);
  return runTransaction(db, async transaction => {
    const existing = await transaction.get(ref);
    if (!liked) {
      if (existing.exists()) transaction.delete(ref);
      return existing.data() || null;
    }
    if (existing.exists()) return existing.data();
    const [profile, avatar] = await Promise.all([
      transaction.get(doc(db, "profiles", uid)),
      transaction.get(doc(db, "avatars", uid)),
    ]);
    const displayName = profile.data()?.displayName;
    if (!displayName) throw new Error("Profile name unavailable");
    const photo = avatar.data()?.photoURL;
    const like = { shareId, bubbleKey, uid, displayName, photoURL: safeAvatarURL(photo) ? photo : "" };
    transaction.set(ref, { ...like, createdAt: serverTimestamp() });
    return like;
  });
}

function compareTime(a, b) {
  return a.seconds - b.seconds || (a.nanoseconds || 0) - (b.nanoseconds || 0);
}

export function watchPlaylistLikes(playlistId, onChange, onError) {
  const stored = new Map();
  const pending = new Map();
  const lastRemoval = new Map();
  let closed = false;

  function record(key, uid, like) {
    let people = stored.get(key);
    if (like) {
      if (!people) {
        people = new Map();
        stored.set(key, people);
      }
      people.set(uid, like);
    } else if (people) {
      people.delete(uid);
      if (!people.size) stored.delete(key);
    }
  }

  function applyVersion(key, like, present) {
    const id = `${key}~${like.uid}`;
    const version = like.createdAt;
    const removedAt = lastRemoval.get(id);
    if (version && removedAt && compareTime(version, removedAt) <= 0) return;
    // Transaction replies and collection snapshots can arrive in either order.
    // createdAt identifies this immutable like, even when its document ID is reused.
    if (!present && version && lastRemoval.has(id)) lastRemoval.set(id, version);
    const current = stored.get(key)?.get(like.uid);
    if (version && current?.createdAt && compareTime(version, current.createdAt) < 0) return;
    record(key, like.uid, present ? like : null);
  }

  const unsubscribe = onSnapshot(collection(db, "sharedPlaylists", playlistId, "likes"), snapshot => {
    if (closed) return;
    const changedShares = new Set();
    for (const change of snapshot.docChanges()) {
      const like = change.doc.data();
      applyVersion(`${like.shareId}~${like.bubbleKey}`, like, change.type !== "removed");
      changedShares.add(like.shareId);
    }
    for (const shareId of changedShares) onChange(shareId);
  }, error => {
    if (closed) return;
    stored.clear();
    onChange();
    onError(error);
  });

  function get(shareId, bubbleKey) {
    const key = `${shareId}~${bubbleKey}`;
    const people = new Map(stored.get(key));
    const intent = pending.get(key);
    if (intent) {
      if (intent.liked) people.set(intent.person.uid, people.get(intent.person.uid) || intent.person);
      else people.delete(intent.person.uid);
    }
    return [...people.values()].sort((a, b) => {
      if (a.createdAt && b.createdAt) return compareTime(a.createdAt, b.createdAt) || a.uid.localeCompare(b.uid);
      return Number(!a.createdAt) - Number(!b.createdAt);
    });
  }

  async function change(shareId, bubbleKey, person, desired) {
    const key = `${shareId}~${bubbleKey}`;
    if (closed) return;
    const inFlight = pending.get(key);
    if (inFlight) {
      inFlight.liked = desired ?? !inFlight.liked;
      onChange(shareId);
      return;
    }
    const intent = {
      liked: desired ?? !stored.get(key)?.has(person.uid),
      person,
    };
    const id = `${key}~${person.uid}`;
    if (!lastRemoval.has(id)) lastRemoval.set(id, null);
    pending.set(key, intent);
    onChange(shareId);
    try {
      // Coalesce taps during a write, preserving the last state the person chose.
      let liked;
      do {
        liked = intent.liked;
        const before = stored.get(key)?.get(person.uid);
        const previousRemoval = lastRemoval.get(id);
        const confirmed = await writeLike(playlistId, shareId, bubbleKey, person.uid, liked);
        if (!closed) {
          const versioned = confirmed?.createdAt ? confirmed : (!liked ? before : null);
          if (versioned?.createdAt) applyVersion(key, versioned, liked);
          else if (before === stored.get(key)?.get(person.uid) && previousRemoval === lastRemoval.get(id)) {
            record(key, person.uid, liked ? confirmed : null);
          }
        }
      } while (intent.liked !== liked);
    } finally {
      pending.delete(key);
      if (!closed) onChange(shareId);
    }
  }

  return {
    get,
    add(shareId, bubbleKey, person) {
      return change(shareId, bubbleKey, person, true);
    },
    toggle(shareId, bubbleKey, person) {
      return change(shareId, bubbleKey, person);
    },
    remove(shareId, bubbleKey, person) {
      return change(shareId, bubbleKey, person, false);
    },
    close() {
      closed = true;
      unsubscribe();
      stored.clear();
      pending.clear();
      lastRemoval.clear();
    },
  };
}
