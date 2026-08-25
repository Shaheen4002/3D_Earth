import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls";
import { CSS2DRenderer, CSS2DObject } from "three/examples/jsm/renderers/CSS2DRenderer";
import { getStars } from "./stars";

// --- Scene & Renderer Setup ---
const scene = new THREE.Scene();
const myCanvas = document.querySelector("#box");

const camera = new THREE.PerspectiveCamera(
  25, window.innerWidth / window.innerHeight, 0.1, 1000
);

// The widest thing in the scene is the Moon's orbit (radius 4 + moon radius 0.27).
// We compute the camera distance needed to fit that fully in view for BOTH the
// vertical and horizontal FOV (horizontal FOV shrinks on narrow/portrait screens),
// then use whichever distance is larger so nothing is ever cropped.
const SCENE_FIT_RADIUS = 4.4;

function setCameraDistanceForAspect() {
  const verticalFovRad = THREE.MathUtils.degToRad(camera.fov);
  const horizontalFovRad = 2 * Math.atan(Math.tan(verticalFovRad / 2) * camera.aspect);

  const distanceForVertical = SCENE_FIT_RADIUS / Math.sin(verticalFovRad / 2);
  const distanceForHorizontal = SCENE_FIT_RADIUS / Math.sin(horizontalFovRad / 2);

  camera.position.z = Math.max(distanceForVertical, distanceForHorizontal) * 1.05; // small margin
}

setCameraDistanceForAspect(); // pick a starting zoom that fits the current screen

const renderer = new THREE.WebGLRenderer({ canvas: myCanvas, antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2)); // cap for perf on high-DPI phones
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;

// --- CSS2D Renderer (lets us place real HTML on top of the 3D scene) ---
const labelRenderer = new CSS2DRenderer();
labelRenderer.setSize(window.innerWidth, window.innerHeight);
labelRenderer.domElement.style.position = "absolute";
labelRenderer.domElement.style.top = "0px";
labelRenderer.domElement.style.left = "0px";
labelRenderer.domElement.style.pointerEvents = "none"; // let orbit-drag pass through except on the badge itself
myCanvas.parentElement.style.position = "relative";
myCanvas.parentElement.appendChild(labelRenderer.domElement);

// --- Lighting (Essential for Moon Phases) ---
const ambientLight = new THREE.AmbientLight(0xffffff, 0.3); // Soft base light
scene.add(ambientLight);

const sunLight = new THREE.DirectionalLight(0xffffff, 2.5); // The Sun
sunLight.position.set(10, 5, 10);
scene.add(sunLight);

// --- Earth & Clouds ---
const loader = new THREE.TextureLoader();

const earthGeo = new THREE.IcosahedronGeometry(1, 20);
const earthMat = new THREE.MeshStandardMaterial({
  map: loader.load("./8k_earth_daymap.jpg"),
});
const earth = new THREE.Mesh(earthGeo, earthMat);
scene.add(earth);

const cloudGeo = new THREE.SphereGeometry(1.02, 32, 32);
const cloudMat = new THREE.MeshStandardMaterial({
  map: loader.load("./earthcloudmap.jpg"),
  transparent: true,
  opacity: 0.4,
  blending: THREE.AdditiveBlending,
});
const clouds = new THREE.Mesh(cloudGeo, cloudMat);
scene.add(clouds);

// --- Moon ---
// Drop your moon texture image in this folder and update the filename below
// (common names: "moon.jpg", "8k_moon.jpg", "lroc_color_poles.jpg")
const moonOrbit = new THREE.Object3D(); // pivot point Earth sits at the center of
scene.add(moonOrbit);

const moonGeo = new THREE.SphereGeometry(0.27, 32, 32); // ~0.27x Earth's radius, like the real Moon
const moonMat = new THREE.MeshStandardMaterial({
  map: loader.load("./moon.jpg"),
});
const moon = new THREE.Mesh(moonGeo, moonMat);
moon.position.set(4, 0, 0); // orbit distance from Earth's center
moonOrbit.add(moon);

// --- Portfolio Badge (a little satellite carrying a link around Earth) ---
const badgeOrbit = new THREE.Object3D();
badgeOrbit.rotation.x = THREE.MathUtils.degToRad(18); // tilt its orbital plane so it reads as separate from the Moon
scene.add(badgeOrbit);

// Thin ring so the badge's orbit path is visible
const badgeOrbitRadius = 2.4;
const orbitRingGeo = new THREE.RingGeometry(badgeOrbitRadius - 0.004, badgeOrbitRadius + 0.004, 128);
const orbitRingMat = new THREE.MeshBasicMaterial({
  color: 0x4fc3f7,
  side: THREE.DoubleSide,
  transparent: true,
  opacity: 0.35,
});
const orbitRing = new THREE.Mesh(orbitRingGeo, orbitRingMat);
orbitRing.rotation.x = Math.PI / 2;
badgeOrbit.add(orbitRing);

// Small satellite model that carries the label (body + solar panels + antenna)
const satellite = new THREE.Group();
satellite.position.set(badgeOrbitRadius, 0, 0);
badgeOrbit.add(satellite);

const satMetalMat = new THREE.MeshStandardMaterial({
  color: 0xcfd8dc,
  metalness: 0.8,
  roughness: 0.35,
});
const satPanelMat = new THREE.MeshStandardMaterial({
  color: 0x1565c0,
  metalness: 0.6,
  roughness: 0.3,
  emissive: 0x0d47a1,
  emissiveIntensity: 0.15,
});

// Body
const satBody = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.14), satMetalMat);
satellite.add(satBody);

// Solar panels (one on each side, on a thin strut)
const panelGeo = new THREE.BoxGeometry(0.22, 0.005, 0.09);
const strutGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.06, 8);

