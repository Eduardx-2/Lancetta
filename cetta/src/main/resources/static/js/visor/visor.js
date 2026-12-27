import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { RoomEnvironment } from "./addons/RoomEnvironment.js";
import { Exploder, Labels, Xray, Picker } from "./explode.js";

const REDUCED =
  typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const DRACO = new URL("./vendor/draco/", import.meta.url).href;
const SHELLS = new Set(["platina", "puente_rodaje"]);
const viewDir = new THREE.Vector3(0.42, 0.34, 1).normalize();
const _fitBox = new THREE.Box3();
const _fitSize = new THREE.Vector3();
const _fitCenter = new THREE.Vector3();

function parseSolo(v) {
  if (v == null || v === "") return null;
  if (Array.isArray(v)) return v.map(String);
  const t = String(v).trim();
  if (t.startsWith("[")) {
    try {
      const p = JSON.parse(t);
      return Array.isArray(p) ? p.map(String) : [t];
    } catch {
      /* fall through */
    }
  }
  return t.split(",").map((s) => s.trim()).filter(Boolean);
}

function visibleFor(solo, calibre) {
  const list = parseSolo(solo);
  if (!list || !list.length) return true;
  return list.includes(calibre);
}

function disposeObject(obj) {
  if (!obj) return;
  obj.traverse((child) => {
    if (child.geometry) child.geometry.dispose();
    const mats = child.material
      ? Array.isArray(child.material)
        ? child.material
        : [child.material]
      : [];
    mats.forEach((m) => {
      if (!m) return;
      Object.keys(m).forEach((k) => {
        if (m[k] && m[k].isTexture) m[k].dispose();
      });
      m.dispose();
    });
  });
}

function cloneMats(root) {
  root.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    o.material = o.material.clone();
    o.material.side = THREE.DoubleSide;
    if ("envMapIntensity" in o.material) o.material.envMapIntensity = 0.8;
    o.castShadow = o.receiveShadow = true;
  });
}

function applyPartMeta(part, extras, maxOrden) {
  const slug = extras.conjunto || (part.name || "").replace(/^conj_/, "");
  const orden = Number(extras.orden) || 0;
  const despiece = Number(extras.despiece_mm) || 0;
  Object.assign(part.userData, {
    conjunto: slug,
    nombre_es: extras.nombre_es || slug,
    orden,
    despiece_mm: despiece,
    solo_en: parseSolo(extras.solo_en),
    explode: [0, despiece * 0.001, 0],
    stage: Math.max(0, maxOrden - orden),
    shell: SHELLS.has(slug),
  });
}

function regroupGltf(scene) {
  const assembly = new THREE.Group();
  assembly.name = "assembly";
  scene.updateMatrixWorld(true);
  const nodes = [];
  scene.traverse((o) => {
    if ((o.name || "").startsWith("conj_") || (o.name || "").startsWith("pieza_")) nodes.push(o);
  });
  const maxOrden = nodes.reduce((m, n) => Math.max(m, Number(n.userData.orden) || 0), 0);
  const used = new Set();
  for (const n of nodes) {
    if (used.has(n)) continue;
    let part = n;
    if (n.parent && nodes.includes(n.parent)) continue;
    used.add(n);
    n.updateWorldMatrix(true, true);
    assembly.attach(n);
    cloneMats(n);
    applyPartMeta(part, part.userData, maxOrden);
  }
  if (!assembly.children.length) {
    scene.traverse((o) => {
      if (!o.isMesh) return;
      const g = new THREE.Group();
      g.name = o.name || "part";
      o.parent.add(g);
      g.attach(o);
      assembly.attach(g);
      cloneMats(g);
      applyPartMeta(g, o.userData, 0);
    });
  }
  return assembly;
}

