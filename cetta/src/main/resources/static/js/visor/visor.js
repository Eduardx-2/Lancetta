/**
 * Isla del visor 3D Lancetta.
 * Se carga SOLO con import() al clic en «Ver despiece 3D».
 * Sin .glb o sin WebGL → fallback 2D. Con WebGL y sin glb → escena procedural (demo).
 */
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";

var instances = new Set();
var reduced =
  typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

var PARTS_4R36 = [
  { id: "08", name: "Rotor", short: "Rotor", y: 3.2, r: 1.35, h: 0.12, color: "#E5A672" },
  { id: "07", name: "Puente automático", short: "Puente aut.", y: 2.55, r: 1.15, h: 0.18, color: "#8F4E22" },
  { id: "06", name: "Barrilete", short: "Barrilete", y: 1.95, r: 0.85, h: 0.35, color: "#B3431B" },
  { id: "05", name: "Tren de engranajes", short: "Tren", y: 1.35, r: 1.0, h: 0.22, color: "#E9A03B" },
  { id: "04", name: "Volante / escape", short: "Volante", y: 0.85, r: 0.55, h: 0.2, color: "#8F4E22" },
  { id: "03", name: "Platina", short: "Platina", y: 0.35, r: 1.4, h: 0.16, color: "#2B1B10" },
  { id: "02", name: "Calendario", short: "Calendario", y: -0.15, r: 1.2, h: 0.14, color: "#E5A672" },
  { id: "01", name: "Tija / cuerda", short: "Tija", y: -0.7, r: 0.35, h: 0.5, color: "#B3431B" },
];

function resolveVendorDraco(fromScript) {
  /* desde visor.js → vendor/draco/ */
  try {
    return new URL("./vendor/draco/", import.meta.url).href;
  } catch (_) {
    return "../../js/visor/vendor/draco/";
  }
}

function disposeObject(obj) {
  if (!obj) return;
  obj.traverse(function (child) {
    if (child.geometry) child.geometry.dispose();
    if (child.material) {
      var mats = Array.isArray(child.material) ? child.material : [child.material];
      mats.forEach(function (m) {
        if (!m) return;
        Object.keys(m).forEach(function (k) {
          var v = m[k];
          if (v && v.isTexture) v.dispose();
        });
        m.dispose();
      });
    }
  });
}

function createProcedural(parts) {
  var group = new THREE.Group();
  var meshes = [];
  parts.forEach(function (p, i) {
    var geo = new THREE.CylinderGeometry(p.r, p.r, p.h, 48);
    var mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(p.color),
      metalness: 0.55,
      roughness: 0.35,
    });
    var mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = p.y;
    mesh.userData.partId = p.id;
    mesh.userData.baseY = p.y;
    mesh.userData.index = i;
    group.add(mesh);
    meshes.push(mesh);
  });
  return { group: group, meshes: meshes };
}

