// A meta em vidro 3D do simulador do app (celular, avião, escudo, carro), para vídeo.
// Mesma lógica do app, mas calculada a partir do número do quadro (sai igual toda vez).
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { A, B } from "./liquid";

export const GOALS3D = [
  { name: "Celular novo", short: "Celular", price: 1500 },
  { name: "Viagem de férias", short: "Viagem", price: 3000 },
  { name: "Reserva de emergência", short: "Reserva", price: 6000 },
  { name: "Entrada do carro", short: "Carro", price: 12000 },
];
const TOP = GOALS3D.length - 1;
const goalFor = (v: number) => {
  const i = GOALS3D.findIndex((g) => v < g.price);
  return i < 0 ? TOP : i;
};

export type Sim3D = { shown: number; cur: number; celebrate: number; swap: number; swapTo: number; switched: boolean; doneLast: boolean; slosh: number; prevFill: number; fill: number };

export function simulate3D(frame: number, fps: number, total: (f: number) => number): Sim3D {
  const dt = 1 / fps;
  const t0 = total(0);
  const s: Sim3D = { shown: t0, cur: goalFor(t0), celebrate: -1, swap: -1, swapTo: 0, switched: false, doneLast: t0 >= GOALS3D[TOP].price, slosh: 0, prevFill: 0, fill: 0 };
  s.prevFill = s.fill = Math.min(1, s.shown / GOALS3D[s.cur].price);
  for (let f = 1; f <= frame; f++) {
    const tot = total(f);
    if (s.swap < 0 && s.celebrate < 0) {
      const price = GOALS3D[s.cur].price;
      if (tot >= s.shown) {
        const stopHere = tot >= price && !(s.cur === TOP && s.doneLast);
        const stop = stopHere ? price : tot;
        s.shown = Math.min(stop, s.shown + Math.max((stop - s.shown) * (1 - Math.exp(-dt * 3)), 1400 * dt));
        if (stopHere && s.shown >= price) { s.shown = price; s.celebrate = 0; }
        if (s.cur === TOP && s.doneLast && tot >= price) s.shown = tot;
      } else {
        s.doneLast = false;
        s.shown = Math.max(tot, s.shown - Math.max((s.shown - tot) * (1 - Math.exp(-dt * 6)), 2500 * dt));
        const target = goalFor(tot);
        if (target < s.cur && s.shown - tot < 1) { s.swap = 0; s.swapTo = target; }
      }
    }
    if (tot < GOALS3D[TOP].price) s.doneLast = false;
    if (s.celebrate >= 0) {
      s.celebrate += dt;
      if (s.celebrate > 0.85) { s.celebrate = -1; if (s.cur < TOP) { s.swap = 0; s.swapTo = s.cur + 1; } else s.doneLast = true; }
    }
    if (s.swap >= 0) {
      s.swap += dt;
      if (s.swap >= 0.16 && !s.switched) { s.cur = s.swapTo; s.switched = true; }
      if (s.swap > 0.4) { s.swap = -1; s.switched = false; }
    }
    s.fill = Math.min(1, s.shown / GOALS3D[s.cur].price);
    s.slosh += Math.abs(s.fill - s.prevFill) * 6; s.slosh *= Math.exp(-dt * 1.6); s.prevFill = s.fill;
  }
  return s;
}

const v2 = (pts: number[][]) => pts.map(([x, y]) => new THREE.Vector2(x, y));
function goalShapes(): THREE.Shape[][] {
  const phone = new THREE.Shape();
  const w = 0.65, h = 1.2, r = 0.24;
  phone.moveTo(-w + r, -h); phone.lineTo(w - r, -h); phone.quadraticCurveTo(w, -h, w, -h + r); phone.lineTo(w, h - r);
  phone.quadraticCurveTo(w, h, w - r, h); phone.lineTo(-w + r, h); phone.quadraticCurveTo(-w, h, -w, h - r); phone.lineTo(-w, -h + r); phone.quadraticCurveTo(-w, -h, -w + r, -h);
  const half = [[0, 1.3], [0.16, 1.0], [0.16, 0.3], [1.3, -0.22], [1.3, -0.45], [0.16, -0.18], [0.12, -0.8], [0.52, -1.08], [0.52, -1.24], [0, -1.1]];
  const plane = new THREE.Shape(v2([...half, ...half.slice(1, -1).reverse().map(([x, y]) => [-x, y])]));
  const shield = new THREE.Shape();
  shield.moveTo(0, 1.25); shield.quadraticCurveTo(0.6, 1.0, 1.05, 0.98); shield.lineTo(1.05, 0.15);
  shield.bezierCurveTo(1.05, -0.6, 0.4, -1.05, 0, -1.25); shield.bezierCurveTo(-0.4, -1.05, -1.05, -0.6, -1.05, 0.15);
  shield.lineTo(-1.05, 0.98); shield.quadraticCurveTo(-0.6, 1.0, 0, 1.25);
  const car = new THREE.Shape(v2([[-1.6, -0.25], [1.6, -0.25], [1.6, 0.2], [1.15, 0.38], [0.62, 0.85], [-0.55, 0.85], [-1.05, 0.38], [-1.6, 0.28]]));
  const wheel = (x: number) => { const s = new THREE.Shape(); s.absarc(x, -0.3, 0.36, 0, Math.PI * 2, false); return s; };
  return [[phone], [plane], [shield], [car, wheel(-0.95), wheel(0.95)]];
}

