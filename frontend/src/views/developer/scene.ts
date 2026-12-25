// A highway sign, drawn once and then only when it moves, so it costs nothing while it stands still.
import gsap from 'gsap';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';

type Paint = (c: CanvasRenderingContext2D, width: number, height: number) => void;

/** A picture drawn in code, for print and engraving. */
function picture(width: number, height: number, paint: Paint, color = true): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d')!, width, height);
  const texture = new THREE.CanvasTexture(canvas);
  if (color) texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 16;
  return texture;
}

/** A flat sheet with round corners, for a label or a printed face. */
function sheet(width: number, height: number, radius: number, material: THREE.Material): THREE.Mesh {
  const [x, y, r] = [width / 2, height / 2, radius];
  const shape = new THREE.Shape();
  shape.moveTo(-x + r, -y);
  shape.lineTo(x - r, -y).absarc(x - r, -y + r, r, -Math.PI / 2, 0, false);
  shape.lineTo(x, y - r).absarc(x - r, y - r, r, 0, Math.PI / 2, false);
  shape.lineTo(-x + r, y).absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false);
  shape.lineTo(-x, -y + r).absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false);
  const geometry = new THREE.ShapeGeometry(shape, 12);
  const at = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  for (let i = 0; i < at.count; i++) uv.setXY(i, at.getX(i) / width + 0.5, at.getY(i) / height + 0.5);
  return new THREE.Mesh(geometry, material);
}

/** Fine lines in one direction, as on brushed metal. */
const brushed = (along: 'x' | 'y') =>
  picture(1024, 1024, (c, w, h) => {
    c.fillStyle = '#808080';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 5000; i++) {
      const light = Math.random() > 0.5 ? 255 : 0;
      c.fillStyle = `rgba(${light},${light},${light},${Math.random() * 0.07})`;
      const [length, place, start] = [200 + Math.random() * 800, Math.random() * w, Math.random() * w - 300];
      if (along === 'x') c.fillRect(start, place, length, 1);
      else c.fillRect(place, start, 1, length);
    }
  }, false);

const REST = { x: 0.06, y: -0.4, z: 0 };
const LIGHT = { lamp: 1.4, room: 1 };
/** The part that has to fit in the picture. Without one, all of it. */
const SPAN: { x: number; y: number } | null = { x: 4.2, y: 3.6 };

/** A highway sign on two steel posts. */
function build(): THREE.Group {
  const [width, height, radius] = [4, 2.35, 0.16];
  const sign = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: '#a9b0b5', metalness: 1, roughness: 0.42, roughnessMap: brushed('y') });

  const back = sheet(width, height, radius, steel);
  const shape = (back.geometry as THREE.ShapeGeometry).parameters.shapes as THREE.Shape;
  const plate = new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2, curveSegments: 16 });
  plate.translate(0, 0, -0.062);
  back.geometry.dispose();
  sign.add(new THREE.Mesh(plate, steel));

  const print = picture(2048, 1203, (c, w, h) => {
    c.fillStyle = '#0b5a3c';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = c.fillStyle = '#f4f7f5';
    c.lineWidth = 16;
    c.beginPath();
    c.roundRect(34, 34, w - 68, h - 68, 58);
    c.stroke();
    c.font = '700 158px Inter, "Segoe UI", sans-serif';
    c.fillText('Pranay Kumar', 130, 262);
    c.fillText('Vonamala', 130, 440);
    c.fillRect(34, 540, w - 68, 12);
    c.font = '600 104px Inter, "Segoe UI", sans-serif';
    c.fillText('AI and security', 130, 715);
    c.fillText('VIT Vellore', 130, 870);
    c.fillText('Hyderabad', 130, 1025);
    // An arrow that points down the page, to the ways to get in touch
    c.lineWidth = 44;
    c.lineJoin = 'miter';
    c.beginPath();
    c.moveTo(1690, 650); c.lineTo(1690, 990);
    c.moveTo(1550, 865); c.lineTo(1690, 1005); c.lineTo(1830, 865);
    c.stroke();
  });
  // Reflective sheeting: a fine mesh of cells under a clear film
  const cells = picture(1024, 1024, (c, w, h) => {
    c.fillStyle = '#8a8a8a';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(255,255,255,0.35)';
    c.lineWidth = 2;
    c.beginPath();
    for (let i = -w; i < w; i += 32) { c.moveTo(i, 0); c.lineTo(i + h, h); c.moveTo(i + h, 0); c.lineTo(i, h); }
    c.stroke();
  }, false);
  cells.wrapS = cells.wrapT = THREE.RepeatWrapping;
  cells.repeat.set(4, 2.4);
  const face = sheet(width - 0.02, height - 0.02, radius, new THREE.MeshPhysicalMaterial({ map: print, roughness: 0.62, roughnessMap: cells, clearcoat: 0.5, clearcoatRoughness: 0.25 }));
  face.position.z = 0.002;
  sign.add(face);

  for (const x of [-1.25, 1.25]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 6, 40), steel);
    post.position.set(x, -1.87, -0.15);
    sign.add(post);
    for (const y of [-0.78, 0.78]) {
      const clamp = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.12, 0.2, 3, 0.02), steel);
      clamp.position.set(x, y, -0.13);
      sign.add(clamp);
      const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.03, 6), steel);
      bolt.rotation.x = Math.PI / 2;
      bolt.position.set(x, y > 0 ? 1.06 : -1.06, 0.012);
      sign.add(bolt);
    }
  }
  sign.position.y = 0.45;
  const whole = new THREE.Group();
  whole.add(sign);
  return whole;
}

