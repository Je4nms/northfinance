// A meta em vidro do simulador (/simulador): celular, avião, escudo e carro, que enchem de líquido
// conforme o valor guardado. Quando uma enche, passa um brilho no vidro e vem a próxima. Só roda no navegador.
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

export type SimGoal = { name: string; short: string; price: number };

const v2 = (pts: number[][]) => pts.map(([x, y]) => new THREE.Vector2(x, y));

// Desenho de cada meta (na ordem da lista: celular, viagem, reserva, carro)
function goalShapes(): THREE.Shape[][] {
  const phone = new THREE.Shape();
  {
    const w = 0.65, h = 1.2, r = 0.24;
    phone.moveTo(-w + r, -h);
    phone.lineTo(w - r, -h);
    phone.quadraticCurveTo(w, -h, w, -h + r);
    phone.lineTo(w, h - r);
    phone.quadraticCurveTo(w, h, w - r, h);
    phone.lineTo(-w + r, h);
    phone.quadraticCurveTo(-w, h, -w, h - r);
    phone.lineTo(-w, -h + r);
    phone.quadraticCurveTo(-w, -h, -w + r, -h);
  }
  const half = [[0, 1.3], [0.16, 1.0], [0.16, 0.3], [1.3, -0.22], [1.3, -0.45], [0.16, -0.18], [0.12, -0.8], [0.52, -1.08], [0.52, -1.24], [0, -1.1]];
  const plane = new THREE.Shape(v2([...half, ...half.slice(1, -1).reverse().map(([x, y]) => [-x, y])]));
  const shield = new THREE.Shape();
  shield.moveTo(0, 1.25);
  shield.quadraticCurveTo(0.6, 1.0, 1.05, 0.98);
  shield.lineTo(1.05, 0.15);
  shield.bezierCurveTo(1.05, -0.6, 0.4, -1.05, 0, -1.25);
  shield.bezierCurveTo(-0.4, -1.05, -1.05, -0.6, -1.05, 0.15);
  shield.lineTo(-1.05, 0.98);
  shield.quadraticCurveTo(-0.6, 1.0, 0, 1.25);
  const car = new THREE.Shape(v2([[-1.6, -0.25], [1.6, -0.25], [1.6, 0.2], [1.15, 0.38], [0.62, 0.85], [-0.55, 0.85], [-1.05, 0.38], [-1.6, 0.28]]));
  const wheel = (x: number) => {
    const s = new THREE.Shape();
    s.absarc(x, -0.3, 0.36, 0, Math.PI * 2, false);
    return s;
  };
  return [[phone], [plane], [shield], [car, wheel(-0.95), wheel(0.95)]];
}

