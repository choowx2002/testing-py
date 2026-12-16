import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { ZONES, ZONE_BY_ID } from "./data/layout.js";
import { buildRoom } from "./scene/room.js";

const DEG = Math.PI / 180;
const DIST = 26;

// `shiftUp` / `shiftRight` nudge the model on screen (metres) so it clears the HUD.
const VIEWS = {
  iso: {
    az: 21,
    el: 42.5,
    zoom: 0.975,
    target: [3.0, 0.22, 3.44],
    shiftUp: 0.29,
    fitWidth: 9.0,
    narrowLift: 74,
  },
  top: {
    az: 0,
    el: 89.9,
    zoom: 1.07,
    target: [3.0, 0.0, 3.8],
    shiftUp: 0,
    fitWidth: 6.8,
    narrowLift: 58,
    mediumScale: 0.73,
    mediumRight: 0,
  },
  sw: {
    az: -32,
    el: 45,
    zoom: 0.84,
    target: [3.0, 0.2, 3.5],
    shiftUp: 0.28,
    shiftRight: 0.12,
    fitWidth: 8.9,
    narrowLift: 74,
  },
};

/** Camera preset for zooming into one zone (the zone's plan width + context fits narrow screens). */
function zoneFocusSpec(zone) {
  return {
    target: zone.focus,
    az: VIEWS.iso.az,
    el: zone.focusEl ?? VIEWS.iso.el,
    zoom: zone.focusZoom ?? 1.78,
    fitWidth: zone.bounds.x1 - zone.bounds.x0 + 1.2,
    shiftUp: 0.1,
    narrowLift: 40,
  };
}

const OVERVIEW = {
  eyebrow: "OVERVIEW · 场景说明",
  code: "DETAIL · 02",
  title: "四区落位，围炉区先行细化",
  desc: "四区墙体和主要家具沿用灰模落位。这一阶段先把围炉区做成完整场景：绿色被布被炉、棕红织纹地毯、白色坐垫，以及果篮、茶杯、零食、手机、纸巾盒与叠书，并用程序化纹理和暖光贴近日式室内动画质感。",
  tags: ["围炉区细化", "程序化织物", "暖光氛围", "其余区保留体块"],
  hint: "点击左侧分区、场景标签或地面查看",
};

/* ------------------------------------------------------------------ */
/* DOM                                                                 */
/* ------------------------------------------------------------------ */
const canvas = document.querySelector("#scene");
const zoneListEl = document.querySelector("#zoneList");
const labelsLayer = document.querySelector("#labelsLayer");
const detailEl = document.querySelector("#detailPanel");
const detailEyebrow = document.querySelector("#detailEyebrow");
const detailCode = document.querySelector("#detailCode");
const detailTitle = document.querySelector("#detailTitle");
const detailDesc = document.querySelector("#detailDesc");
const detailTags = document.querySelector("#detailTags");
const detailHint = document.querySelector("#detailHint");
const focusBtn = document.querySelector("#focusBtn");
const viewbar = document.querySelector("#viewbar");
const labelToggle = document.querySelector("#toggleLabels");
const resetViewBtn = document.querySelector("#resetView");
const openReferenceBtn = document.querySelector("#openReference");
const drawer = document.querySelector("#compareDrawer");
const scrim = document.querySelector("#drawerScrim");
const closeReferenceBtn = document.querySelector("#closeReference");

zoneListEl.innerHTML = ZONES.map(
  (zone) => `
    <button type="button" class="zone-row" data-zone="${zone.id}" aria-pressed="false">
      <span class="zone-idx">${zone.index}</span>
      <span class="zone-name">${zone.name}<small>${zone.en}</small></span>
      <span class="zone-size">${zone.size}</span>
    </button>`,
).join("");

labelsLayer.innerHTML = ZONES.map(
  (zone) => `
    <button type="button" class="zone-label" data-zone="${zone.id}" aria-label="查看${zone.name}" title="${zone.name} · ${zone.en}">
      <span class="zl-no">${zone.index}</span>
      <span class="zl-name">${zone.name}</span>
    </button>`,
).join("");

