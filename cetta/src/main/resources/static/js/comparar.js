/**
 * Comparar hasta 3 relojes · Alpine.js data component.
 * Uso: x-data="comparar()" en un ancestro; casillas con @change / x-model.
 */
document.addEventListener("alpine:init", function () {
  Alpine.data("comparar", function () {
    return {
      max: 3,
      items: [],
      init: function () {
        /* vacío al inicio; en preview se puede precargar */
      },
      count: function () {
        return this.items.length;
      },
      isFull: function () {
        return this.items.length >= this.max;
      },
      has: function (id) {
        return this.items.some(function (i) {
          return i.id === id;
        });
      },
      canAdd: function (id) {
        return this.has(id) || !this.isFull();
      },
      toggle: function (watch) {
        if (this.has(watch.id)) {
          this.items = this.items.filter(function (i) {
            return i.id !== watch.id;
          });
          return;
        }
        if (this.isFull()) return;
        this.items.push({
          id: watch.id,
          name: watch.name,
          ref: watch.ref,
          thumb: watch.thumb || "",
        });
      },
      remove: function (id) {
        this.items = this.items.filter(function (i) {
          return i.id !== id;
        });
      },
      label: function () {
        var n = this.count();
        return "Comparar " + n + " de " + this.max;
      },
      sublabel: function () {
        if (this.isFull()) return "Máximo alcanzado · quitá uno para sumar otro";
        if (this.count() === 0) return "Elegí hasta 3 relojes";
        return "Podés sumar " + (this.max - this.count()) + " más";
      },
    };
  });
});
