// Keep the same manifest URL, id, scope and start_url: this is an update of the
// existing installed app, not a second app. Source PNGs are archived in assets/;
// install assets use the required 192/512 pixel sizes without redesigning the logo.
export const MANIFEST_URL = "/manifest.json";
export function appIdentity(year2027) {
  const next = year2027 === true;
  return {
    name: next ? "Calendário 3001" : "Calendário 2001",
    shortName: next ? "Cal 3001" : "Cal 2001",
    className: next ? "3001" : "2001",
    themeColor: next ? "#D4AF37" : "#6366f1",
    backgroundColor: next ? "#fffaf0" : "#f0f4ff",
    smallIcon: next ? "/icons/2027/icon-192.png" : "/icons/2026/icon-192.png",
    largeIcon: next ? "/icons/2027/icon-512.png" : "/icons/2026/icon-512.png",
  };
}
export function appManifest(year2027) {
  const identity = appIdentity(year2027);
  return {
    id: "/", name: identity.name, short_name: identity.shortName,
    description: "Calendário de trabalhos e atividades da turma " + identity.className + " · CEAM",
    start_url: "/", scope: "/", display: "standalone",
    background_color: identity.backgroundColor, theme_color: identity.themeColor,
    orientation: "portrait-primary",
    // 'any' keeps the full logo visible rather than declaring an unprepared mask.
    icons: [identity.smallIcon, identity.largeIcon].map((src, index) => ({
      src, sizes: index === 0 ? "192x192" : "512x512", type: "image/png", purpose: "any",
    })),
  };
}

export function applyBrowserIdentity(document, year2027) {
  const identity = appIdentity(year2027);
  function meta(name, value) {
    let element = document.querySelector('meta[name="' + name + '"]');
    if (!element) { element = document.createElement("meta"); element.setAttribute("name", name); document.head.appendChild(element); }
    element.setAttribute("content", value);
  }
  function link(rel, href) {
    let element = document.querySelector('link[rel="' + rel + '"]');
    if (!element) { element = document.createElement("link"); element.setAttribute("rel", rel); document.head.appendChild(element); }
    element.setAttribute("href", href);
    if (rel === "icon") element.setAttribute("type", "image/png");
    return element;
  }
  document.title = identity.name;
  link("icon", identity.smallIcon);
  link("apple-touch-icon", identity.smallIcon);
  meta("apple-mobile-web-app-title", identity.shortName);
  meta("theme-color", identity.themeColor);
  return identity;
}

// Best-effort recheck after the live transition, without changing the manifest URL.
// Installed icon/name updates remain subject to the browser's approval/update UI.
export function refreshManifestLink(document) {
  const manifest = document.querySelector('link[rel="manifest"]');
  if (manifest) manifest.replaceWith(manifest.cloneNode(true));
}