const zoneRows = new Map(
  [...zoneListEl.querySelectorAll(".zone-row")].map((el) => [el.dataset.zone, el]),
);
const zoneLabels = new Map(
  [...labelsLayer.querySelectorAll(".zone-label")].map((el) => [el.dataset.zone, el]),
);

/* ------------------------------------------------------------------ */
/* State                                                               */
/* ------------------------------------------------------------------ */
let activeZone = null;
let focusedZone = null;
let hover3D = null;
let hoverUI = null;
let activeView = "iso";
let labelsVisible = true;
let camTween = null;

/* ------------------------------------------------------------------ */
/* Renderer / scene / camera                                           */
/* ------------------------------------------------------------------ */
let renderer;
try {
  renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
  });
} catch (error) {
  console.error(error);
  document.body.classList.add("no-webgl");
  const loader = document.querySelector("#loader");
  if (loader) loader.remove();
  throw error;
}

renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.setClearColor(0x000000, 0);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.04;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();

const camera = new THREE.OrthographicCamera(-5, 5, 5, -5, 0.1, 90);
let frustumHeight = 9.3;

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const aspect = w / h;

  if (aspect < 0.75) frustumHeight = 12.2;
  else if (aspect < 1.15) frustumHeight = 11.0;
  else if (aspect < 1.4) frustumHeight = 10.0;
  else frustumHeight = 9.3;

  camera.left = (-frustumHeight * aspect) / 2;
  camera.right = (frustumHeight * aspect) / 2;
  camera.top = frustumHeight / 2;
  camera.bottom = -frustumHeight / 2;
  camera.updateProjectionMatrix();

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(w, h, false);
}

function offsetFor(azDeg, elDeg, dist = DIST) {
  const az = azDeg * DEG;
  const el = elDeg * DEG;
  return new THREE.Vector3(
    Math.sin(az) * Math.cos(el) * dist,
    Math.sin(el) * dist,
    Math.cos(az) * Math.cos(el) * dist,
  );
}

resize();

/* ------------------------------------------------------------------ */
/* Room + lighting                                                     */
/* ------------------------------------------------------------------ */
const room = buildRoom();
scene.add(room.root);

// Raise texture anisotropy to the renderer's supported value.
{
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  if (room.floor.material.map) {
    room.floor.material.map.anisotropy = Math.min(8, maxAniso);
    room.floor.material.map.needsUpdate = true;
  }
}

const hemi = new THREE.HemisphereLight(0xfff4e4, 0x2a2a2f, 1.12);
scene.add(hemi);

const keyLight = new THREE.DirectionalLight(0xffe9cf, 2.6);
keyLight.position.set(-3.6, 13.5, -3.2);
keyLight.target.position.set(3.0, 0.35, 3.55);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.left = -6.8;
keyLight.shadow.camera.right = 6.8;
keyLight.shadow.camera.top = 7.4;
keyLight.shadow.camera.bottom = -7.4;
keyLight.shadow.camera.near = 1;
keyLight.shadow.camera.far = 34;
keyLight.shadow.bias = -0.00035;
keyLight.shadow.normalBias = 0.028;
keyLight.shadow.radius = 2.6;
scene.add(keyLight, keyLight.target);

const fillLight = new THREE.DirectionalLight(0xbdd1ef, 0.42);
fillLight.position.set(9.5, 5.5, 10.5);
fillLight.target.position.set(3.0, 0.4, 3.5);
scene.add(fillLight, fillLight.target);

const ambient = new THREE.AmbientLight(0xffffff, 0.17);
scene.add(ambient);

// Soft warm pool over the kotatsu anchors the Phase 02 detail zone.
const loungeGlow = new THREE.PointLight(0xffd2a0, 3.2, 3.8, 2);
loungeGlow.position.set(1.15, 1.2, 4.95);
scene.add(loungeGlow);

/* ------------------------------------------------------------------ */
/* Controls                                                            */
/* ------------------------------------------------------------------ */
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.085;
controls.rotateSpeed = 0.62;
controls.zoomSpeed = 0.85;
controls.panSpeed = 0.82;
controls.screenSpacePanning = true;
controls.minZoom = 0.42;
controls.maxZoom = 4.2;
controls.minPolarAngle = 0.001;
controls.maxPolarAngle = Math.PI / 2 - 0.035;