export function mount(host) {
  if (!host || host.dataset.mounted === "1") return null;

  var glbUrl = host.getAttribute("data-glb") || "";
  var svgUrl = host.getAttribute("data-svg") || "";
  var canvasWrap = host.querySelector("[data-visor-canvas]");
  var fallback = host.querySelector("[data-visor-fallback]");
  var loading = host.querySelector("[data-visor-loading]");
  var slider = host.querySelector('[data-visor-slider]');
  var sliderVal = host.querySelector("[data-visor-slider-val]");
  var progressBar = host.querySelector("[data-visor-progress]");
  var progressText = host.querySelector("[data-visor-progress-text]");
  var cancelBtn = host.querySelector("[data-visor-cancel]");
  var to2dBtn = host.querySelector("[data-visor-to-2d]");
  var retry3d = host.querySelector("[data-visor-retry-3d]");
  var tab3d = host.querySelector('[data-visor-tab="3d"]');
  var tab2d = host.querySelector('[data-visor-tab="2d"]');
  var chipList = host.querySelectorAll("[data-part-chip]");
  var detailBlocks = host.querySelectorAll("[data-part-detail]");

  var abort = new AbortController();
  var state = {
    disposed: false,
    mode: "3d",
    explode: 0.85,
    selected: "07",
    renderer: null,
    scene: null,
    camera: null,
    controls: null,
    root: null,
    meshes: [],
    raf: 0,
    ro: null,
  };

  function showLoading(on) {
    if (loading) loading.hidden = !on;
    host.setAttribute("aria-busy", on ? "true" : "false");
  }

  function showFallback(reason) {
    state.mode = "2d";
    if (canvasWrap) canvasWrap.hidden = true;
    if (fallback) {
      fallback.hidden = false;
      var note = fallback.querySelector("[data-fallback-reason]");
      if (note && reason) note.textContent = reason;
    }
    if (tab3d) {
      tab3d.setAttribute("aria-selected", "false");
      if (reason && reason.indexOf("Solo diagrama") !== -1) {
        tab3d.setAttribute("aria-disabled", "true");
        tab3d.disabled = true;
      }
    }
    if (tab2d) tab2d.setAttribute("aria-selected", "true");
    showLoading(false);
  }

  function show3d() {
    state.mode = "3d";
    if (fallback) fallback.hidden = true;
    if (canvasWrap) canvasWrap.hidden = false;
    if (tab3d) tab3d.setAttribute("aria-selected", "true");
    if (tab2d) tab2d.setAttribute("aria-selected", "false");
  }

  function selectPart(id) {
    state.selected = id;
    chipList.forEach(function (c) {
      var on = c.getAttribute("data-part-chip") === id;
      c.setAttribute("aria-pressed", on ? "true" : "false");
      c.classList.toggle("chip--selected", on);
    });
    detailBlocks.forEach(function (d) {
      d.hidden = d.getAttribute("data-part-detail") !== id;
    });
    state.meshes.forEach(function (m) {
      var on = m.userData.partId === id;
      m.material.opacity = on ? 1 : 0.55;
      m.material.transparent = !on;
      if (on) {
        m.material.emissive = new THREE.Color("#B3431B");
        m.material.emissiveIntensity = 0.25;
      } else {
        m.material.emissiveIntensity = 0;
      }
    });
  }

  function applyExplode(t) {
    state.explode = t;
    if (sliderVal) sliderVal.textContent = Math.round(t * 100) + " %";
    if (slider && Number(slider.value) !== Math.round(t * 100)) {
      slider.value = String(Math.round(t * 100));
    }
    state.meshes.forEach(function (m) {
      var base = m.userData.baseY;
      var spread = base * (0.35 + t * 1.35);
      if (reduced) m.position.y = spread;
      else m.position.y = spread;
    });
  }

  function onResize() {
    if (!state.renderer || !canvasWrap || state.disposed) return;
    var w = canvasWrap.clientWidth || 640;
    var h = canvasWrap.clientHeight || 420;
    state.camera.aspect = w / h;
    state.camera.updateProjectionMatrix();
    state.renderer.setSize(w, h, false);
  }

  function animate() {
    if (state.disposed) return;
    state.raf = requestAnimationFrame(animate);
    if (state.controls) state.controls.update();
    if (!reduced && state.root) {
      state.root.rotation.y += 0.002;
    }
    if (state.renderer && state.scene && state.camera) {
      state.renderer.render(state.scene, state.camera);
    }
  }

  function dispose() {
    if (state.disposed) return;
    state.disposed = true;
    abort.abort();
    cancelAnimationFrame(state.raf);
    if (state.ro) state.ro.disconnect();
    if (state.controls) state.controls.dispose();
    if (state.root) disposeObject(state.root);
    if (state.scene) disposeObject(state.scene);
    if (state.renderer) {
      state.renderer.dispose();
      if (state.renderer.domElement && state.renderer.domElement.parentNode) {
        state.renderer.domElement.parentNode.removeChild(state.renderer.domElement);
      }
    }
    instances.delete(api);
    host.dataset.mounted = "0";
  }

  function initScene() {
    if (!canvasWrap) return false;
    try {
      var renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setClearColor(0x000000, 0);
      canvasWrap.innerHTML = "";
      canvasWrap.appendChild(renderer.domElement);
      renderer.domElement.setAttribute("role", "img");
      renderer.domElement.setAttribute(
        "aria-label",
        "Despiece 3D del movimiento. Usá los chips de pieza para explorar."
      );

      var scene = new THREE.Scene();
      var w = canvasWrap.clientWidth || 640;
      var h = canvasWrap.clientHeight || 420;
      var camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 100);
      camera.position.set(3.2, 2.4, 4.2);

      var hemi = new THREE.HemisphereLight(0xfff3e0, 0x2b1b10, 1.1);
      scene.add(hemi);
      var key = new THREE.DirectionalLight(0xffe0b8, 1.2);
      key.position.set(4, 6, 3);
      scene.add(key);
      var fill = new THREE.DirectionalLight(0xe5a672, 0.45);
      fill.position.set(-3, 2, -2);
      scene.add(fill);

      var controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = !reduced;
      controls.target.set(0, 1.2, 0);
      controls.minDistance = 2;
      controls.maxDistance = 10;

      state.renderer = renderer;
      state.scene = scene;
      state.camera = camera;
      state.controls = controls;

      onResize();
      if (typeof ResizeObserver !== "undefined") {
        state.ro = new ResizeObserver(onResize);
        state.ro.observe(canvasWrap);
      }
      return true;
    } catch (err) {
      return false;
    }
  }

  function attachUi() {
    if (slider) {
      slider.addEventListener("input", function () {
        applyExplode(Number(slider.value) / 100);
      });
      slider.setAttribute("aria-valuetext", "85 por ciento separado");
      slider.addEventListener("change", function () {
        slider.setAttribute("aria-valuetext", Math.round(state.explode * 100) + " por ciento separado");
      });
    }
    chipList.forEach(function (c) {
      c.addEventListener("click", function () {
        selectPart(c.getAttribute("data-part-chip"));
      });
    });
    if (tab2d) {
      tab2d.addEventListener("click", function () {
        showFallback("Vista 2D del despiece.");
      });
    }
    if (tab3d) {
      tab3d.addEventListener("click", function () {
        if (tab3d.disabled) return;
        show3d();
      });
    }
    host.querySelectorAll("[data-visor-reset]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (state.controls) state.controls.reset();
        applyExplode(0.85);
      });
    });
    host.querySelectorAll("[data-visor-zoom]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (!state.camera) return;
        var dir = btn.getAttribute("data-visor-zoom") === "in" ? -0.4 : 0.4;
        state.camera.position.multiplyScalar(1 + dir * 0.15);
      });
    });
    if (to2dBtn) {
      to2dBtn.addEventListener("click", function () {
        abort.abort();
        showFallback("Elegiste ver el diagrama 2D.");
      });
    }
    if (cancelBtn) {
      cancelBtn.addEventListener("click", function () {
        abort.abort();
        showFallback("Cancelaste la descarga del 3D.");
      });
    }
    if (retry3d) {
      retry3d.addEventListener("click", function () {
        showLoading(true);
        startLoad();
      });
    }
  }

  function setProgress(loaded, total) {
    var pct = total ? Math.min(100, Math.round((loaded / total) * 100)) : 0;
    if (progressBar) {
      progressBar.value = pct;
      progressBar.max = 100;
    }
    if (progressText) {
      var mbL = (loaded / (1024 * 1024)).toFixed(1).replace(".", ",");
      var mbT = (total / (1024 * 1024) || 2.4).toFixed(1).replace(".", ",");
      progressText.textContent = mbL + " de " + mbT + " MB";
    }
  }

  function useProcedural() {
    var built = createProcedural(PARTS_4R36);
    state.root = built.group;
    state.meshes = built.meshes;
    state.scene.add(built.group);
    applyExplode(0.85);
    selectPart(state.selected);
    show3d();
    showLoading(false);
    animate();
  }

  function startLoad() {
    abort = new AbortController();
    showLoading(true);
    setProgress(0, 2.4 * 1024 * 1024);

    if (!initScene()) {
      showFallback("No pudimos cargar el 3D. Te mostramos el diagrama 2D.");
      return;
    }

    /* Sin glb real: simular descarga y montar procedural (demo). Si hay glb, intentar GLTF. */
    if (!glbUrl || glbUrl.indexOf(".glb") === -1) {
      var fakeTotal = 2.4 * 1024 * 1024;
      var loaded = 0;
      var step = fakeTotal / 12;
      var timer = setInterval(function () {
        if (state.disposed || abort.signal.aborted) {
          clearInterval(timer);
          return;
        }
        loaded = Math.min(fakeTotal, loaded + step);
        setProgress(loaded, fakeTotal);
        if (loaded >= fakeTotal) {
          clearInterval(timer);
          useProcedural();
        }
      }, reduced ? 0 : 80);
      if (reduced) {
        clearInterval(timer);
        setProgress(fakeTotal, fakeTotal);
        useProcedural();
      }
      return;
    }

    var draco = new DRACOLoader();
    draco.setDecoderPath(resolveVendorDraco());
    var loader = new GLTFLoader();
    loader.setDRACOLoader(draco);
    loader.load(
      glbUrl,
      function (gltf) {
        if (state.disposed) return;
        state.root = gltf.scene;
        state.scene.add(gltf.scene);
        state.meshes = [];
        gltf.scene.traverse(function (c) {
          if (c.isMesh) state.meshes.push(c);
        });
        applyExplode(0.85);
        show3d();
        showLoading(false);
        animate();
      },
      function (ev) {
        if (ev.total) setProgress(ev.loaded, ev.total);
      },
      function () {
        showFallback("No pudimos cargar el 3D. Te mostramos el diagrama 2D.");
        /* intentar procedural como demo si WebGL ok */
        if (state.renderer) useProcedural();
      }
    );
  }

  host.dataset.mounted = "1";
  attachUi();

  /* Solo 2D forzado por data-mode */
  if (host.getAttribute("data-mode") === "2d") {
    showFallback("Este calibre solo tiene diagrama 2D.");
    return {
      dispose: dispose,
      selectPart: selectPart,
    };
  }

  startLoad();

  var api = {
    dispose: dispose,
    selectPart: selectPart,
    applyExplode: applyExplode,
  };
  instances.add(api);
  return api;
}

export function disposeAll() {
  Array.from(instances).forEach(function (i) {
    i.dispose();
  });
}

window.LancettaVisor = {
  mount: mount,
  disposeAll: disposeAll,
};
