// Owner app service worker: lets the app install, and shows a friendly page when there's no signal.
// Pages always come fresh from the network (live numbers), so nothing stale is shown.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  if (e.request.mode !== "navigate") return;
  e.respondWith(fetch(e.request).catch(() => new Response(
    '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline</title>' +
    '<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#0F0D0B;color:#F2E9DA;font:16px system-ui;text-align:center;padding:24px">' +
    '<div><p style="color:#D4AE62;letter-spacing:.2em;font-size:12px;font-weight:700">NO CONNECTION</p><h1 style="font-size:26px">You\u2019re offline</h1>' +
    '<p style="color:#A99C86">Your receptionist is still answering calls. Reconnect to see the latest.</p>' +
    '<button onclick="location.reload()" style="margin-top:12px;padding:12px 22px;border-radius:999px;border:0;background:#D4AE62;color:#141210;font-weight:700">Try again</button></div>',
    { headers: { "Content-Type": "text/html; charset=utf-8" } })));
});