const leftStrut = new THREE.Mesh(strutGeo, satMetalMat);
leftStrut.rotation.z = Math.PI / 2;
leftStrut.position.set(-0.075, 0, 0);
satellite.add(leftStrut);

const leftPanel = new THREE.Mesh(panelGeo, satPanelMat);
leftPanel.position.set(-0.19, 0, 0);
satellite.add(leftPanel);

const rightStrut = new THREE.Mesh(strutGeo, satMetalMat);
rightStrut.rotation.z = Math.PI / 2;
rightStrut.position.set(0.075, 0, 0);
satellite.add(rightStrut);

const rightPanel = new THREE.Mesh(panelGeo, satPanelMat);
rightPanel.position.set(0.19, 0, 0);
satellite.add(rightPanel);

// Antenna
const antenna = new THREE.Mesh(
  new THREE.CylinderGeometry(0.003, 0.003, 0.1, 6),
  satMetalMat
);
antenna.position.set(0, 0.09, -0.05);
antenna.rotation.x = THREE.MathUtils.degToRad(20);
satellite.add(antenna);

// Dish
const dish = new THREE.Mesh(
  new THREE.SphereGeometry(0.03, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
  satMetalMat
);
dish.position.set(0, 0, 0.09);
dish.rotation.x = Math.PI;
satellite.add(dish);

const satelliteGlow = new THREE.PointLight(0x4fc3f7, 1.2, 0.8);
satellite.add(satelliteGlow);

// The clickable HTML badge, anchored to the satellite in 3D space
const badgeEl = document.createElement("a");
badgeEl.href = "https://shaheensharba.netlify.app/";
badgeEl.target = "_blank";
badgeEl.rel = "noopener noreferrer";
badgeEl.textContent = "View my Portfolio";
badgeEl.className = "portfolio-badge";
badgeEl.style.pointerEvents = "auto";
badgeEl.style.padding = "6px 14px";
badgeEl.style.borderRadius = "999px";
badgeEl.style.background = "rgba(10, 20, 40, 0.75)";
badgeEl.style.border = "1px solid #4fc3f7";
badgeEl.style.color = "#e8f6ff";
badgeEl.style.fontFamily = "Arial, sans-serif";
badgeEl.style.fontSize = "13px";
badgeEl.style.whiteSpace = "nowrap";
badgeEl.style.textDecoration = "none";
badgeEl.style.boxShadow = "0 0 12px rgba(79, 195, 247, 0.8)";
badgeEl.style.cursor = "pointer";
badgeEl.style.transition = "transform 0.2s ease, box-shadow 0.2s ease, opacity 0.5s ease";
badgeEl.style.animation = "portfolioBadgePulse 2s ease-in-out infinite";

// Inject the keyframes once (fades out then back in, once per second)
const badgeStyle = document.createElement("style");
badgeStyle.textContent = `
  @keyframes portfolioBadgePulse {
    0%, 40% { opacity: 1; }
    50% { opacity: 0; }
    90%, 100% { opacity: 1; }
  }
`;
document.head.appendChild(badgeStyle);
badgeEl.addEventListener("mouseenter", () => {
  badgeEl.style.transform = "scale(1.08)";
  badgeEl.style.boxShadow = "0 0 22px rgba(79, 195, 247, 1)";
});
badgeEl.addEventListener("mouseleave", () => {
  badgeEl.style.transform = "scale(1)";
  badgeEl.style.boxShadow = "0 0 12px rgba(79, 195, 247, 0.8)";
});

const badgeLabel = new CSS2DObject(badgeEl);
badgeLabel.position.set(0, 0.2, 0); // sits above the satellite body
satellite.add(badgeLabel);

// --- Stars ---
const stars = getStars({ numStars: 50000 });
scene.add(stars);

// --- Animation Loop ---
function animate() {
  requestAnimationFrame(animate);

  // Rotate Earth and Clouds
  earth.rotation.y += 0.0015;
  clouds.rotation.y += 0.002;

  // Orbit the Moon around Earth, and spin it on its own axis
  moonOrbit.rotation.y += 0.0035;
  moon.rotation.y += 0.001;

  // Orbit the portfolio badge/satellite around Earth, with a gentle tumble/float
  badgeOrbit.rotation.z += 0.006;
  satellite.rotation.y += 0.01;
  satellite.position.y = Math.sin(Date.now() * 0.0015) * 0.06; // slow bob for a "floating" feel

  controls.update();
  renderer.render(scene, camera);
  labelRenderer.render(scene, camera);
}

// Handle Window Resize
// We size off window.innerWidth/innerHeight rather than the canvas's own
// clientWidth/clientHeight — on some mobile browsers the canvas can report a
// stale/zero size for a moment while 100dvh is still settling, which left the
// scene stuck at the wrong aspect ratio (looked "cut off"). The window's
// dimensions are always accurate immediately.
function resizeScene() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  if (width === 0 || height === 0) return;

  camera.aspect = width / height;
  setCameraDistanceForAspect();
  camera.updateProjectionMatrix();

  renderer.setSize(width, height);
  labelRenderer.setSize(width, height);
}

const resizeObserver = new ResizeObserver(() => resizeScene());
resizeObserver.observe(myCanvas);
resizeObserver.observe(document.body);

window.addEventListener('resize', resizeScene);
window.addEventListener('orientationchange', resizeScene);

// Safety net: mobile browsers often adjust the visible viewport (address bar
// show/hide) a moment after the page loads, changing 100dvh after our first
// paint. Re-check a couple of times shortly after load to catch that.
window.addEventListener('load', resizeScene);
setTimeout(resizeScene, 300);
setTimeout(resizeScene, 1000);

animate();