/**
 * Monta islas [data-lancetta-visor] al cargar la página y cuando HTMX inserta el visor.
 * Three.js se carga solo al importar visor.js (después del clic / respuesta HTMX del despiece).
 */
(function () {
  var visorModule = null;

  function mountHost(host) {
    if (!host || host.dataset.mounted === "1") return;
    var load = visorModule
      ? Promise.resolve(visorModule)
      : import("/js/visor/visor.js").then(function (mod) {
          visorModule = mod;
          return mod;
        });
    load
      .then(function (mod) {
        mod.mount(host);
      })
      .catch(function (err) {
        console.warn("Visor no disponible", err);
        var fb = host.querySelector("[data-visor-fallback]");
        if (fb) fb.hidden = false;
      });
  }

  function mountAll() {
    document.querySelectorAll("[data-lancetta-visor]").forEach(mountHost);
  }

  function onHtmx(evt) {
    if (!evt.detail || evt.detail.shouldSwap === false) return;
    mountAll();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountAll);
  } else {
    mountAll();
  }

  document.body.addEventListener("htmx:afterSwap", onHtmx);
  document.body.addEventListener("htmx:load", onHtmx);
})();