/** Follows the scroll of the page and turns the object towards the pointer. Returns the way to stop. */
export function startScene(page: HTMLElement, canvas: HTMLCanvasElement, hdr: string): () => void {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stops: (() => void)[] = [];

  if (!still) {
    // The page scrolls in the window or in a pane around it, depending on the screen
    let pane = page.parentElement;
    while (pane && !(/auto|scroll/.test(getComputedStyle(pane).overflowY) && pane.scrollHeight > pane.clientHeight + 1)) pane = pane.parentElement;
    const lenis = new Lenis({ autoRaf: false, lerp: 0.11, ...(pane && pane !== document.body && pane !== document.documentElement ? { wrapper: pane, content: page } : {}) });
    const step = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.lagSmoothing(0);
    gsap.ticker.add(step);
    stops.push(() => { gsap.ticker.remove(step); lenis.destroy(); });
  }

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  } catch {
    return () => stops.forEach((stop) => stop()); // the page says everything in words too
  }
  renderer.setPixelRatio(2); // the lettering has to be sharp on every screen
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 100);
  const lamp = new THREE.DirectionalLight('#ffffff', LIGHT.lamp);
  lamp.position.set(-3, 5, 6);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(1024, 1024);
  lamp.shadow.radius = 4;
  lamp.shadow.bias = -0.0005;
  scene.add(lamp);

  let gone = false;
  let shown = true;
  let changed = false;
  const change = () => { changed = true; };
  const draw = () => {
    if (!changed || !shown || !scene.environment) return;
    changed = false;
    renderer.render(scene, camera);
  };
  gsap.ticker.add(draw);

  const turn = new THREE.Group();
  const lean = new THREE.Group();
  turn.add(lean);
  scene.add(turn);
  const size = { width: 1, height: 1 };

  const fit = () => {
    const { clientWidth: w, clientHeight: h } = canvas.parentElement!;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const half = Math.tan((camera.fov * Math.PI) / 360);
    camera.position.z = Math.max(size.height / half, size.width / half / camera.aspect) * 0.58 + 0.6;
    camera.updateProjectionMatrix();
    change();
  };
  const resize = new ResizeObserver(fit);
  resize.observe(canvas.parentElement!);
  const watch = new IntersectionObserver(([entry]) => { shown = entry.isIntersecting; });
  watch.observe(canvas);

  const motion = gsap.context(() => {});
  const environment = new HDRLoader().loadAsync(hdr);
  Promise.all([environment, document.fonts.ready]).then(([light]) => {
    if (gone) { light.dispose(); return; }
    light.mapping = THREE.EquirectangularReflectionMapping;
    scene.environment = light;
    scene.environmentIntensity = LIGHT.room;
    const object = build();
    object.traverse((part) => { if (part instanceof THREE.Mesh) { part.castShadow = true; part.receiveShadow = true; } });
    lean.add(object);
    const box = SPAN ?? new THREE.Box3().setFromObject(object).getSize(new THREE.Vector3());
    size.width = box.x;
    size.height = box.y;
    turn.rotation.set(REST.x, REST.y, REST.z);
    fit();
    canvas.classList.add('is-ready');
    if (still) return;
    motion.add(() => {
      gsap.from(turn.rotation, { y: REST.y - 1.5, x: REST.x + 0.25, duration: 1.8, ease: 'power3.out', onUpdate: change });
    });
  }).catch((error) => console.warn('The 3D view is not available', error));

  const toX = gsap.quickTo(lean.rotation, 'x', { duration: 0.7, ease: 'power3.out', onUpdate: change });
  const toY = gsap.quickTo(lean.rotation, 'y', { duration: 0.7, ease: 'power3.out', onUpdate: change });
  const point = (event: PointerEvent) => {
    if (still || event.pointerType !== 'mouse') return;
    toY((event.clientX / window.innerWidth - 0.5) * 0.5);
    toX((event.clientY / window.innerHeight - 0.5) * 0.3);
  };
  window.addEventListener('pointermove', point, { passive: true });

  stops.push(() => {
    gone = true;
    window.removeEventListener('pointermove', point);
    gsap.ticker.remove(draw);
    gsap.killTweensOf(lean.rotation);
    motion.revert();
    resize.disconnect();
    watch.disconnect();
    scene.environment?.dispose();
    scene.traverse((part) => {
      if (!(part instanceof THREE.Mesh)) return;
      part.geometry.dispose();
      for (const material of [part.material].flat() as THREE.MeshStandardMaterial[]) {
        for (const map of [material.map, material.roughnessMap, material.metalnessMap, material.bumpMap]) map?.dispose();
        material.dispose();
      }
    });
    renderer.dispose();
  });
  return () => stops.forEach((stop) => stop());
}
