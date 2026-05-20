import * as THREE from "three";

/* =========================================================
   Three.js animated background for Rafael's bio
   - Starfield particles
   - Floating geometries (icosahedron, torus knot, pokeball-ish sphere, code-octahedron)
   - Mouse parallax + smooth scroll-driven camera motion
   - Resize-safe & throttled
========================================================= */

const canvas = document.getElementById("bg-canvas");
const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
).matches;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x07070d, 0.05);

const camera = new THREE.PerspectiveCamera(
    60,
    window.innerWidth / window.innerHeight,
    0.1,
    100
);
camera.position.set(0, 0, 8);

const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x000000, 0);

/* ---------- Lights ---------- */
const ambient = new THREE.AmbientLight(0xffffff, 0.35);
scene.add(ambient);

const purpleLight = new THREE.PointLight(0x7c5cff, 2.4, 30);
purpleLight.position.set(-4, 3, 4);
scene.add(purpleLight);

const cyanLight = new THREE.PointLight(0x18d6ff, 2.0, 30);
cyanLight.position.set(4, -2, 5);
scene.add(cyanLight);

const pinkLight = new THREE.PointLight(0xff4d8d, 1.4, 25);
pinkLight.position.set(0, -4, 2);
scene.add(pinkLight);

/* ---------- Starfield particles ---------- */
function createStarfield(count = 1400) {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const palette = [
        new THREE.Color(0x7c5cff),
        new THREE.Color(0x18d6ff),
        new THREE.Color(0xff4d8d),
        new THREE.Color(0xffffff),
    ];

    for (let i = 0; i < count; i++) {
        const i3 = i * 3;
        const radius = 8 + Math.random() * 22;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);

        positions[i3] = radius * Math.sin(phi) * Math.cos(theta);
        positions[i3 + 1] = radius * Math.sin(phi) * Math.sin(theta);
        positions[i3 + 2] = radius * Math.cos(phi);

        const c = palette[Math.floor(Math.random() * palette.length)];
        colors[i3] = c.r;
        colors[i3 + 1] = c.g;
        colors[i3 + 2] = c.b;
    }

    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
        size: 0.05,
        sizeAttenuation: true,
        vertexColors: true,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
    });

    return new THREE.Points(geo, mat);
}

const stars = createStarfield(prefersReducedMotion ? 600 : 1400);
scene.add(stars);

/* ---------- Floating shapes ---------- */
const floatingObjects = [];