function buildProcedural(payload, calibre) {
  const assembly = new THREE.Group();
  const conjuntos = [...(payload.conjuntos || [])];
  const maxOrden = conjuntos.reduce((m, c) => Math.max(m, c.orden || 0), 0);
  const pal = {
    platina: "#2B1B10",
    puente_rodaje: "#8F4E22",
    masa_oscilante: "#B3431B",
    volante: "#c5c8cc",
    default: "#E5A672",
  };
  for (const c of conjuntos) {
    if (!visibleFor(c.solo_en, calibre)) continue;
    const g = new THREE.Group();
    g.name = "conj_" + c.slug;
    applyPartMeta(g, c, maxOrden);
    const [x, y, z] = (c.posicion_mm || [0, 0, 0]).map((v) => (Number(v) || 0) * 0.001);
    g.position.set(x, y, z);
    const r = Math.max(0.001, ((c.diametro_mm || 8) * 0.001) / 2);
    const h = Math.max(0.0002, (c.alto_mm || 0.4) * 0.001);
    const mat = new THREE.MeshPhysicalMaterial({
      color: pal[c.slug] || pal.default,
      roughness: 0.42,
      metalness: 0.5,
      clearcoat: c.slug === "platina" ? 0.25 : 0,
      side: THREE.DoubleSide,
    });
    let mesh;
    if (c.slug === "masa_oscilante") {
      mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 32, 1, false, 0, Math.PI), mat);
    } else if (c.slug === "remontuar") {
      mesh = new THREE.Mesh(new THREE.CylinderGeometry(h * 0.35, h * 0.35, r * 4.2, 12), mat);
      mesh.rotation.z = Math.PI / 2;
    } else {
      mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 32), mat);
    }
    mesh.castShadow = mesh.receiveShadow = true;
    g.add(mesh);
    assembly.add(g);
  }
  return assembly;
}

export function mount(host) {
  if (!host || host.dataset.mounted === "1") return null;
  host.dataset.mounted = "1";

  let canvas = host.querySelector("#gl") || host.querySelector("canvas");
const canvasWrap = host.querySelector("[data-visor-canvas]");
const fallback = host.querySelector("[data-visor-fallback]");
const labelsEl = host.querySelector(".labels");
const caption = host.querySelector("[data-visor-caption]");
const slider = host.querySelector("[data-visor-slider]");
const sliderVal = host.querySelector("[data-visor-slider-val]");
const listEl = host.querySelector("[data-part-list]");
const live = host.querySelector("[data-visor-live]");
const banner = host.querySelector("[data-visor-banner]");
const bannerText = host.querySelector("[data-visor-banner-text]");
const tab3d = host.querySelector('[data-visor-tab="3d"]');
const tab2d = host.querySelector('[data-visor-tab="2d"]');
const calibreSel = host.querySelector("#calibre");
const xBtn = host.querySelector("#xray");

const state = {
  disposed: false,
  mode: "3d",
  calibre: host.getAttribute("data-calibre") || "4R38A",
  explodeTarget: 0,
  explodeNow: 0,
  payload: null,
  assembly: null,
  exploder: null,
  labels: null,
  xray: null,
  picker: null,
  renderer: null,
  scene: null,
  camera: null,
  controls: null,
  env: null,
  raf: 0,
  selected: null,
  userMoved: false,
  fit: { near: 0.04, far: 0.08 },
};

if (calibreSel) calibreSel.value = state.calibre;

function setBanner(text, show) {
  if (!banner) return;
  banner.hidden = !show;
  if (bannerText) bannerText.textContent = text || "";
}

function announce(msg) {
  if (live) live.textContent = msg;
}

function setExplodeUI(t) {
  const pct = Math.round(t * 100);
  if (slider && Number(slider.value) !== pct) slider.value = String(pct);
  if (sliderVal) sliderVal.textContent = pct + " %";
  if (slider) {
    slider.setAttribute("aria-valuenow", String(pct));
    slider.setAttribute("aria-valuetext", pct + " por ciento separado");
  }
}

function applySvgExplode(t) {
  if (!fallback) return;
  fallback.querySelectorAll("g[data-conjunto]").forEach((g) => {
    const d = Number(g.getAttribute("data-despiece-mm") || 0);
    const cy = Number(g.getAttribute("data-cy") || 0);
    g.style.transform = `translate(0px, ${-d * t * 2.2}px)`;
    g.dataset.baseCy = String(cy);
  });
}

function selectPart(slug) {
  if (!slug) return;
  state.selected = slug;
  listEl?.querySelectorAll("[data-part-chip]").forEach((b) => {
    const on = b.getAttribute("data-part-chip") === slug;
    b.setAttribute("aria-pressed", on ? "true" : "false");
    b.classList.toggle("chip--selected", on);
  });
  const part = (state.assembly?.children || []).find((c) => c.userData.conjunto === slug);
  const nombre = part?.userData.nombre_es || slug;
  const note = host.querySelector("[data-detail-note]");
  const title = host.querySelector("[data-detail-title]");
  const eye = host.querySelector("[data-detail-eyebrow]");
  const code = host.querySelector("[data-detail-code]");
  if (title) title.textContent = nombre;
  if (eye) eye.textContent = "Conjunto · " + slug;
  if (code) code.textContent = "conj_" + slug;
  if (note) {
    note.textContent = part?.userData.shell
      ? "Capa de platina o puente: Rayos X la deja traslúcida."
      : "Modelo de referencia de la familia. La compatibilidad de cada pieza sale del catálogo.";
  }
  if (caption) caption.textContent = nombre;
  announce(nombre);
  if (state.labels) {
    state.labels.items.forEach((it) => {
      it.focus = it.object.userData.conjunto === slug;
    });
  }
  if (state.assembly) {
    state.assembly.children.forEach((p) => {
      const on = p.userData.conjunto === slug;
      p.traverse((o) => {
        if (!o.isMesh || !o.material) return;
        if (o.material.emissive) {
          o.material.emissive.set(on ? "#B3431B" : "#000000");
          o.material.emissiveIntensity = on ? 0.2 : 0;
        }
      });
    });
  }
  fallback?.querySelectorAll("g[data-conjunto]").forEach((g) => {
    g.classList.toggle("is-selected", g.getAttribute("data-conjunto") === slug);
  });
}

function fillList(parts) {
  if (!listEl) return;
  listEl.innerHTML = "";
  const sorted = [...parts].sort((a, b) => (a.userData.orden || 0) - (b.userData.orden || 0));
  sorted.forEach((p) => {
    if (!p.visible) return;
    const b = document.createElement("button");
    b.type = "button";
    b.className = "chip chip--mono";
    b.setAttribute("data-part-chip", p.userData.conjunto);
    b.setAttribute("aria-pressed", "false");
    b.textContent = String(p.userData.orden).padStart(2, "0") + " " + p.userData.nombre_es;
    b.addEventListener("click", () => selectPart(p.userData.conjunto));
    listEl.appendChild(b);
  });
}

function moveList(delta) {
  const chips = [...(listEl?.querySelectorAll("[data-part-chip]") || [])];
  if (!chips.length) return;
  const i = chips.findIndex((b) => b.getAttribute("aria-pressed") === "true");
  const next = chips[(i + delta + chips.length) % chips.length];
  selectPart(next.getAttribute("data-part-chip"));
  next.focus();
}

listEl?.addEventListener("keydown", (e) => {
  if (e.key === "ArrowRight" || e.key === "ArrowDown") {
    e.preventDefault();
    moveList(1);
  } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
    e.preventDefault();
    moveList(-1);
  }
});

