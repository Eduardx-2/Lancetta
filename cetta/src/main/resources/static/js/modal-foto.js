/**
 * Modal «Buscar con una foto» · Alpine.js
 * Solo interfaz: no sube archivos ni pide permisos de cámara.
 */
document.addEventListener("alpine:init", function () {
  Alpine.data("modalFoto", function () {
    return {
      open: false,
      paso: "elegir",
      lado: "esfera",
      trigger: null,
      pasos: [
        "elegir",
        "permiso",
        "vista-previa",
        "analizando",
        "candidatos",
        "baja-confianza",
        "sin-coincidencias",
        "error-foto",
        "error-formato",
        "error-red",
      ],
      init: function () {
        var self = this;
        document.addEventListener("keydown", function (e) {
          if (e.key === "Escape" && self.open) {
            self.cerrar();
            e.preventDefault();
          }
        });
      },
      abrir: function (el) {
        this.trigger = el || document.activeElement;
        this.open = true;
        this.paso = "elegir";
        var self = this;
        this.$nextTick(function () {
          var dlg = self.$refs.dialog;
          if (dlg) {
            var focusable = dlg.querySelector("button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])");
            if (focusable) focusable.focus();
          }
        });
      },
      cerrar: function () {
        this.open = false;
        var t = this.trigger;
        this.trigger = null;
        if (t && typeof t.focus === "function") t.focus();
      },
      ir: function (paso) {
        this.paso = paso;
      },
      esEste: function (ref) {
        this.cerrar();
        /* Abre ficha en el mismo panel (preview: ancla #ficha) */
        if (window.LancettaPanel && document.getElementById("panel-ficha-template")) {
          var html = document.getElementById("panel-ficha-template").innerHTML;
          window.LancettaPanel.open(html, this.trigger);
          return;
        }
        location.hash = "#ficha";
      },
    };
  });
});