/** Screen-up direction for an orthographic camera at this azimuth/elevation. */
function upVec(azDeg, elDeg) {
  const az = azDeg * DEG;
  const el = elDeg * DEG;
  return new THREE.Vector3(-Math.sin(az) * Math.sin(el), Math.cos(el), -Math.cos(az) * Math.sin(el));
}

/** Screen-right direction for an orthographic camera at this azimuth. */
function rightVec(azDeg) {
  const az = azDeg * DEG;
  return new THREE.Vector3(Math.cos(az), 0, -Math.sin(az));
}

/**
 * Resolve a camera spec into a pivot target, camera position and zoom.
 * On narrow portrait viewports the zoom is capped so the given plan width
 * fits, and the model is lifted clear of the bottom control stack.
 */
function resolvePose({
  target,
  az,
  el,
  zoom = 1,
  fitWidth = 9,
  shiftUp = 0,
  shiftRight = 0,
  narrowLift = 0,
  mediumScale = 0.84,
  mediumRight = 0.24,
}) {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const aspect = w / h;
  const visibleWidthAtZoom1 = frustumHeight * aspect;
  let fittedZoom = fitWidth ? Math.min(zoom, visibleWidthAtZoom1 / (fitWidth * 1.06)) : zoom;

  // Mid-size desktops sit between the tall side panels; ease the scale slightly
  // so the model reads clear of both panels without a separate HUD layout.
  let extraRight = 0;
  if (w >= 921 && w < 1200) {
    fittedZoom *= mediumScale;
    extraRight = mediumRight;
  }

  let up = shiftUp;
  let right = shiftRight + extraRight;
  if (aspect < 0.8) {
    right = extraRight;
    const pxPerMetre = (fittedZoom * h) / frustumHeight;
    up += narrowLift / Math.max(pxPerMetre, 1);
  }

  const pivot = (target instanceof THREE.Vector3 ? target.clone() : new THREE.Vector3(...target))
    .addScaledVector(upVec(az, el), -up)
    .addScaledVector(rightVec(az), -right);
  return { target: pivot, position: pivot.clone().add(offsetFor(az, el)), zoom: fittedZoom };
}

function placePose(pose) {
  camera.position.copy(pose.position);
  camera.zoom = pose.zoom;
  camera.updateProjectionMatrix();
  controls.target.copy(pose.target);
  camera.lookAt(pose.target);
  controls.update();
}

function placeCamera(spec) {
  placePose(resolvePose(spec));
}

placeCamera(VIEWS.iso);

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function cancelTween() {
  if (!camTween) return;
  camTween = null;
  controls.enabled = true;
  controls.update();
}

function tweenCamera({ duration = 900, ...spec }) {
  const pose = resolvePose(spec);
  camTween = {
    elapsed: 0,
    duration,
    fromPos: camera.position.clone(),
    toPos: pose.position,
    fromTarget: controls.target.clone(),
    toTarget: pose.target,
    fromZoom: camera.zoom,
    toZoom: pose.zoom,
  };
  controls.enabled = false;
}

function updateTween(dt) {
  if (!camTween) return;
  camTween.elapsed += dt * 1000;
  const raw = Math.min(camTween.elapsed / camTween.duration, 1);
  const e = easeInOutCubic(raw);
  camera.position.lerpVectors(camTween.fromPos, camTween.toPos, e);
  controls.target.lerpVectors(camTween.fromTarget, camTween.toTarget, e);
  camera.zoom = THREE.MathUtils.lerp(camTween.fromZoom, camTween.toZoom, e);
  camera.updateProjectionMatrix();
  camera.lookAt(controls.target);

  if (raw >= 1) {
    camTween = null;
    controls.enabled = true;
    controls.update();
  }
}

/* ------------------------------------------------------------------ */
/* UI sync                                                             */
/* ------------------------------------------------------------------ */
function syncViewButtons() {
  for (const btn of viewbar.querySelectorAll("[data-view]")) {
    const isActive = btn.dataset.view === activeView;
    btn.classList.toggle("is-active", isActive);
    btn.setAttribute("aria-pressed", String(isActive));
  }
}

