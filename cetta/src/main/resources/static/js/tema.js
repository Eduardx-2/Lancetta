/**
 * Tema claro/oscuro de Lancetta.
 * Se ejecuta de forma bloqueante en <head> antes del primer pintado (sin FOUC):
 * lee localStorage con fallback a cookie, aplica data-theme en <html> y mantiene
 * sincronizados los botones [data-tema-toggle] ante navegación, bfcache, pestañas y HTMX.
 */
(function () {
  var KEY = "lancetta-tema";
  var COOKIE_OPTS = "; Path=/; Max-Age=31536000; SameSite=Lax";
  var root = document.documentElement;

  function normalize(value) {
    return value === "dark" || value === "light" ? value : null;
  }

  function readCookie() {
    try {
      var raw = document.cookie;
      if (!raw) return null;
      var parts = raw.split(";");
      var prefix = KEY + "=";
      for (var i = 0; i < parts.length; i++) {
        var entry = parts[i].trim();
        if (entry.indexOf(prefix) === 0) {
          return normalize(decodeURIComponent(entry.slice(prefix.length)));
        }
      }
    } catch (_) {}
    return null;
  }

  function writeCookie(theme) {
    try {
      document.cookie = KEY + "=" + encodeURIComponent(theme) + COOKIE_OPTS;
    } catch (_) {}
  }

  function readStorage() {
    try {
      return normalize(localStorage.getItem(KEY));
    } catch (_) {
      return null;
    }
  }

  function writeStorage(theme) {
    try {
      localStorage.setItem(KEY, theme);
    } catch (_) {}
  }

  function preferred() {
    var saved = readStorage();
    if (saved) return saved;
    var fromCookie = readCookie();
    if (fromCookie) return fromCookie;
    /* Claro por defecto; no seguimos prefers-color-scheme al primer visitante */
    return "light";
  }

  function syncButtons(theme) {
    var dark = theme === "dark";
    var buttons = document.querySelectorAll("[data-tema-toggle]");
    for (var i = 0; i < buttons.length; i++) {
      var btn = buttons[i];
      btn.setAttribute("aria-pressed", dark ? "true" : "false");
      btn.setAttribute("aria-label", dark ? "Pasar a modo claro" : "Pasar a modo oscuro");
      var sun = btn.querySelector("[data-icon-sun]");
      var moon = btn.querySelector("[data-icon-moon]");
      if (sun && moon) {
        if (dark) {
          sun.removeAttribute("hidden");
          moon.setAttribute("hidden", "");
        } else {
          sun.setAttribute("hidden", "");
          moon.removeAttribute("hidden");
        }
      }
    }
  }

  function apply(theme) {
    var resolved = theme === "dark" ? "dark" : "light";
    if (resolved === "dark") {
      root.setAttribute("data-theme", "dark");
    } else {
      root.removeAttribute("data-theme");
    }
    syncButtons(resolved);
  }

  function syncFromStore() {
    apply(preferred());
  }

  /* Aplicación inmediata antes del primer pintado */
  apply(preferred());

  window.LancettaTema = {
    get: function () {
      return root.getAttribute("data-theme") === "dark" ? "dark" : "light";
    },
    set: function (theme) {
      var t = theme === "dark" ? "dark" : "light";
      writeStorage(t);
      writeCookie(t);
      apply(t);
    },
    toggle: function () {
      this.set(this.get() === "dark" ? "light" : "dark");
    },
    sync: syncFromStore,
  };

  /* Evita listeners duplicados si HTMX re-evalúa un fragmento que incluya tema.js */
  if (!window.__lancettaTemaBound) {
    window.__lancettaTemaBound = true;

    document.addEventListener("DOMContentLoaded", syncFromStore);
    window.addEventListener("pageshow", syncFromStore);

    window.addEventListener("storage", function (e) {
      if (!e || e.key === null || e.key === KEY) {
        var next = e ? normalize(e.newValue) : null;
        if (!next) next = preferred();
        writeCookie(next);
        apply(next);
      }
    });

    document.addEventListener("htmx:afterSwap", syncFromStore);
    document.addEventListener("htmx:historyRestore", syncFromStore);

    document.addEventListener("click", function (e) {
      var target = e.target;
      if (!target || typeof target.closest !== "function") return;
      var btn = target.closest("[data-tema-toggle]");
      if (!btn) return;
      window.LancettaTema.toggle();
    });
  }
})();
