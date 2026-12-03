importScripts("https://www.gstatic.com/firebasejs/10.12.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.12.0/firebase-messaging-compat.js");

firebase.initializeApp({
  apiKey: "AIzaSyCXiZajoc67Ke_ggkD3oSxrJLO4e_ND3zY",
  authDomain: "calendario-2001.firebaseapp.com",
  projectId: "calendario-2001",
  storageBucket: "calendario-2001.firebasestorage.app",
  messagingSenderId: "414569008948",
  appId: "1:414569008948:web:03b9438368bb48c3aedf61",
});

const messaging = firebase.messaging();

const CACHE_NAME = "calendario-2001-v1";
const IDENTITY_CACHE = "ceam-app-identity-v1";
let identityWrite = Promise.resolve();

async function rememberedIdentity() {
  try {
    const saved = await caches.match("/__ceam_app_identity__");
    return saved ? (await saved.json()).year2027 === true : false;
  } catch { return false; }
}
function rememberIdentity(nextYear) {
  // Serialize messages from multiple tabs so a late 2026 write cannot win.
  identityWrite = identityWrite.catch(() => {}).then(async () => {
    // The year switch is permanent; a slow old tab must not revert the new logo.
    const year2027 = nextYear || await rememberedIdentity();
    const cache = await caches.open(IDENTITY_CACHE);
    await cache.put("/__ceam_app_identity__", new Response(JSON.stringify({ year2027 }), {
      headers: { "Content-Type": "application/json" },
    }));
  });
  return identityWrite;
}
self.addEventListener("message", event => {
  if (event.data?.type !== "CEAM_APP_IDENTITY" || typeof event.data.year2027 !== "boolean") return;
  event.waitUntil(rememberIdentity(event.data.year2027));
});

async function notificationIdentity() {
  try {
    const response = await fetch("/manifest.json", { cache: "no-store", signal: AbortSignal.timeout(2500) });
    if (!response.ok) throw new Error("Manifest unavailable");
    const manifest = await response.json();
    const icon = manifest.icons?.[0]?.src;
    if (!["/icon-192.png", "/icons/2026/icon-192.png", "/icons/2027/icon-192.png"].includes(icon)) throw new Error("Unexpected icon");
    await rememberIdentity(icon === "/icons/2027/icon-192.png");
    return { icon, name: manifest.name };
  } catch {
    return await rememberedIdentity()
      ? { icon: "/icons/2027/icon-192.png", name: "Calendário 3001" }
      : { icon: "/icons/2026/icon-192.png", name: "Calendário 2001" };
  }
}

self.addEventListener("install", (event) => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME && k !== IDENTITY_CACHE).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(
    fetch(event.request)
      .then((res) => res)
      .catch(() => caches.match(event.request))
  );
});

// Background push notifications via Firebase
messaging.onBackgroundMessage(async (payload) => {
  const identity = await notificationIdentity();
  const title = payload.notification?.title || identity.name;
  const body = payload.notification?.body || "Novo trabalho adicionado!";
  return self.registration.showNotification(title, {
    body,
    icon: identity.icon,
    badge: identity.icon,
    vibrate: [200, 100, 200],
    data: { url: "/" },
  });
});

// Click notification — open the site
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    clients.matchAll({ type: "window" }).then((clientList) => {
      for (const client of clientList) {
        if ("focus" in client) return client.focus();
      }
      if (clients.openWindow) return clients.openWindow("/");
    })
  );
});