function refreshZoneVisuals() {
  const hoverId = hover3D || hoverUI;
  for (const zone of ZONES) {
    const selected = activeZone === zone.id;
    const hovered = hoverId === zone.id;
    room.updateZoneVisual(zone.id, { hovered, selected });
    const row = zoneRows.get(zone.id);
    const label = zoneLabels.get(zone.id);
    row.classList.toggle("is-active", selected);
    row.classList.toggle("is-hover", hovered);
    row.setAttribute("aria-pressed", String(selected));
    label.classList.toggle("is-active", selected);
    label.classList.toggle("is-hover", hovered);
  }
}

function updateDetailFocus() {
  focusBtn.hidden = !activeZone;
  if (activeZone) {
    const focused = focusedZone === activeZone;
    focusBtn.textContent = focused ? "返回全景" : "聚焦该区";
    detailHint.textContent = focused ? "已拉近至该分区 · 可继续拖拽旋转" : "点击“聚焦该区”拉近查看";
  } else {
    detailHint.textContent = OVERVIEW.hint;
  }
}

function updateDetail() {
  const zone = activeZone ? ZONE_BY_ID[activeZone] : null;
  if (zone) {
    detailEyebrow.textContent = `ZONE ${zone.index} · ${zone.en}`;
    detailCode.textContent = zone.size;
    detailTitle.textContent = zone.title;
    detailDesc.textContent = zone.desc;
    detailTags.innerHTML = zone.tags.map((tag) => `<span>${tag}</span>`).join("");
  } else {
    detailEyebrow.textContent = OVERVIEW.eyebrow;
    detailCode.textContent = OVERVIEW.code;
    detailTitle.textContent = OVERVIEW.title;
    detailDesc.textContent = OVERVIEW.desc;
    detailTags.innerHTML = OVERVIEW.tags.map((tag) => `<span>${tag}</span>`).join("");
  }
  updateDetailFocus();
}

function selectZone(zoneId, { toggle = true } = {}) {
  const wasFocused = focusedZone !== null;
  const next = toggle && activeZone === zoneId ? null : zoneId;
  activeZone = next;

  if (focusedZone && focusedZone !== activeZone) {
    focusedZone = null;
    if (!activeZone) {
      // Leaving a focused zone through deselection returns to the overview frame.
      goView("iso");
    } else if (wasFocused) {
      // Jumping between zones while zoomed in keeps the focused inspection going.
      focusActiveZone();
    }
  }

  // On touch / narrow layouts the detail panel is hidden, so selecting a zone
  // zooms straight into it; selecting it again steps back out to the overview.
  const compact = window.matchMedia("(max-width: 920px)").matches;
  if (compact && activeZone && focusedZone !== activeZone) {
    focusActiveZone();
  }

  refreshZoneVisuals();
  updateDetail();
}

function goView(viewId, { duration, immediate = false } = {}) {
  const view = VIEWS[viewId];
  if (!view) return;
  activeView = viewId;
  focusedZone = null;
  syncViewButtons();
  updateDetailFocus();
  if (immediate) {
    cancelTween();
    placeCamera(view);
    return;
  }
  tweenCamera({
    target: view.target,
    az: view.az,
    el: view.el,
    zoom: view.zoom,
    fitWidth: view.fitWidth,
    shiftUp: view.shiftUp,
    shiftRight: view.shiftRight,
    narrowLift: view.narrowLift,
    mediumScale: view.mediumScale,
    mediumRight: view.mediumRight,
    duration: duration ?? (viewId === "top" ? 1040 : 920),
  });
}

function focusActiveZone({ immediate = false } = {}) {
  if (!activeZone) return;
  const zone = ZONE_BY_ID[activeZone];
  focusedZone = activeZone;
  activeView = null;
  syncViewButtons();
  updateDetailFocus();
  const shot = { ...zoneFocusSpec(zone), duration: 900 };
  if (immediate) {
    cancelTween();
    placeCamera(shot);
  } else {
    tweenCamera(shot);
  }
}