// onValue recebe o valor que está aparecendo agora, para o número grande subir junto com o líquido
export function createGoal(stage: HTMLElement, pill: HTMLElement, [a, b]: readonly [string, string], goals: SimGoal[], onValue: (v: number) => void) {
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.localClippingEnabled = true;
  stage.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(0, 0.4, 7.3);
  camera.lookAt(0, 0, 0);
  const key = new THREE.DirectionalLight("#fff", 1.1);
  key.position.set(3, 5, 4);
  scene.add(key, new THREE.AmbientLight("#fff", 0.4));
  const disposables: { dispose: () => void }[] = [];
  const keep = <T extends { dispose: () => void }>(x: T) => (disposables.push(x), x);
  const ca = new THREE.Color(a), cb = new THREE.Color(b);

  const glassMat = keep(new THREE.MeshPhysicalMaterial({ color: "#eef4ff", roughness: 0.04, transparent: true, opacity: 0.26, clearcoat: 1, clearcoatRoughness: 0.05, side: THREE.DoubleSide, depthWrite: false }));
  const edgeMat = keep(new THREE.LineBasicMaterial({ color: "#a9bcdc", transparent: true, opacity: 0.55 }));
  const liquidMat = keep(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.12, clearcoat: 1, side: THREE.DoubleSide }));
  // Brilho que passa pelo vidro quando a meta enche: uma faixa clara na diagonal
  const shineMat = keep(new THREE.ShaderMaterial({
    uniforms: { uPos: { value: -9 }, uStrength: { value: 0 } },
    vertexShader: "varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "uniform float uPos; uniform float uStrength; varying vec3 vP; void main(){ float d = abs(vP.x * 0.6 + vP.y - uPos); float k = (1.0 - smoothstep(0.0, 0.32, d)) * uStrength; gl_FragColor = vec4(vec3(1.0), k * 0.85); }",
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  liquidMat.clippingPlanes = [new THREE.Plane(new THREE.Vector3(0, -1, 0), 0)];
  const clip = liquidMat.clippingPlanes[0];

  const objs = goalShapes().map((shapes) => {
    const geo = keep(new THREE.ExtrudeGeometry(shapes, { depth: 0.5, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.08, bevelSegments: 4, curveSegments: 32 }));
    geo.center();
    geo.computeBoundingBox();
    const box = geo.boundingBox!;
    const group = new THREE.Group();
    const glass = new THREE.Mesh(geo, glassMat);
    glass.renderOrder = 2;
    const liquidGeo = keep(geo.clone());
    liquidGeo.scale(0.9, 0.93, 0.75);
    const pos = liquidGeo.attributes.position, colors: number[] = [], c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      c.copy(ca).lerp(cb, (pos.getY(i) - box.min.y) / (box.max.y - box.min.y));
      colors.push(c.r, c.g, c.b);
    }
    liquidGeo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    const shine = new THREE.Mesh(geo, shineMat);
    shine.renderOrder = 3;
    group.add(new THREE.Mesh(liquidGeo, liquidMat), glass, new THREE.LineSegments(keep(new THREE.EdgesGeometry(geo, 30)), edgeMat), shine);
    group.visible = false;
    scene.add(group);
    return { group, lo: box.min.y * 0.93, hi: box.max.y * 0.93, span: box.max.x - box.min.x + box.max.y - box.min.y };
  });

  function resize() {
    renderer.setSize(stage.clientWidth, stage.clientHeight, false);
    camera.aspect = stage.clientWidth / stage.clientHeight;
    camera.updateProjectionMatrix();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(stage);
  resize();
  let visible = true;
  const io = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting));
  io.observe(stage);

  let total = 0;
  let shown = -1; // valor que aparece agora (sobe/desce contando, junto com o líquido)
  let cur = 0, fill = 0, prevFill = 0, slosh = 0;
  let celebrate = -1; // segundos desde que a meta encheu (-1 = não está comemorando)
  let swap = -1, swapTo = 0, switched = false; // troca de meta: encolhe uma e cresce a outra
  let doneLast = false; // a última meta já comemorou
  let last = 0, lastKey = "", lastName = "", lastDone = false, lastShown = -1;

  // Etiqueta embaixo: vira uma barrinha de progresso; a meta da vez e, menor, as já garantidas
  const main = document.createElement("b");
  const sub = document.createElement("small");
  pill.replaceChildren(main, sub);
  const list = (names: string[]) => (names.length > 1 ? names.slice(0, -1).join(", ") + " e " + names.at(-1) : names[0]);
  function setPill(name: string, pct: number, done: boolean, others: string[]) {
    pill.style.setProperty("--fill", `${done ? 100 : pct}%`);
    const extra = others.length ? `${list(others)} já ${others.length > 1 ? "garantidos" : "garantido"} ✓` : "";
    const key = `${name}|${done ? "ok" : pct}|${extra}`;
    if (key === lastKey) return;
    lastKey = key;
    if (done) {
      const ck = document.createElement("i");
      ck.textContent = "✓";
      main.replaceChildren(`${name} `, ck, " Conquistado!");
    } else main.textContent = `${name} · ${pct}%`;
    sub.textContent = extra;
    pill.classList.toggle("done", done);
    if (!reduceMotion && name !== lastName && lastName) {
      // Meta nova: o texto entra de baixo
      main.animate([{ transform: "translateY(10px)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 320, easing: "cubic-bezier(.2,.8,.2,1)" });
    }
    if (!reduceMotion && done && !lastDone) {
      pill.animate([{ transform: "scale(1)" }, { transform: "scale(1.06)" }, { transform: "scale(1)" }], { duration: 450, easing: "ease-out" });
    }
    lastName = name;
    lastDone = done;
  }

  const goalFor = (v: number) => {
    const i = goals.findIndex((g) => v < g.price);
    return i < 0 ? goals.length - 1 : i;
  };

  renderer.setAnimationLoop((t: number) => {
    const dt = Math.min(0.05, (t - last) / 1000);
    last = t;
    if (!visible) return;
    const top = goals.length - 1;
    if (shown < 0) {
      // Ao abrir a página já começa no ponto certo, sem comemorar o que já estava cheio
      shown = total;
      cur = goalFor(total);
      doneLast = total >= goals[top].price;
    }

    if (reduceMotion) {
      shown = total;
      cur = goalFor(total);
    } else if (swap < 0 && celebrate < 0) {
      const price = goals[cur].price;
      if (total >= shown) {
        // Subindo: conta até o total, parando em cada meta para comemorar
        const stopHere = total >= price && !(cur === top && doneLast);
        const stop = stopHere ? price : total;
        const diff = stop - shown;
        shown = Math.min(stop, shown + Math.max(diff * (1 - Math.exp(-dt * 3)), 1400 * dt));
        if (stopHere && shown >= price) {
          shown = price;
          celebrate = 0;
        }
        if (cur === top && doneLast && total >= price) shown = total;
      } else {
        // Descendo: conta para baixo com o líquido; se a meta muda, a certa aparece já no nível dela
        doneLast = false;
        shown = Math.max(total, shown - Math.max((shown - total) * (1 - Math.exp(-dt * 6)), 2500 * dt));
        const target = goalFor(total);
        if (target < cur && shown - total < 1) {
          swap = 0;
          swapTo = target;
        }
      }
    }
    if (total < goals[top].price) doneLast = false;

    let scale = 1, strength = 0;
    const o = objs[cur];
    if (celebrate >= 0) {
      celebrate += dt;
      const u = Math.min(1, celebrate / 0.65);
      scale = 1 + Math.sin(Math.min(1, celebrate / 0.4) * Math.PI) * 0.08; // pulinho suave
      strength = Math.sin(u * Math.PI);
      shineMat.uniforms.uPos.value = THREE.MathUtils.lerp(-o.span * 0.55, o.span * 0.55, u);
      if (celebrate > 0.85) {
        celebrate = -1;
        if (cur < top) {
          swap = 0;
          swapTo = cur + 1;
        } else doneLast = true;
      }
    }
    if (swap >= 0) {
      swap += dt;
      if (swap < 0.16) scale = 1 - swap / 0.16;
      else {
        if (!switched) {
          cur = swapTo; // a próxima já começa no nível do que foi guardado (ex.: avião em 50%)
          switched = true;
        }
        scale = 1 - Math.pow(1 - Math.min(1, (swap - 0.16) / 0.24), 3);
        if (swap > 0.4) {
          swap = -1;
          switched = false;
        }
      }
    }
    shineMat.uniforms.uStrength.value = strength;
    fill = Math.min(1, shown / goals[cur].price);

    slosh += Math.abs(fill - prevFill) * 6;
    slosh *= Math.exp(-dt * 1.6);
    prevFill = fill;
    const m = reduceMotion ? 0 : 1;
    objs.forEach((x, i) => (x.group.visible = i === cur));
    const g = objs[cur].group;
    g.scale.setScalar(Math.max(0.001, scale));
    g.rotation.y = Math.sin(t * 0.0009) * 0.45 * m;
    g.position.y = Math.sin(t * 0.0016) * 0.06 * m;
    g.updateMatrixWorld();
    // O nível do líquido é um plano que corta a forma; ele balança quando o valor muda
    const tilt = Math.sin(t * 0.006) * Math.min(0.25, slosh * 0.5) * m;
    const { lo, hi } = objs[cur];
    clip.normal.set(tilt, -1, 0).normalize().applyQuaternion(g.quaternion);
    clip.constant = (lo + (hi - lo) * Math.min(1, fill * 1.02)) * g.scale.y + g.position.y;

    const conquered = fill >= 1 && (celebrate >= 0 || swap >= 0 || cur === top);
    const others = goals.filter((x, i) => i !== cur && shown >= x.price).map((x) => x.short);
    setPill(goals[cur].name, Math.floor(fill * 100), conquered, others);
    const rounded = Math.round(shown / 10) * 10;
    if (rounded !== lastShown) onValue((lastShown = rounded));
    renderer.render(scene, camera);
  });

  return {
    update(value: number) {
      total = value;
    },
    dispose() {
      renderer.setAnimationLoop(null);
      observer.disconnect();
      io.disconnect();
      disposables.forEach((d) => d.dispose());
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
