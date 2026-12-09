export function safeAvatarURL(value) {
  if (typeof value !== "string" || !value || value.length > 32768) return "";
  if (/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value)) return value;
  try {
    const url = new URL(value);
    if (url.protocol === "https:" && !url.username && !url.password && !url.port &&
        (url.hostname === "googleusercontent.com" || url.hostname.endsWith(".googleusercontent.com") ||
         url.hostname === "lh3.google.com")) return url.href;
  } catch {
    // Invalid or older values fall back to initials.
  }
  return "";
}

export function createAvatar(name, photoURL = "") {
  const avatar = document.createElement("span");
  avatar.className = "avatar";
  avatar.setAttribute("aria-hidden", "true");
  const words = String(name || "").trim().split(/\s+/).filter(Boolean);
  const initials = words.length > 1 ? [words[0], words[words.length - 1]] : words;
  avatar.textContent = initials.map(word => Array.from(word)[0]).join("").toLocaleUpperCase() || "♪";
  const source = safeAvatarURL(photoURL);
  if (source) {
    const photo = document.createElement("img");
    photo.alt = "";
    photo.referrerPolicy = "no-referrer";
    photo.addEventListener("error", () => photo.remove(), { once: true });
    photo.src = source;
    avatar.append(photo);
  }
  return avatar;
}