function addFloater(geometry, materialOptions, position, rotationSpeed) {
    const material = new THREE.MeshStandardMaterial({
        roughness: 0.25,
        metalness: 0.6,
        ...materialOptions,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(position.x, position.y, position.z);
    mesh.userData = {
        baseY: position.y,
        baseX: position.x,
        rotationSpeed,
        phase: Math.random() * Math.PI * 2,
        floatAmp: 0.3 + Math.random() * 0.4,
        floatSpeed: 0.6 + Math.random() * 0.6,
    };
    scene.add(mesh);
    floatingObjects.push(mesh);
    return mesh;
}

addFloater(
    new THREE.IcosahedronGeometry(0.9, 0),
    { color: 0x7c5cff, emissive: 0x2a1a6e, emissiveIntensity: 0.6 },
    { x: -3.5, y: 1.2, z: -1 },
    { x: 0.004, y: 0.006, z: 0.002 }
);

addFloater(
    new THREE.TorusKnotGeometry(0.55, 0.18, 100, 16),
    { color: 0x18d6ff, emissive: 0x0a3a4a, emissiveIntensity: 0.5 },
    { x: 3.8, y: -1.0, z: -2 },
    { x: 0.006, y: 0.008, z: 0.003 }
);

addFloater(
    new THREE.SphereGeometry(0.75, 32, 32),
    { color: 0xff4d8d, emissive: 0x5a1a35, emissiveIntensity: 0.55 },
    { x: 4.2, y: 2.6, z: -3 },
    { x: 0.003, y: 0.005, z: 0.002 }
);

addFloater(
    new THREE.OctahedronGeometry(0.7, 0),
    { color: 0xffce3a, emissive: 0x5a4a10, emissiveIntensity: 0.5 },
    { x: -4.0, y: -2.0, z: -2 },
    { x: 0.005, y: 0.004, z: 0.003 }
);

addFloater(
    new THREE.DodecahedronGeometry(0.55, 0),
    { color: 0x29d398, emissive: 0x0e4030, emissiveIntensity: 0.4 },
    { x: 0, y: 3.4, z: -4 },
    { x: 0.004, y: 0.007, z: 0.002 }
);

/* ---------- Mouse parallax ---------- */
const mouse = { x: 0, y: 0, tx: 0, ty: 0 };

window.addEventListener(
    "pointermove",
    (e) => {
        mouse.tx = (e.clientX / window.innerWidth) * 2 - 1;
        mouse.ty = -((e.clientY / window.innerHeight) * 2 - 1);
    },
    { passive: true }
);

/* ---------- Scroll-driven camera ---------- */
let scrollProgress = 0;
const scrollProgressBar = document.querySelector(".scroll-progress");

function updateScroll() {
    const doc = document.documentElement;
    const max = doc.scrollHeight - window.innerHeight;
    scrollProgress = max > 0 ? window.scrollY / max : 0;
    if (scrollProgressBar) {
        scrollProgressBar.style.width = `${scrollProgress * 100}%`;
    }
}

window.addEventListener("scroll", updateScroll, { passive: true });
updateScroll();

/* ---------- Resize ---------- */
let resizeRaf = null;
window.addEventListener("resize", () => {
    if (resizeRaf) cancelAnimationFrame(resizeRaf);
    resizeRaf = requestAnimationFrame(() => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    });
});

/* ---------- Pause when tab is hidden ---------- */
let paused = false;
document.addEventListener("visibilitychange", () => {
    paused = document.hidden;
});

/* ---------- Animation loop ---------- */
const clock = new THREE.Clock();

function animate() {
    requestAnimationFrame(animate);
    if (paused) return;

    const t = clock.getElapsedTime();
    const dt = Math.min(clock.getDelta(), 0.05);

    mouse.x += (mouse.tx - mouse.x) * 0.05;
    mouse.y += (mouse.ty - mouse.y) * 0.05;

    const camTargetX = mouse.x * 0.8;
    const camTargetY = mouse.y * 0.5 - scrollProgress * 2.5;
    const camTargetZ = 8 + scrollProgress * 2;

    camera.position.x += (camTargetX - camera.position.x) * 0.04;
    camera.position.y += (camTargetY - camera.position.y) * 0.04;
    camera.position.z += (camTargetZ - camera.position.z) * 0.04;
    camera.lookAt(0, 0, 0);

    stars.rotation.y += 0.0006;
    stars.rotation.x += 0.0002;

    for (const obj of floatingObjects) {
        const ud = obj.userData;
        obj.rotation.x += ud.rotationSpeed.x;
        obj.rotation.y += ud.rotationSpeed.y;
        obj.rotation.z += ud.rotationSpeed.z;
        obj.position.y =
            ud.baseY + Math.sin(t * ud.floatSpeed + ud.phase) * ud.floatAmp;
        obj.position.x =
            ud.baseX + Math.cos(t * ud.floatSpeed * 0.7 + ud.phase) * 0.2;
    }

    const lightT = t * 0.5;
    purpleLight.position.x = Math.sin(lightT) * 5;
    purpleLight.position.z = Math.cos(lightT) * 5;
    cyanLight.position.x = Math.cos(lightT * 0.7) * 5;
    cyanLight.position.y = Math.sin(lightT * 0.7) * 3;

    renderer.render(scene, camera);
}

animate();

/* =========================================================
   Scroll-reveal observer (sections + cards fade-in on view)
========================================================= */
const revealTargets = document.querySelectorAll(
    ".section, .about-card, .stat, .game-card, .likes-card, .future, .code-block, .code-side"
);

revealTargets.forEach((el, idx) => {
    el.classList.add("reveal");
    if (
        el.classList.contains("stats") ||
        el.classList.contains("games-grid")
    ) {
        el.classList.add("stagger");
    }
});

const observer = new IntersectionObserver(
    (entries) => {
        for (const entry of entries) {
            if (entry.isIntersecting) {
                entry.target.classList.add("visible");
                observer.unobserve(entry.target);
            }
        }
    },
    { threshold: 0.12, rootMargin: "0px 0px -50px 0px" }
);

revealTargets.forEach((el) => observer.observe(el));

/* =========================================================
   Smooth nav highlight on scroll
========================================================= */
const navLinks = document.querySelectorAll(".nav-links a");
const sections = Array.from(navLinks)
    .map((a) => document.querySelector(a.getAttribute("href")))
    .filter(Boolean);

function syncActiveNav() {
    const scrollY = window.scrollY + window.innerHeight * 0.35;
    let activeIdx = 0;
    sections.forEach((sec, i) => {
        if (sec.offsetTop <= scrollY) activeIdx = i;
    });
    navLinks.forEach((a, i) => {
        a.style.color = i === activeIdx ? "var(--primary-2)" : "";
    });
}

window.addEventListener("scroll", syncActiveNav, { passive: true });
syncActiveNav();
