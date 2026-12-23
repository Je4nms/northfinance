// O ícone do NorthFinance em 3D, da página /bem-vindo (só roda no navegador).
// Frente: o logo. Verso: o nome. Arrastar gira; solto, ele volta devagar e fica flutuando.
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

type Colors = readonly [string, string];

export function createIcon(stage: HTMLElement, initial: Colors) {
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.85;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  stage.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);

  const font = getComputedStyle(document.body).fontFamily;
  const front = canvasTexture();
  const back = canvasTexture();
  const side = new THREE.MeshPhysicalMaterial({ metalness: 0.75, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08 });
  const glass = { metalness: 0.05, roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.18, envMapIntensity: 0.55 };
  const faceMat = new THREE.MeshPhysicalMaterial({ map: front.tex, ...glass });
  const backMat = new THREE.MeshPhysicalMaterial({ map: back.tex, ...glass });
  const geometry = new RoundedBoxGeometry(2.6, 2.6, 0.5, 8, 0.32);
  const group = new THREE.Group();
  group.add(new THREE.Mesh(geometry, [side, side, side, side, faceMat, backMat]));
  scene.add(group);

  // Anel de pontinhos, como os marcadores de uma bússola
  const N = 72;
  const pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const t = (i / N) * Math.PI * 2;
    pos.set([Math.cos(t) * 2.35, Math.sin(t) * 2.35, 0], i * 3);
  }
  const ringGeo = new THREE.BufferGeometry();
  ringGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const ringMat = new THREE.PointsMaterial({ size: 0.05, transparent: true, opacity: 0.8 });
  const ring = new THREE.Points(ringGeo, ringMat);
  ring.rotation.x = 1.15;
  scene.add(ring);
  const key = new THREE.DirectionalLight("#ffffff", 0.6);
  key.position.set(3, 4, 5);
  scene.add(key);

  function setColors([a, b]: Colors) {
    paintFront(front.ctx, a, b);
    paintBack(back.ctx, a, b, font);
    front.tex.needsUpdate = back.tex.needsUpdate = true;
    side.color.set(a);
    ringMat.color.set(b);
  }
  setColors(initial);

  function resize() {
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.position.z = w < 600 ? 9.6 : 10.5;
    camera.updateProjectionMatrix();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(stage);
  resize();

  let drag: { x: number; s: number } | null = null;
  let spin = 0, spinV = 0, tiltX = 0, tiltY = 0, pX = 0, pY = 0;
  const down = (e: PointerEvent) => {
    drag = { x: e.clientX, s: spin };
    stage.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    const r = stage.getBoundingClientRect();
    pX = (e.clientX - r.left) / r.width - 0.5;
    pY = (e.clientY - r.top) / r.height - 0.5;
    if (drag) {
      const next = drag.s + (e.clientX - drag.x) * 0.012;
      spinV = next - spin;
      spin = next;
    }
  };
  const up = () => (drag = null);
  stage.addEventListener("pointerdown", down);
  stage.addEventListener("pointermove", move);
  addEventListener("pointerup", up);

  // Só desenha enquanto o ícone está na tela
  let visible = true;
  const io = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting));
  io.observe(stage);

  renderer.setAnimationLoop((t: number) => {
    if (!visible) return;
    const m = reduceMotion ? 0 : 1;
    if (!drag) {
      spinV *= 0.94;
      spin += spinV;
      spin += (Math.round(spin / (Math.PI * 2)) * Math.PI * 2 - spin) * 0.03;
    }
    tiltX += (pY * 0.5 - tiltX) * 0.06;
    tiltY += (pX * 0.7 - tiltY) * 0.06;
    group.rotation.set(-0.18 + tiltX + Math.sin(t * 0.0009) * 0.08 * m, spin + tiltY + Math.sin(t * 0.0006) * 0.22 * m, Math.sin(t * 0.0007) * 0.04 * m);
    group.position.y = Math.sin(t * 0.0012) * 0.12 * m;
    ring.rotation.z = t * 0.00012 * m;
    key.position.x = 3 + Math.sin(t * 0.0005) * 2 * m;
    renderer.render(scene, camera);
  });

  return {
    setColors,
    nudge: () => {
      if (!reduceMotion) spinV = 0.35;
    },
    dispose: () => {
      renderer.setAnimationLoop(null);
      observer.disconnect();
      io.disconnect();
      stage.removeEventListener("pointerdown", down);
      stage.removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
      geometry.dispose();
      ringGeo.dispose();
      [side, faceMat, backMat, ringMat].forEach((m) => m.dispose());
      front.tex.dispose();
      back.tex.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}

function canvasTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext("2d")!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return { ctx, tex };
}

/** Frente: o mesmo desenho do logo.svg */
function paintFront(ctx: CanvasRenderingContext2D, a: string, b: string) {
  const g = ctx.createLinearGradient(0, 1024, 1024, 0);
  g.addColorStop(0, a);
  g.addColorStop(1, b);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 1024);
  const shine = ctx.createRadialGradient(300, 220, 0, 300, 220, 700);
  shine.addColorStop(0, "rgba(255,255,255,.28)");
  shine.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = shine;
  ctx.fillRect(0, 0, 1024, 1024);
  ctx.save();
  ctx.scale(1024 / 200, 1024 / 200);
  ctx.fillStyle = ctx.strokeStyle = "#fff";
  ctx.lineWidth = 10;
  ctx.beginPath(); ctx.arc(100, 104, 62, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(100, 22); ctx.lineTo(116, 48); ctx.lineTo(84, 48); ctx.fill();
  ctx.beginPath(); ctx.roundRect(72, 76, 16, 56, 3); ctx.fill();
  ctx.beginPath(); ctx.moveTo(72, 76); ctx.lineTo(88, 76); ctx.lineTo(128, 132); ctx.lineTo(112, 132); ctx.fill();
  ctx.beginPath(); ctx.roundRect(112, 76, 16, 56, 3); ctx.fill();
  ctx.restore();
}

/** Verso: o degradê mais escuro, com o nome */
function paintBack(ctx: CanvasRenderingContext2D, a: string, b: string, font: string) {
  const g = ctx.createLinearGradient(1024, 1024, 0, 0);
  g.addColorStop(0, a);
  g.addColorStop(1, b);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 1024);
  ctx.fillStyle = "rgba(0,0,0,.35)";
  ctx.fillRect(0, 0, 1024, 1024);
  ctx.fillStyle = "#fff";
  ctx.textAlign = "center";
  ctx.font = `800 112px ${font}`;
  ctx.fillText("North", 512, 520);
  ctx.font = `400 112px ${font}`;
  ctx.fillText("Finance", 512, 640);
  ctx.globalAlpha = 0.55;
  ctx.font = `600 38px ${font}`;
  ctx.fillText("SEU DINHEIRO, COM DIREÇÃO", 512, 760);
  ctx.globalAlpha = 1;
}