function markManualCamera() {
  if (activeView !== null || focusedZone !== null) {
    activeView = null;
    if (focusedZone && activeZone !== focusedZone) focusedZone = null;
    syncViewButtons();
    updateDetailFocus();
  }
}

function setHoverUI(zoneId) {
  if (hoverUI === zoneId) return;
  hoverUI = zoneId;
  refreshZoneVisuals();
}

function toggleLabels() {
  labelsVisible = !labelsVisible;
  labelsLayer.classList.toggle("is-hidden", !labelsVisible);
  labelToggle.classList.toggle("is-active", labelsVisible);
  labelToggle.setAttribute("aria-pressed", String(labelsVisible));
}

function setDrawer(open) {
  document.body.classList.toggle("drawer-open", open);
  drawer.setAttribute("aria-hidden", String(!open));
  openReferenceBtn.setAttribute("aria-expanded", String(open));
  scrim.setAttribute("aria-hidden", String(!open));
  if (open) {
    closeReferenceBtn.focus({ preventScroll: true });
  } else {
    openReferenceBtn.focus({ preventScroll: true });
  }
}

/* ------------------------------------------------------------------ */
/* DOM events                                                          */
/* ------------------------------------------------------------------ */
for (const [zoneId, row] of zoneRows) {
  row.addEventListener("pointerenter", () => setHoverUI(zoneId));
  row.addEventListener("pointerleave", () => setHoverUI(null));
  row.addEventListener("focus", () => setHoverUI(zoneId));
  row.addEventListener("blur", () => setHoverUI(null));
  row.addEventListener("click", () => selectZone(zoneId));
}

for (const [zoneId, label] of zoneLabels) {
  label.addEventListener("pointerenter", () => setHoverUI(zoneId));
  label.addEventListener("pointerleave", () => setHoverUI(null));
  label.addEventListener("focus", () => setHoverUI(zoneId));
  label.addEventListener("blur", () => setHoverUI(null));
  label.addEventListener("click", (event) => {
    event.stopPropagation();
    selectZone(zoneId);
  });
}

viewbar.addEventListener("click", (event) => {
  const btn = event.target.closest("[data-view]");
  if (!btn) return;
  goView(btn.dataset.view);
});

focusBtn.addEventListener("click", () => {
  if (!activeZone) return;
  if (focusedZone === activeZone) {
    goView("iso");
  } else {
    focusActiveZone();
  }
});

labelToggle.addEventListener("click", toggleLabels);
resetViewBtn.addEventListener("click", () => goView("iso"));
openReferenceBtn.addEventListener("click", () => setDrawer(true));
closeReferenceBtn.addEventListener("click", () => setDrawer(false));
scrim.addEventListener("click", () => setDrawer(false));

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    if (document.body.classList.contains("drawer-open")) {
      setDrawer(false);
    } else if (activeZone) {
      selectZone(activeZone);
    }
    return;
  }
  if (document.body.classList.contains("drawer-open")) return;
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  if (event.target instanceof HTMLElement && ["INPUT", "TEXTAREA"].includes(event.target.tagName)) return;

  const index = Number(event.key);
  if (index >= 1 && index <= ZONES.length) {
    selectZone(ZONES[index - 1].id, { toggle: false });
  } else if (event.key.toLowerCase() === "v") {
    const order = ["iso", "top", "sw"];
    goView(order[(order.indexOf(activeView) + 1) % order.length] || "iso");
  } else if (event.key.toLowerCase() === "l") {
    toggleLabels();
  }
});

/* ------------------------------------------------------------------ */
/* Canvas picking + orbit interaction                                  */
/* ------------------------------------------------------------------ */
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
let pointerState = null;

function pickZone(clientX, clientY) {
  const rect = renderer.domElement.getBoundingClientRect();
  ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(ndc, camera);
  const hits = raycaster.intersectObjects(room.pickMeshes, false);
  return hits.length ? hits[0].object.userData.zoneId : null;
}

// Capture phase so a tween is cancelled before OrbitControls sees the pointer.
canvas.addEventListener("pointerdown", cancelTween, { capture: true });

canvas.addEventListener("pointerdown", (event) => {
  pointerState = {
    x: event.clientX,
    y: event.clientY,
    button: event.button,
    moved: false,
    pointerId: event.pointerId,
  };
  if (event.button === 0) canvas.classList.add("is-grabbing");
});

