/**
 * Panel / hoja de ficha · foco, Esc, velo.
 * Alpine queda para modal y Comparar.
 */
(function () {
  var openTrigger = null;
  var root = null;

  function panelEl() {
    return document.getElementById("panel-ficha");
  }

  function scrimEl() {
    return document.getElementById("panel-scrim");
  }

  function setInertBackground(inert) {
    var main = document.getElementById("contenido");
    var header = document.querySelector(".site-header");
    [main, header].forEach(function (el) {
      if (!el) return;
      if (inert) el.setAttribute("inert", "");
      else el.removeAttribute("inert");
    });
  }

  function focusTitle() {
    var t = panelEl() && panelEl().querySelector("[data-panel-title]");
    if (t) {
      if (!t.hasAttribute("tabindex")) t.setAttribute("tabindex", "-1");
      t.focus();
    }
  }

  function open(html, trigger) {
    var panel = panelEl();
    var scrim = scrimEl();
    if (!panel) return;
    openTrigger = trigger || document.activeElement;
    if (typeof html === "string") panel.innerHTML = html;
    panel.hidden = false;
    panel.setAttribute("aria-hidden", "false");
    if (scrim) {
      scrim.hidden = false;
      scrim.setAttribute("aria-hidden", "false");
    }
    document.documentElement.classList.add("panel-open");
    setInertBackground(true);
    focusTitle();
  }

  function close() {
    var panel = panelEl();
    var scrim = scrimEl();
    if (!panel) return;
    /* dispose visor si hay isla */
    if (window.LancettaVisor && typeof window.LancettaVisor.disposeAll === "function") {
      window.LancettaVisor.disposeAll();
    }
    panel.hidden = true;
    panel.setAttribute("aria-hidden", "true");
    panel.classList.remove("is-visor");
    if (scrim) {
      scrim.hidden = true;
      scrim.setAttribute("aria-hidden", "true");
    }
    document.documentElement.classList.remove("panel-open", "visor-open");
    setInertBackground(false);
    if (openTrigger && typeof openTrigger.focus === "function") {
      openTrigger.focus();
    }
    openTrigger = null;
  }

  function expandVisor() {
    var panel = panelEl();
    if (!panel) return;
    panel.classList.add("is-visor");
    document.documentElement.classList.add("visor-open");
  }

  function collapseVisor() {
    var panel = panelEl();
    if (!panel) return;
    if (window.LancettaVisor && typeof window.LancettaVisor.disposeAll === "function") {
      window.LancettaVisor.disposeAll();
    }
    panel.classList.remove("is-visor");
    document.documentElement.classList.remove("visor-open");
    var ficha = panel.querySelector("[data-ficha-body]");
    var visor = panel.querySelector("[data-visor-body]");
    if (ficha) ficha.hidden = false;
    if (visor) visor.hidden = true;
    focusTitle();
  }

  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    var panel = panelEl();
    if (!panel || panel.hidden) return;
    if (panel.classList.contains("is-visor")) {
      collapseVisor();
      e.preventDefault();
      return;
    }
    close();
    e.preventDefault();
  });

  document.addEventListener("click", function (e) {
    var scrim = e.target.closest("#panel-scrim");
    if (scrim) {
      close();
      return;
    }
    var closeBtn = e.target.closest("[data-panel-close]");
    if (closeBtn) {
      close();
      return;
    }
    var back = e.target.closest("[data-visor-back]");
    if (back) {
      collapseVisor();
      return;
    }
  });

  window.LancettaPanel = {
    open: open,
    close: close,
    expandVisor: expandVisor,
    collapseVisor: collapseVisor,
  };
})();
