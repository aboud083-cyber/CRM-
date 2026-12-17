// Ne jamais mettre les fiches ou les jetons en cache.
self.addEventListener("fetch", (event) => {
  if (
    event.request.mode === "navigate" &&
    new URL(event.request.url).origin === self.location.origin
  ) {
    event.respondWith(
      fetch(event.request).catch(
        () =>
          new Response(
            '<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>sawda CRM</title><body style="background:#111;color:#efc575;font:18px system-ui;padding:10%"><h1>sawda CRM</h1><p>Connexion Internet nécessaire pour ouvrir le CRM.</p><button onclick="location.reload()">Réessayer</button></body></html>',
            { headers: { "Content-Type": "text/html;charset=utf-8" } },
          ),
      ),
    );
  }
});