// Monta a cena uma vez; depois é só chamar render(sim, tempo) a cada quadro
export function createGoalScene(canvas: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(canvas.width, canvas.height, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.localClippingEnabled = true;
  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  const camera = new THREE.PerspectiveCamera(30, canvas.width / canvas.height, 0.1, 100);
  camera.position.set(0, 0.3, 6.1);
  camera.lookAt(0, 0, 0);
  const key = new THREE.DirectionalLight("#fff", 1.1);
  key.position.set(3, 5, 4);
  scene.add(key, new THREE.AmbientLight("#fff", 0.4));
  const ca = new THREE.Color(A), cb = new THREE.Color(B);
  const glassMat = new THREE.MeshPhysicalMaterial({ color: "#eef4ff", roughness: 0.04, transparent: true, opacity: 0.26, clearcoat: 1, clearcoatRoughness: 0.05, side: THREE.DoubleSide, depthWrite: false });
  const edgeMat = new THREE.LineBasicMaterial({ color: "#a9bcdc", transparent: true, opacity: 0.55 });
  const clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
  const liquidMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.12, clearcoat: 1, side: THREE.DoubleSide, clippingPlanes: [clip] });
  const shineMat = new THREE.ShaderMaterial({
    uniforms: { uPos: { value: -9 }, uStrength: { value: 0 } },
    vertexShader: "varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "uniform float uPos; uniform float uStrength; varying vec3 vP; void main(){ float d = abs(vP.x * 0.6 + vP.y - uPos); float k = (1.0 - smoothstep(0.0, 0.32, d)) * uStrength; gl_FragColor = vec4(vec3(1.0), k * 0.85); }",
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const objs = goalShapes().map((shapes) => {
    const geo = new THREE.ExtrudeGeometry(shapes, { depth: 0.5, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.08, bevelSegments: 4, curveSegments: 32 });
    geo.center(); geo.computeBoundingBox();
    const box = geo.boundingBox!;
    const group = new THREE.Group();
    const glass = new THREE.Mesh(geo, glassMat); glass.renderOrder = 2;
    const lg = geo.clone(); lg.scale(0.9, 0.93, 0.75);
    const pos = lg.attributes.position, colors: number[] = [], c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) { c.copy(ca).lerp(cb, (pos.getY(i) - box.min.y) / (box.max.y - box.min.y)); colors.push(c.r, c.g, c.b); }
    lg.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    const shine = new THREE.Mesh(geo, shineMat); shine.renderOrder = 3;
    group.add(new THREE.Mesh(lg, liquidMat), glass, new THREE.LineSegments(new THREE.EdgesGeometry(geo, 30), edgeMat), shine);
    group.visible = false; scene.add(group);
    return { group, lo: box.min.y * 0.93, hi: box.max.y * 0.93, span: box.max.x - box.min.x + box.max.y - box.min.y };
  });

  return {
    render(s: Sim3D, t: number) {
      let scale = 1, strength = 0;
      const o = objs[s.cur];
      if (s.celebrate >= 0) {
        const u = Math.min(1, s.celebrate / 0.65);
        scale = 1 + Math.sin(Math.min(1, s.celebrate / 0.4) * Math.PI) * 0.08;
        strength = Math.sin(u * Math.PI);
        shineMat.uniforms.uPos.value = THREE.MathUtils.lerp(-o.span * 0.55, o.span * 0.55, u);
      }
      if (s.swap >= 0) scale = s.swap < 0.16 ? 1 - s.swap / 0.16 : 1 - Math.pow(1 - Math.min(1, (s.swap - 0.16) / 0.24), 3);
      shineMat.uniforms.uStrength.value = strength;
      objs.forEach((x, i) => (x.group.visible = i === s.cur));
      const g = o.group;
      g.scale.setScalar(Math.max(0.001, scale));
      g.rotation.y = Math.sin(t * 0.0009) * 0.45;
      g.position.y = Math.sin(t * 0.0016) * 0.06;
      g.updateMatrixWorld();
      const tilt = Math.sin(t * 0.006) * Math.min(0.1, s.slosh * 0.3);
      clip.normal.set(tilt, -1, 0).normalize().applyQuaternion(g.quaternion);
      clip.constant = (o.lo + (o.hi - o.lo) * Math.min(1, s.fill * 1.02)) * g.scale.y + g.position.y;
      renderer.render(scene, camera);
    },
  };
}