window.addEventListener("pointermove", (event) => {
  if (pointerState && event.pointerId === pointerState.pointerId) {
    const dx = event.clientX - pointerState.x;
    const dy = event.clientY - pointerState.y;
    if (!pointerState.moved && Math.hypot(dx, dy) > 6) {
      pointerState.moved = true;
      markManualCamera();
    }
  }

  if (event.target === canvas) {
    const zone = pickZone(event.clientX, event.clientY);
    if (zone !== hover3D) {
      hover3D = zone;
      refreshZoneVisuals();
    }
    canvas.style.cursor = zone ? "pointer" : pointerState?.moved ? "grabbing" : "grab";
  } else if (hover3D !== null) {
    hover3D = null;
    refreshZoneVisuals();
  }
});

window.addEventListener("pointerup", (event) => {
  if (!pointerState) return;
  const state = pointerState;
  pointerState = null;
  canvas.classList.remove("is-grabbing");
  if (event.target !== canvas) return;

  if (event.button === 0 && !state.moved) {
    const zone = pickZone(event.clientX, event.clientY);
    if (zone) {
      selectZone(zone);
    } else if (activeZone) {
      selectZone(activeZone);
    }
  }
  if (event.target === canvas) {
    hover3D = pickZone(event.clientX, event.clientY);
    refreshZoneVisuals();
    canvas.style.cursor = hover3D ? "pointer" : "grab";
  }
});

canvas.addEventListener("pointerleave", () => {
  if (hover3D !== null) {
    hover3D = null;
    refreshZoneVisuals();
  }
});

canvas.addEventListener(
  "wheel",
  () => {
    cancelTween();
    markManualCamera();
  },
  { passive: true },
);

canvas.addEventListener("contextmenu", (event) => event.preventDefault());

/* ------------------------------------------------------------------ */
/* Projected zone labels                                               */
/* ------------------------------------------------------------------ */
const labelVector = new THREE.Vector3();

function updateLabels() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  for (const zone of ZONES) {
    const el = zoneLabels.get(zone.id);
    labelVector.set(zone.label[0], 0.16, zone.label[1]).project(camera);
    const x = (labelVector.x * 0.5 + 0.5) * w;
    const y = (-labelVector.y * 0.5 + 0.5) * h;
    el.style.left = `${x.toFixed(1)}px`;
    el.style.top = `${y.toFixed(1)}px`;
  }
}

/* ------------------------------------------------------------------ */
/* Animation loop                                                      */
/* ------------------------------------------------------------------ */
let lastTime = performance.now();
let firstFrameRendered = false;

function frame(now) {
  const realDt = Math.min(Math.max((now - lastTime) / 1000, 0), 0.5);
  lastTime = now;
  const dt = Math.min(realDt, 0.05);

  if (camTween) {
    updateTween(realDt);
  } else {
    controls.update();
  }
  room.tickZoneVisuals(dt);
  updateLabels();
  renderer.render(scene, camera);

  if (!firstFrameRendered) {
    firstFrameRendered = true;
    requestAnimationFrame(() => {
      document.body.classList.add("is-ready");
      window.setTimeout(() => {
        const loader = document.querySelector("#loader");
        if (loader) loader.remove();
      }, 700);
    });
  }
}

window.addEventListener("resize", () => {
  resize();
  if (camTween) cancelTween();
  if (focusedZone && ZONE_BY_ID[focusedZone]) {
    placeCamera(zoneFocusSpec(ZONE_BY_ID[focusedZone]));
  } else if (activeView && VIEWS[activeView]) {
    placeCamera(VIEWS[activeView]);
  }
});

renderer.setAnimationLoop(frame);

// Expose a small read-only debug handle for verification / screenshots.
window.__KAGEURA_ROOM__ = {
  scene,
  camera,
  renderer,
  controls,
  room,
  goView,
  selectZone,
  focusActiveZone,
  snapView: (viewId) => goView(viewId, { immediate: true }),
  getState: () => ({ activeZone, focusedZone, activeView, labelsVisible }),
};
