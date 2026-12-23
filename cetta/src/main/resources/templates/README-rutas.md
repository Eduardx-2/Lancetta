# Rutas propuestas · Lancetta (capa visual)

Estas rutas las implementa el **backend** (controladores Spring + Thymeleaf).  
La capa visual solo deja plantillas y atributos `hx-*` / `th:*` preparados.  
**No se creó ningún controlador ni se tocó `pom.xml`.**

## Dependencia pendiente (backend)

Agregar al `pom.xml`:

```xml
<dependency>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-starter-thymeleaf</artifactId>
</dependency>
```

## Rutas

| Método | Ruta | Plantilla / fragmento | Notas |
|---|---|---|---|
| `GET` | `/` | `pages/index` | Inicio vacío (caja grande + calibres más buscados) |
| `GET` | `/buscar?q=…&filtros…` | `fragments/resultados :: resultados` | HTMX; facetas con `hx-swap-oob` |
| `GET` | `/reloj/{ref}` | `fragments/panel-ficha :: panel` | Panel/hoja de ficha |
| `GET` | `/reloj/{ref}/despiece?vista=3d\|2d` | `fragments/visor :: visor` | Isla del despiece; el 3D solo se pide al clic |
| `GET` | `/foto` | `fragments/modal-foto :: modal` | Modal «Próximamente» (futuro; hoy solo UI) |
| `GET` | `/acerca` | `pages/acerca` | Acerca y legal (prompt 04) |

## HTMX esperado

- Caja y filtros: `hx-get="/buscar"`, `hx-target="#resultados-live"`, `hx-push-url="true"`.
- El armazón en `pages/index` declara `#resultados-live` vacío; el fragmento `resultados :: resultados` sigue usando `id="resultados"` en su raíz **dentro** de ese contenedor.
- Contadores de facetas: misma respuesta con nodos `hx-swap-oob="true"` (`filtros :: facetas` no se incluye en el index; solo llega vía `/buscar`).
- «Es este»: `hx-get="/reloj/{ref}"`, `hx-target="#panel-ficha"`.
- «Ver despiece 3D»: `hx-get="/reloj/{ref}/despiece?vista=3d"`, montaje con `static/js/visor/montar.js` + `import()` de `visor.js`.
- Cámara: `hx-get="/foto"` → `#modal-foto-slot` (modal ya en el index; Alpine `modalFoto()` en el slot).

## Importmap del visor

Servido desde la app (`layout/base.html`):

```html
<script type="importmap">
{
  "imports": {
    "three": "/js/visor/vendor/three.module.js",
    "three/addons/": "/js/visor/vendor/addons/"
  }
}
</script>
```

En plantillas naturales abiertas como `file://`, podés usar rutas relativas a `static/` hasta que el servidor reescriba el importmap.

Decoder Draco: `static/js/visor/vendor/draco/` (local, sin CDN).

## Previsualizar estados (sin selector en el index)

Cada `fragments/*.html` es una vista de ejemplo por sí sola. El inicio real es `GET /` (plantilla `pages/index`).

Three.js / Draco **no** se descargan hasta que HTMX inserta el visor o `montar.js` monta un `[data-lancetta-visor]`.

## Estáticos

| URL web | Archivo |
|---|---|
| `/css/app.css` | `static/css/app.css` |
| `/js/htmx.min.js` · `/js/alpine.min.js` · `/js/tema.js` · `/js/comparar.js` · `/js/panel.js` · `/js/modal-foto.js` · `/js/visor/montar.js` | `static/js/…` |
| `/js/visor/visor.js` + `/js/visor/vendor/**` | Three.js, OrbitControls, GLTFLoader, DRACOLoader, Draco |
| `/img/marca/*` · `/img/despieces/*` · `/img/foto/*` | Marca, SVG 2D, fotos de ejemplo |
| `/fonts/*` | Bricolage, Figtree, DM Mono |
| `/modelos/{calibre}.glb` | Reservado (vacío → fallback 2D / escena procedural de demo) |