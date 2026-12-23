/**
 * Tema claro/oscuro de Lancetta.
 * Se ejecuta antes de pintar para evitar flash: leer localStorage / prefers-color-scheme
 * y poner data-theme en <html>.
 */
(function () {
  var KEY = "lancetta-tema";
  var root = document.documentElement;

  function preferred() {
    try {
      var saved = localStorage.getItem(KEY);
      if (saved === "dark" || saved === "light") return saved;
    } catch (_) {}
    /* Claro por defecto (tokens.md); no seguimos prefers-color-scheme al primer visitante */
    return "light";
  }

  function apply(theme) {
    if (theme === "dark") {
      root.setAttribute("data-theme", "dark");
    } else {
      root.removeAttribute("data-theme");
    }
    document.querySelectorAll("[data-tema-toggle]").forEach(function (btn) {
      var dark = theme === "dark";
      btn.setAttribute("aria-pressed", dark ? "true" : "false");
      btn.setAttribute("aria-label", dark ? "Pasar a modo claro" : "Pasar a modo oscuro");
      var sun = btn.querySelector("[data-icon-sun]");
      var moon = btn.querySelector("[data-icon-moon]");
      if (sun && moon) {
        sun.hidden = !dark;
        moon.hidden = dark;
      }
    });
  }

  var initial = preferred();
  apply(initial);

  window.LancettaTema = {
    get: function () {
      return root.getAttribute("data-theme") === "dark" ? "dark" : "light";
    },
    set: function (theme) {
      var t = theme === "dark" ? "dark" : "light";
      try {
        localStorage.setItem(KEY, t);
      } catch (_) {}
      apply(t);
    },
    toggle: function () {
      this.set(this.get() === "dark" ? "light" : "dark");
    },
  };

  document.addEventListener("DOMContentLoaded", function () {
    apply(preferred());
    document.querySelectorAll("[data-tema-toggle]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        window.LancettaTema.toggle();
      });
    });
  });
})();