function filterCalibre() {
  if (state.assembly) {
    state.assembly.children.forEach((p) => {
      p.visible = visibleFor(p.userData.solo_en, state.calibre);
    });
    fillList(state.assembly.children);
  }
  if (state.labels) {
    state.labels.items.forEach((it) => {
      it.el.style.visibility = it.object.visible ? "" : "hidden";
    });
  }
  fallback?.querySelectorAll("g[data-conjunto]").forEach((g) => {
    const solo = g.getAttribute("data-solo-en");
    g.style.display = visibleFor(solo, state.calibre) ? "" : "none";
  });
}

function show2d(reason) {
  state.mode = "2d";
  if (canvasWrap) canvasWrap.hidden = true;
  if (fallback) fallback.hidden = false;
  tab3d?.setAttribute("aria-selected", "false");
  tab2d?.setAttribute("aria-selected", "true");
  if (reason) setBanner(reason, true);
  applySvgExplode(state.explodeNow);
}

function show3d() {
  state.mode = "3d";
  if (fallback) fallback.hidden = true;
  if (canvasWrap) canvasWrap.hidden = false;
  tab3d?.setAttribute("aria-selected", "true");
  tab2d?.setAttribute("aria-selected", "false");
  tab3d && (tab3d.disabled = false);
  setBanner("", false);
}

function webglOk() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

