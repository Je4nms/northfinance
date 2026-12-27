// Bússola 3D da apresentação (/bem-vindo): anel prateado, mostrador (claro ou grafite) e a agulha azul com a ponta verde.
// A agulha aponta para um lado em cada capítulo e para o norte no último. Só roda no navegador.
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

// Para onde a agulha aponta em cada capítulo (radianos; 0 = norte)
const HEADINGS = [-2.2, 0.9, -0.6, 0.35, 0];

export function createCompass(stage: HTMLElement) {
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  stage.append(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(0, 0, 11.5);
  const key = new THREE.DirectionalLight("#fff", 1.4);
  key.position.set(-3, 4, 5);
  scene.add(key, new THREE.AmbientLight("#fff", 0.35));
  const disposables: { dispose: () => void }[] = [];
  const keep = <T extends { dispose: () => void }>(x: T) => (disposables.push(x), x);

  const compass = new THREE.Group();
  scene.add(compass);
  const metal = keep(new THREE.MeshPhysicalMaterial({ color: "#c9ced8", metalness: 1, roughness: 0.22, clearcoat: 1 }));
  compass.add(new THREE.Mesh(keep(new THREE.TorusGeometry(1.9, 0.16, 48, 160)), metal));
  compass.add(new THREE.Mesh(keep(new THREE.TorusGeometry(2.08, 0.04, 16, 160)), metal));
  const faceMat = keep(new THREE.MeshPhysicalMaterial({ color: "#eef2f8", roughness: 0.5, metalness: 0.1 }));
  const face = new THREE.Mesh(keep(new THREE.CylinderGeometry(1.82, 1.82, 0.08, 96)), faceMat);
  face.rotation.x = Math.PI / 2;
  face.position.z = -0.12;
  compass.add(face);
  const glass = new THREE.Mesh(keep(new THREE.CylinderGeometry(1.84, 1.84, 0.06, 96)), keep(new THREE.MeshPhysicalMaterial({ color: "#fff", roughness: 0.02, transparent: true, opacity: 0.12, clearcoat: 1 })));
  glass.rotation.x = Math.PI / 2;
  glass.position.z = 0.22;
  compass.add(glass);

  // Marcações do mostrador (a do norte em verde)
  const small = keep(new THREE.BoxGeometry(0.022, 0.11, 0.02));
  const big = keep(new THREE.BoxGeometry(0.05, 0.24, 0.02));
  const grey = keep(new THREE.MeshStandardMaterial({ color: "#5b6475" }));
  const ink = keep(new THREE.MeshStandardMaterial({ color: "#0f172a" }));
  const green = keep(new THREE.MeshStandardMaterial({ color: "#22c55e" }));
  for (let i = 0; i < 60; i++) {
    const main = i % 15 === 0;
    const tick = new THREE.Mesh(main ? big : small, i === 0 ? green : main ? ink : grey);
    const a = (i / 60) * Math.PI * 2;
    tick.position.set(Math.sin(a) * 1.58, Math.cos(a) * 1.58, -0.06);
    tick.rotation.z = -a;
    compass.add(tick);
  }

  // Letra "N"
  const nCanvas = document.createElement("canvas");
  nCanvas.width = nCanvas.height = 128;
  const nCtx = nCanvas.getContext("2d")!;
  const nTex = keep(new THREE.CanvasTexture(nCanvas));
  nTex.colorSpace = THREE.SRGBColorSpace;
  const paintN = () => {
    nCtx.clearRect(0, 0, 128, 128);
    nCtx.fillStyle = "#22c55e";
    nCtx.font = `800 96px ${getComputedStyle(document.body).fontFamily}`;
    nCtx.textAlign = "center";
    nCtx.textBaseline = "middle";
    nCtx.fillText("N", 64, 70);
    nTex.needsUpdate = true;
  };
  paintN();
  document.fonts?.ready.then(paintN);
  const nLabel = new THREE.Mesh(keep(new THREE.PlaneGeometry(0.42, 0.42)), keep(new THREE.MeshBasicMaterial({ map: nTex, transparent: true })));
  nLabel.position.set(0, 1.18, -0.06);
  compass.add(nLabel);

  // Agulha: metade norte azul com a ponta verde, metade sul cinza
  const needle = new THREE.Group();
  needle.position.z = 0.05;
  compass.add(needle);
  const half = (len: number) => {
    const s = new THREE.Shape();
    s.moveTo(0, len);
    s.lineTo(0.2, 0);
    s.lineTo(-0.2, 0);
    s.closePath();
    return keep(new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2 }));
  };
  const northMat = keep(new THREE.MeshPhysicalMaterial({ color: "#2f6bf0", metalness: 0.4, roughness: 0.2, clearcoat: 1, emissive: "#0f3bb0", emissiveIntensity: 0.25 }));
  needle.add(new THREE.Mesh(half(1.35), northMat));
  const tip = new THREE.Mesh(half(0.5), keep(new THREE.MeshPhysicalMaterial({ color: "#22c55e", metalness: 0.3, roughness: 0.2, clearcoat: 1, emissive: "#0a7a3a", emissiveIntensity: 0.3 })));
  tip.position.y = 0.86;
  tip.scale.set(0.42, 1, 1.05);
  needle.add(tip);
  const southMat = keep(new THREE.MeshPhysicalMaterial({ color: "#9aa3b2", metalness: 0.8, roughness: 0.3 }));
  const south = new THREE.Mesh(half(1.0), southMat);
  south.rotation.z = Math.PI;
  needle.add(south);
  const cap = new THREE.Mesh(keep(new THREE.SphereGeometry(0.15, 32, 16)), metal);
  cap.position.z = 0.1;
  needle.add(cap);

  // Brilho azul suave atrás
  const gCanvas = document.createElement("canvas");
  gCanvas.width = gCanvas.height = 256;
  const gCtx = gCanvas.getContext("2d")!;
  const glowTex = keep(new THREE.CanvasTexture(gCanvas));
  const paintGlow = (rgb: string, alpha: number) => {
    gCtx.clearRect(0, 0, 256, 256);
    const gr = gCtx.createRadialGradient(128, 128, 0, 128, 128, 128);
    gr.addColorStop(0, `rgba(${rgb},${alpha})`);
    gr.addColorStop(1, `rgba(${rgb},0)`);
    gCtx.fillStyle = gr;
    gCtx.fillRect(0, 0, 256, 256);
    glowTex.needsUpdate = true;
  };
  paintGlow("30,79,214", 0.22);
  const glow = new THREE.Mesh(keep(new THREE.PlaneGeometry(6.5, 6.5)), keep(new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, depthWrite: false })));
  glow.position.z = -1.5;
  scene.add(glow);

  function resize() {
    renderer.setSize(stage.clientWidth, stage.clientHeight, false);
    camera.aspect = stage.clientWidth / stage.clientHeight;
    camera.updateProjectionMatrix();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(stage);
  resize();

  let progress = 0; // 0 = início da página, 1 = fim
  renderer.setAnimationLoop((t: number) => {
    const p = reduceMotion ? 1 : progress;
    const f = p * (HEADINGS.length - 1);
    const i = Math.min(HEADINGS.length - 2, Math.floor(f));
    const u = f - i, e = u * u * (3 - 2 * u);
    const m = reduceMotion ? 0 : 1;
    needle.rotation.z = -(HEADINGS[i] + (HEADINGS[i + 1] - HEADINGS[i]) * e + Math.sin(t * 0.0017) * 0.05 * (1 - p) * m);
    compass.rotation.x = -0.45 + p * 0.3 + Math.sin(t * 0.0006) * 0.04 * m;
    compass.rotation.y = 0.55 - p * 0.75 + Math.sin(t * 0.0005) * 0.05 * m;
    compass.position.y = 0.15 + Math.sin(t * 0.0011) * 0.06 * m;
    renderer.render(scene, camera);
  });

  // Tema escuro: mostrador grafite, marcações claras, agulha com mais brilho e um halo verde atrás
  function setDark(dark: boolean) {
    faceMat.color.set(dark ? "#0d1016" : "#eef2f8");
    metal.color.set(dark ? "#d7dbe2" : "#c9ced8");
    grey.color.set(dark ? "#8b93a1" : "#5b6475");
    ink.color.set(dark ? "#f3f4f6" : "#0f172a");
    southMat.color.set(dark ? "#3a404b" : "#9aa3b2");
    northMat.emissiveIntensity = dark ? 0.45 : 0.25;
    paintGlow(dark ? "34,197,94" : "30,79,214", dark ? 0.3 : 0.22);
  }

  return {
    setDark,
    setProgress(p: number) {
      progress = Math.min(1, Math.max(0, p));
    },
    dispose() {
      renderer.setAnimationLoop(null);
      observer.disconnect();
      disposables.forEach((d) => d.dispose());
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
