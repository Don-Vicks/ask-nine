// Shows what Ask Nine's server sends: what's happened to something you ordered or are selling.
self.addEventListener("push", (event) => {
  let notice;
  try {
    notice = event.data.json();
  } catch {
    // Browsers that signed up before messages had words in them.
    notice = { title: "Something needs you on Ask Nine", body: "Open it to see.", url: "/me", tag: "look" };
  }
  const { title, body, url, tag } = notice;
  event.waitUntil(self.registration.showNotification(title, {
    body,
    tag,
    data: { url },
    icon: "/icon-192.png",
    // Being picked has a deadline, so that one stays until it's seen.
    requireInteraction: tag.endsWith(":picked"),
  }));
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  // Only ever a page on this site, whatever arrived.
  const to = new URL(event.notification.data?.url ?? "/me", self.location.origin);
  event.waitUntil(self.clients.openWindow(to.origin === self.location.origin ? to.pathname : "/me"));
});
