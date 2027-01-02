// Bússola 3D da apresentação (/bem-vindo): anel de metal com luz de estúdio, mostrador (claro ou grafite),
// a agulha azul com a ponta verde e um anel de texto em órbita. A agulha aponta para um lado em cada capítulo
// e para o norte no último; a bússola inclina de leve seguindo o mouse. Só roda no navegador.
import * as THREE from "three";

// Para onde a agulha aponta em cada capítulo (radianos; 0 = norte)
const HEADINGS = [-2.2, 0.9, -0.6, 0.35, 0];

export function createCompass(stage: HTMLElement) {
  const disposables: { dispose: () => void }[] = [];
  const keep = <T extends { dispose: () => void }>(x: T) => (disposables.push(x), x);
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  stage.append(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  // Luz de estúdio: faixas claras (como softboxes) que refletem no metal. Uma versão para cada tema.
  const studio = (background: string) => {
    const room = new THREE.Scene();
    room.background = new THREE.Color(background);
    const geos: THREE.BufferGeometry[] = [];
    const panel = (w: number, h: number, x: number, y: number, z: number, k: number) => {
      const geo = new THREE.PlaneGeometry(w, h);
      geos.push(geo);
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k), side: THREE.DoubleSide }));
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      room.add(m);
    };
    panel(6, 1.4, -4, 4, 3, 6);
    panel(1.2, 7, 5, 0, 2, 4);
    panel(8, 1, 0, -4, -3, 2.5);
    panel(2, 2, 0, 6, -2, 3);
    const tex = keep(pmrem.fromScene(room, 0.02).texture);
    geos.forEach((g) => g.dispose());
    room.traverse((o) => { if (o instanceof THREE.Mesh) (o.material as THREE.Material).dispose(); });
    return tex;
  };
  const envLight = studio("#c7ccd5");
  const envDark = studio("#050608");
  scene.environment = envLight;
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(0, 0, 12.5);
  const key = new THREE.DirectionalLight("#fff", 1.4);
  key.position.set(-3, 4, 5);
  const rim = new THREE.DirectionalLight("#ffffff", 1.2); // luz de contorno, por trás
  rim.position.set(3, 2, -4);
  scene.add(key, rim, new THREE.AmbientLight("#fff", 0.35));

  const compass = new THREE.Group();
  scene.add(compass);
  const metal = keep(new THREE.MeshPhysicalMaterial({ color: "#c3c8d1", metalness: 1, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08 }));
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

  // Anel de texto em órbita: a frente nítida e o lado de trás bem apagado (senão o texto aparece espelhado)
  const ringCanvas = document.createElement("canvas");
  ringCanvas.width = 4096;
  ringCanvas.height = 160;
  const ringCtx = ringCanvas.getContext("2d")!;
  const ringTex = keep(new THREE.CanvasTexture(ringCanvas));
  ringTex.colorSpace = THREE.SRGBColorSpace;
  ringTex.anisotropy = 8;
  let ringInk = "#0f172a";
  const paintRing = () => {
    ringCtx.clearRect(0, 0, 4096, 160);
    ringCtx.font = `800 104px ${getComputedStyle(document.body).fontFamily}`;
    ringCtx.textBaseline = "middle";
    const words = ["ANOTE", "ENTENDA", "PLANEJE", "CONQUISTE"];
    let x = 30;
    for (let k = 0; x < 4096; k++) {
      const word = words[k % words.length];
      ringCtx.fillStyle = ringInk;
      ringCtx.fillText(word, x, 84);
      x += ringCtx.measureText(word).width + 46;
      ringCtx.fillStyle = "#22c55e";
      ringCtx.fillText("·", x - 34, 80);
    }
    ringTex.needsUpdate = true;
  };
  paintRing();
  document.fonts?.ready.then(paintRing);
  const orbit = new THREE.Group();
  scene.add(orbit);
  const ring = new THREE.Group();
  orbit.add(ring);
  const ringGeo = keep(new THREE.CylinderGeometry(2.75, 2.75, 0.34, 160, 1, true));
  ring.add(new THREE.Mesh(ringGeo, keep(new THREE.MeshBasicMaterial({ map: ringTex, transparent: true, side: THREE.FrontSide, depthWrite: false }))));
  ring.add(new THREE.Mesh(ringGeo, keep(new THREE.MeshBasicMaterial({ map: ringTex, transparent: true, opacity: 0.14, side: THREE.BackSide, depthWrite: false }))));

  // Inclinação seguindo o mouse (só com mouse de verdade, não no toque)
  let mouseX = 0, mouseY = 0, targetX = 0, targetY = 0;
  const onPointer = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    targetX = (e.clientX / innerWidth - 0.5) * 2;
    targetY = (e.clientY / innerHeight - 0.5) * 2;
  };
  if (!reduceMotion) addEventListener("pointermove", onPointer);

  function resize() {
    renderer.setSize(stage.clientWidth, stage.clientHeight, false);
    camera.aspect = stage.clientWidth / stage.clientHeight;
    camera.updateProjectionMatrix();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(stage);
  resize();

  // A rolagem diz para onde ir (target); a bússola chega lá aos poucos, sem trancos
  let target = 0, progress = 0; // 0 = início da página, 1 = fim
  // No celular a bússola sobe junto com a página: fora da tela, para de desenhar (economiza bateria)
  let visible = true;
  const seen = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
  seen.observe(stage);
  renderer.setAnimationLoop((t: number) => {
    if (!visible) return;
    progress += (target - progress) * 0.075;
    const p = reduceMotion ? 1 : progress;
    const f = p * (HEADINGS.length - 1);
    const i = Math.min(HEADINGS.length - 2, Math.floor(f));
    const u = f - i, e = u * u * (3 - 2 * u);
    const m = reduceMotion ? 0 : 1;
    needle.rotation.z = -(HEADINGS[i] + (HEADINGS[i + 1] - HEADINGS[i]) * e + Math.sin(t * 0.0017) * 0.05 * (1 - p) * m);
    compass.rotation.x = -0.45 + p * 0.3 + Math.sin(t * 0.0006) * 0.04 * m;
    compass.rotation.y = 0.55 - p * 0.75 + Math.sin(t * 0.0005) * 0.05 * m;
    compass.position.y = 0.15 + Math.sin(t * 0.0011) * 0.06 * m;
    mouseX += (targetX - mouseX) * 0.06;
    mouseY += (targetY - mouseY) * 0.06;
    compass.rotation.y += mouseX * 0.18;
    compass.rotation.x += mouseY * 0.12;
    orbit.position.y = compass.position.y;
    ring.rotation.y = -(t * 0.00012 * m) - p * 2.4;
    orbit.rotation.x = 1.15 - p * 0.35 + mouseY * 0.08;
    orbit.rotation.z = 0.32 - p * 0.2 + mouseX * 0.08;
    renderer.render(scene, camera);
  });

  // Tema escuro: mostrador grafite, metal titânio, marcações claras, luz de contorno verde e texto claro no anel
  function setDark(dark: boolean) {
    faceMat.color.set(dark ? "#0d1016" : "#eef2f8");
    grey.color.set(dark ? "#8b93a1" : "#5b6475");
    ink.color.set(dark ? "#f3f4f6" : "#0f172a");
    southMat.color.set(dark ? "#3a404b" : "#9aa3b2");
    northMat.emissiveIntensity = dark ? 0.45 : 0.25;
    metal.color.set(dark ? "#7d848f" : "#c3c8d1");
    metal.roughness = dark ? 0.28 : 0.2;
    scene.environment = dark ? envDark : envLight;
    rim.color.set(dark ? "#9fd8b4" : "#ffffff");
    rim.intensity = dark ? 2.2 : 1.2;
    ringInk = dark ? "#e8ebf0" : "#0f172a";
    paintRing();
  }

  return {
    setDark,
    setProgress(p: number) {
      target = Math.min(1, Math.max(0, p));
    },
    dispose() {
      renderer.setAnimationLoop(null);
      removeEventListener("pointermove", onPointer);
      observer.disconnect();
      seen.disconnect();
      disposables.forEach((d) => d.dispose());
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