function initScene() {
  if (state.renderer) return;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    alpha: false,
    powerPreference: "high-performance",
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.88;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(0xf4e8d3, 1);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new RoomEnvironment();
  scene.environment = pmrem.fromScene(envScene, 0.04).texture;
  scene.environmentIntensity = 0.72;
  envScene.dispose();
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(38, 1, 0.0008, 4);
  camera.position.copy(viewDir).multiplyScalar(0.055);
  camera.lookAt(0, 0.003, 0);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = !REDUCED;
  controls.maxPolarAngle = 1.45;
  controls.minPolarAngle = 0.22;
  controls.minDistance = 0.018;
  controls.maxDistance = 0.4;
  controls.target.set(0, 0.003, 0);
  controls.update();
  controls.saveState();
  controls.addEventListener("start", () => {
    state.userMoved = true;
  });

  const key = new THREE.DirectionalLight("#fff6ea", 1.35);
  key.position.set(0.03, 0.09, 0.04);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -0.04, right: 0.04, top: 0.04, bottom: -0.04, near: 0.01, far: 0.2 });
  scene.add(key);
  scene.add(new THREE.HemisphereLight("#fff6ea", "#8f4e22", 0.35));

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(0.2, 0.2),
    new THREE.ShadowMaterial({ opacity: 0.16 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.002;
  floor.receiveShadow = true;
  scene.add(floor);

  state.renderer = renderer;
  state.scene = scene;
  state.camera = camera;
  state.controls = controls;

  const ro = new ResizeObserver(resize);
  ro.observe(canvasWrap);
  state.ro = ro;
  resize();
}

function resize() {
  if (!state.renderer || !canvasWrap) return;
  const w = canvasWrap.clientWidth || 640;
  const h = Math.max(canvasWrap.clientHeight, 520);
  state.camera.aspect = w / h;
  state.camera.updateProjectionMatrix();
  state.renderer.setSize(w, h, false);
  if (!state.userMoved) frameView();
}

function frameView() {
  if (!state.camera || !state.controls) return;
  if (state.assembly) {
    state.assembly.updateMatrixWorld(true);
    _fitBox.setFromObject(state.assembly);
    _fitBox.getSize(_fitSize);
    _fitBox.getCenter(_fitCenter);
  } else {
    _fitSize.set(0.028, 0.006, 0.028);
    _fitCenter.set(0, 0.003, 0);
  }
  if (!Number.isFinite(_fitCenter.x)) return;
  const halfW = Math.max(_fitSize.x, _fitSize.z, 0.02) * 0.5;
  const halfH = Math.max(_fitSize.y, 0.01) * 0.5;
  const t = Math.tan(THREE.MathUtils.degToRad(state.camera.fov / 2));
  const aspect = Math.max(state.camera.aspect || 1, 0.5);
  const dist = Math.max(halfH / t, halfW / (t * aspect)) * 1.45;
  state.fit.near = dist;
  state.fit.far = dist * 1.7;
  state.controls.target.copy(_fitCenter);
  state.controls.minDistance = dist * 0.35;
  state.controls.maxDistance = Math.max(0.35, dist * 5);
  state.camera.near = Math.max(0.0004, dist / 80);
  state.camera.far = Math.max(2, dist * 30);
  state.camera.updateProjectionMatrix();
}

function autoDistance(k) {
  if (state.userMoved || !state.camera) return;
  const dist = THREE.MathUtils.lerp(state.fit.near, state.fit.far, k);
  state.camera.position.copy(state.controls.target).addScaledVector(viewDir, dist);
}

function resetLabels() {
  if (state.labels) {
    state.labels.items.forEach((it) => {
      it.el.remove();
      it.line.remove();
    });
    state.labels.items = [];
    return state.labels;
  }
  state.labels = new Labels(labelsEl, state.camera, canvas, { margin: 10, gap: 4 });
  return state.labels;
}

function hookExplode(assembly) {
  state.exploder = new Exploder(assembly);
  state.xray = new Xray(assembly);
  const labels = resetLabels();
  assembly.children.forEach((p) => {
    const h = Math.max(0.0004, (p.userData.despiece_mm || 0) * 0.00015 + 0.0008);
    labels.add(p, p.userData.nombre_es, { anchor: [0, h, 0] });
  });
  if (!state.picker) {
    state.picker = new Picker(canvas, state.camera, assembly.children, {
      color: "#B3431B",
      onHover: (p) => {
        if (caption && p) caption.textContent = p.userData.nombre_es || "";
        if (state.labels) {
          state.labels.items.forEach((it) => {
            it.focus = !!p && it.object === p;
          });
        }
      },
      onPick: (p) => {
        if (p) selectPart(p.userData.conjunto);
      },
    });
  } else {
    state.picker.parts = assembly.children;
  }
}

function clearAssembly() {
  resetLabels();
  state.exploder = null;
  state.xray = null;
  if (state.assembly && state.scene) {
    state.scene.remove(state.assembly);
    disposeObject(state.assembly);
  }
  state.assembly = null;
}

function tick(now) {
  if (state.disposed) return;
  state.raf = requestAnimationFrame(tick);
  const dt = Math.min(0.05, (now - (state.last || now)) / 1000);
  state.last = now;
  const k = REDUCED ? 1 : 1 - Math.pow(0.001, dt);
  state.explodeNow += (state.explodeTarget - state.explodeNow) * k;
  if (state.exploder) state.exploder.set(state.explodeNow);
  if (state.mode === "2d") applySvgExplode(state.explodeNow);
  autoDistance(state.explodeNow);
  if (state.controls) state.controls.update();
  if (state.mode === "3d" && state.renderer) {
    state.renderer.render(state.scene, state.camera);
    state.labels?.update();
  }
}

async function loadSvg(url) {
  if (!url || !fallback) return false;
  try {
    const res = await fetch(url);
    if (!res.ok) return false;
    const text = await res.text();
    fallback.innerHTML = text;
    fallback.querySelectorAll("g[data-conjunto]").forEach((g) => {
      g.addEventListener("click", () => selectPart(g.getAttribute("data-conjunto")));
    });
    filterCalibre();
    return true;
  } catch {
    return false;
  }
}

async function loadPayload() {
  const url = host.getAttribute("data-payload");
  if (!url) return null;
  const res = await fetch(url);
  if (!res.ok) return null;
  return res.json();
}

async function mount3d() {
  if (!webglOk()) {
    show2d("No pudimos cargar el 3D, mirá el diagrama 2D.");
    tab3d && (tab3d.disabled = true);
    return;
  }
  initScene();
  const glb = host.getAttribute("data-glb") || "";
  let assembly = null;
  try {
    if (glb) {
      const draco = new DRACOLoader();
      draco.setDecoderPath(DRACO);
      const loader = new GLTFLoader();
      loader.setDRACOLoader(draco);
      const gltf = await loader.loadAsync(glb);
      assembly = regroupGltf(gltf.scene);
    }
  } catch (err) {
    console.warn("GLB no disponible, escena paramétrica", err);
  }
  if (!assembly || !assembly.children.length) {
    state.payload = state.payload || (await loadPayload());
    if (state.payload) assembly = buildProcedural(state.payload, state.calibre);
  }
  if (!assembly || !assembly.children.length) {
    show2d("No pudimos generar el 3D, mirá el diagrama 2D.");
    return;
  }
  clearAssembly();
  state.assembly = assembly;
  state.scene.add(assembly);
  filterCalibre();
  hookExplode(assembly);
  const first = [...assembly.children].filter((c) => c.visible).sort((a, b) => a.userData.orden - b.userData.orden)[0];
  if (first) selectPart(first.userData.conjunto);
  state.userMoved = false;
  frameView();
  autoDistance(0);
  state.controls?.saveState();
  show3d();
  if (!state.raf) tick(performance.now());
}

function dispose() {
  if (state.disposed) return;
  state.disposed = true;
  cancelAnimationFrame(state.raf);
  state.raf = 0;
  state.ro?.disconnect();
  state.controls?.dispose();
  clearAssembly();
  disposeObject(state.scene);
  state.renderer?.dispose();
  state.renderer = null;
  state.scene = null;
  state.camera = null;
  state.controls = null;
  state.picker = null;
}

function setExplode(t) {
  state.explodeTarget = THREE.MathUtils.clamp(t, 0, 1);
  if (REDUCED) state.explodeNow = state.explodeTarget;
  setExplodeUI(state.explodeTarget);
  if (state.mode === "2d") applySvgExplode(state.explodeTarget);
}

slider?.addEventListener("input", () => setExplode(Number(slider.value) / 100));
host.querySelector("[data-visor-armar]")?.addEventListener("click", () => setExplode(0));
host.querySelector("[data-visor-despiezar]")?.addEventListener("click", () => setExplode(1));
host.querySelector("[data-visor-reset]")?.addEventListener("click", () => {
  state.userMoved = false;
  state.controls?.reset();
  setExplode(0);
  frameView();
  autoDistance(0);
});
xBtn?.addEventListener("click", () => {
  const on = xBtn.getAttribute("aria-pressed") !== "true";
  state.xray?.set(on);
  xBtn.setAttribute("aria-pressed", String(on));
});
tab2d?.addEventListener("click", () => show2d("Vista 2D del despiece."));
tab3d?.addEventListener("click", () => {
  if (tab3d.disabled) return;
  show3d();
});
calibreSel?.addEventListener("change", () => {
  state.calibre = calibreSel.value;
  host.setAttribute("data-calibre", state.calibre);
  filterCalibre();
  const vis = [...(state.assembly?.children || [])].filter((c) => c.visible);
  const keep = vis.find((c) => c.userData.conjunto === state.selected) || vis[0];
  if (keep) selectPart(keep.userData.conjunto);
});

async function boot() {
  const estado = host.getAttribute("data-estado") || "listo";
  const svgUrl = host.getAttribute("data-svg") || "";
  const pollUrl = host.getAttribute("data-poll-url") || "";
  const peso = host.getAttribute("data-peso-kb");
  if (peso) {
    tab3d && (tab3d.textContent = "3D · " + peso + " KB");
  }
  const svgOk = await loadSvg(svgUrl);
  if (!svgOk) {
    state.payload = await loadPayload();
    if (state.payload && fallback) {
      fallback.innerHTML = importDummySvg(state.payload).generar;
      fallback.querySelectorAll("g[data-conjunto]").forEach((g) => {
        g.addEventListener("click", () => selectPart(g.getAttribute("data-conjunto")));
      });
    }
  }

  if (estado === "generando") {
    setBanner("Generando modelo…", true);
    if (svgOk) show2d("");
    if (pollUrl && !REDUCED) startPoll(pollUrl);
    else if (pollUrl) startPoll(pollUrl);
    return;
  }
  if (estado === "error") {
    show2d("No pudimos generar el 3D, mirá el diagrama 2D.");
    tab3d && (tab3d.disabled = true);
    return;
  }
  await mount3d();
}

function importDummySvg(payload) {
  const conjuntos = [...(payload.conjuntos || [])].sort((a, b) => b.orden - a.orden);
  const groups = conjuntos
    .map((c, i) => {
      const cy = 40 + i * 48;
      const solo = c.solo_en ? ` data-solo-en="${c.solo_en.join(",")}"` : "";
      return `<g id="conj_${c.slug}" data-conjunto="${c.slug}" data-orden="${c.orden}" data-despiece-mm="${c.despiece_mm}" data-cy="${cy}"${solo}><title>${c.nombre_es}</title><ellipse cx="210" cy="${cy}" rx="${Math.max(20, (c.diametro_mm || 8) * 4)}" ry="10" fill="currentColor" fill-opacity=".2"/><text x="18" y="${cy + 4}" font-size="11">${c.nombre_es}</text></g>`;
    })
    .join("");
  return {
    generar: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 640">${groups}</svg>`,
  };
}

let pollTimer = 0;
function startPoll(url) {
  const tickPoll = async () => {
    try {
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (data.estado === "listo" || data.estado === "error") {
        clearInterval(pollTimer);
        host.setAttribute("data-estado", data.estado);
        if (data.glbUrl) host.setAttribute("data-glb", data.glbUrl);
        if (data.svgUrl) host.setAttribute("data-svg", data.svgUrl);
        if (data.pesoKb) host.setAttribute("data-peso-kb", String(data.pesoKb));
        if (data.estado === "error") {
          show2d("No pudimos generar el 3D, mirá el diagrama 2D.");
          return;
        }
        setBanner("", false);
        if (data.svgUrl) await loadSvg(data.svgUrl);
        await mount3d();
      }
    } catch {
      /* el backend todavía no está */
    }
  };
  pollTimer = setInterval(tickPoll, 3000);
  tickPoll();
}

  if (!canvas) {
    canvas = document.createElement("canvas");
    canvas.id = "gl";
    canvas.setAttribute("aria-label", "Despiece 3D");
    if (canvasWrap) canvasWrap.prepend(canvas);
  }
  window.addEventListener("pagehide", dispose);
  boot();
  return { dispose };
}
