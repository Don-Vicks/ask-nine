// Shows the one notification Ask Nine sends: you've been picked to say if your order came.
self.addEventListener("push", (event) => {
  event.waitUntil(
    self.registration.showNotification("Did your order come?", {
      body: "You’ve been picked. Open Ask Nine and say yes or no.",
      tag: "picked",
      requireInteraction: true,
    }),
  );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow("/me"));
});
