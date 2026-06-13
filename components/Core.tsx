"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef, type MutableRefObject } from "react";
import { useReducedMotion } from "framer-motion";
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import type { HandControlState } from "@/lib/handGestures";

export interface CoreHandle {
  /** 인식 시 코어를 밝게 부풀리는 펄스 (RECOGNIZING FX) */
  pulse: () => void;
}

interface CoreProps {
  /** 모듈 ACTIVE 시 코어를 흐리게 (가독성 확보) */
  dimmed?: boolean;
  /** MediaPipe 손 제스처 제어 (?gesture=1) */
  handControlRef?: MutableRefObject<HandControlState>;
}

/**
 * 숨쉬는 ORION 코어 — Three.js UnrealBloom 광원.
 * 노드 구체 + 연결선 + 다층 소프트 글로우. DESIGN_SYSTEM §1, §6.
 * 'use client' + dynamic(ssr:false)로 마운트되어야 한다.
 */
const Core = forwardRef<CoreHandle, CoreProps>(function Core(
  { dimmed, handControlRef },
  ref,
) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const boostRef = useRef(0);
  const reduce = useReducedMotion();

  useImperativeHandle(ref, () => ({
    pulse: () => {
      boostRef.current = 1;
    },
  }));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#0A0A0C");
    const camera = new THREE.PerspectiveCamera(
      45,
      window.innerWidth / window.innerHeight,
      0.1,
      100,
    );
    camera.position.z = 5.4;
    const group = new THREE.Group();
    scene.add(group);

    const COL_FROM = new THREE.Color("#5E9EFF");
    const COL_TO = new THREE.Color("#A78BFA");
    const N = 95;
    const R = 1.7;
    const nodes: THREE.Vector3[] = [];
    const golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < N; i++) {
      const y = 1 - (i / (N - 1)) * 2;
      const rad = Math.sqrt(1 - y * y);
      const th = i * golden;
      const v = new THREE.Vector3(
        Math.cos(th) * rad,
        y,
        Math.sin(th) * rad,
      ).multiplyScalar(R);
      v.x += (Math.random() - 0.5) * 0.12;
      v.y += (Math.random() - 0.5) * 0.12;
      v.z += (Math.random() - 0.5) * 0.12;
      nodes.push(v);
    }

    const makeTex = (
      size: number,
      stops: [number, string][],
    ): THREE.CanvasTexture => {
      const c = document.createElement("canvas");
      c.width = c.height = size;
      const g = c.getContext("2d")!;
      const h = size / 2;
      const gr = g.createRadialGradient(h, h, 0, h, h, h);
      stops.forEach(([off, col]) => gr.addColorStop(off, col));
      g.fillStyle = gr;
      g.fillRect(0, 0, size, size);
      return new THREE.CanvasTexture(c);
    };
    const TEX_DOT = makeTex(64, [
      [0, "rgba(255,255,255,1)"],
      [0.3, "rgba(220,232,255,.85)"],
      [1, "rgba(255,255,255,0)"],
    ]);
    const TEX_SOFT = makeTex(128, [
      [0, "rgba(255,255,255,0.95)"],
      [0.12, "rgba(230,240,255,0.5)"],
      [0.35, "rgba(160,195,255,0.16)"],
      [0.7, "rgba(120,150,255,0.04)"],
      [1, "rgba(255,255,255,0)"],
    ]);

    // 노드 포인트
    const pGeo = new THREE.BufferGeometry();
    const pos = new Float32Array(N * 3);
    const col = new Float32Array(N * 3);
    const baseCol: THREE.Color[] = [];
    for (let i = 0; i < N; i++) {
      pos[i * 3] = nodes[i].x;
      pos[i * 3 + 1] = nodes[i].y;
      pos[i * 3 + 2] = nodes[i].z;
      const c = COL_FROM.clone().lerp(COL_TO, Math.random());
      baseCol.push(c);
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
    }
    pGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    pGeo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const pMat = new THREE.PointsMaterial({
      size: 0.13,
      map: TEX_DOT,
      vertexColors: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    });
    group.add(new THREE.Points(pGeo, pMat));

    // 연결선
    const segs: number[] = [];
    const segCol: number[] = [];
    const THRESH = 1.05;
    for (let i = 0; i < N; i++) {
      let k = 0;
      for (let j = i + 1; j < N && k < 3; j++) {
        if (nodes[i].distanceTo(nodes[j]) < THRESH) {
          segs.push(
            nodes[i].x, nodes[i].y, nodes[i].z,
            nodes[j].x, nodes[j].y, nodes[j].z,
          );
          const ci = baseCol[i];
          const cj = baseCol[j];
          segCol.push(ci.r, ci.g, ci.b, cj.r, cj.g, cj.b);
          k++;
        }
      }
    }
    const lGeo = new THREE.BufferGeometry();
    lGeo.setAttribute("position", new THREE.Float32BufferAttribute(segs, 3));
    lGeo.setAttribute("color", new THREE.Float32BufferAttribute(segCol, 3));
    const lMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.18,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    group.add(new THREE.LineSegments(lGeo, lMat));

    // 다층 소프트 글로우
    interface Layer extends THREE.Sprite {
      userData: { base: number; op: number; ph: number; sp: number };
    }
    const coreLayers: Layer[] = [];
    const addCore = (s: number, o: number, h: number) => {
      const m = new THREE.SpriteMaterial({
        map: TEX_SOFT,
        color: new THREE.Color(h),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        opacity: o,
      });
      const sp = new THREE.Sprite(m) as Layer;
      sp.scale.setScalar(s);
      sp.userData = {
        base: s,
        op: o,
        ph: Math.random() * 6.28,
        sp: 1.2 + Math.random() * 1.4,
      };
      scene.add(sp);
      coreLayers.push(sp);
    };
    addCore(4.2, 0.14, 0x3f78ff);
    addCore(2.6, 0.2, 0x6f9dff);
    addCore(1.6, 0.3, 0xa9c6ff);
    addCore(0.9, 0.5, 0xe6f0ff);

    // 커서 추적 글로우 — 코어 앞쪽 평면에 떠서 블룸과 합성.
    // group과 분리(회전 없음), depthTest=false로 항상 위에 번진다.
    const GLOW_Z = 2.0;
    const GLOW_BASE_OP = 0.17;
    const GLOW_BASE_SCALE = 1.35;
    const glowMat = new THREE.SpriteMaterial({
      map: TEX_SOFT,
      color: COL_FROM.clone(),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
      opacity: 0,
    });
    const cursorGlow = new THREE.Sprite(glowMat);
    cursorGlow.scale.setScalar(GLOW_BASE_SCALE);
    cursorGlow.position.set(0, 0, GLOW_Z);
    scene.add(cursorGlow);

    const glowPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -GLOW_Z);
    const glowRay = new THREE.Raycaster();
    const glowNdc = new THREE.Vector2();
    const glowHit = new THREE.Vector3();
    const glowPos = new THREE.Vector3(0, 0, GLOW_Z);
    const glowTarget = new THREE.Vector3(0, 0, GLOW_Z);
    let glowOp = 0;
    let px = window.innerWidth / 2;
    let py = window.innerHeight / 2;
    let pointerIn = true;

    const screenToGlow = (x: number, y: number) => {
      glowNdc.set(
        (x / window.innerWidth) * 2 - 1,
        -(y / window.innerHeight) * 2 + 1,
      );
      glowRay.setFromCamera(glowNdc, camera);
      return glowRay.ray.intersectPlane(glowPlane, glowHit);
    };

    // 블룸 컴포저
    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.85,
      0.62,
      0.18,
    );
    composer.addPass(bloom);

    const onResize = () => {
      renderer.setSize(window.innerWidth, window.innerHeight);
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      composer.setSize(window.innerWidth, window.innerHeight);
      bloom.setSize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener("resize", onResize);

    let tx = 0;
    let ty = 0;
    let mx = 0;
    let my = 0;
    const onPointer = (e: PointerEvent) => {
      px = e.clientX;
      py = e.clientY;
      pointerIn = true;
      tx = (e.clientX / window.innerWidth - 0.5) * 0.5;
      ty = (e.clientY / window.innerHeight - 0.5) * 0.5;
    };
    const onPointerLeave = () => {
      pointerIn = false;
    };
    const onPointerEnter = () => {
      pointerIn = true;
    };
    window.addEventListener("pointermove", onPointer);
    document.documentElement.addEventListener("mouseleave", onPointerLeave);
    document.documentElement.addEventListener("mouseenter", onPointerEnter);

    let t = 0;
    let raf = 0;
    let appliedZoom = 5.4;
    let appliedScale = 1;
    let autoRotY = 0;
    const animate = () => {
      raf = requestAnimationFrame(animate);
      t += 0.016;
      const boost = boostRef.current;
      const hc = handControlRef?.current;
      const handMode = hc?.mode ?? "idle";

      if (!reduce) {
        const autoSpin = handMode === "rotate" ? 0.0008 : 0.0016 + boost * 0.02;
        autoRotY += autoSpin;
        mx += (tx - mx) * 0.04;
        my += (ty - my) * 0.04;
        if (handMode !== "rotate") {
          autoRotY += mx * 0.02;
        }
      }

      let autoRotX = reduce ? 0 : Math.sin(t * 0.15) * (handMode === "rotate" ? 0.05 : 0.12);
      if (!reduce && handMode !== "rotate") {
        autoRotX += my * 0.04;
      }

      if (hc) {
        appliedZoom += (hc.zoom - appliedZoom) * 0.11;
        appliedScale += (hc.scale - appliedScale) * 0.1;
        camera.position.z = appliedZoom;
      } else {
        appliedZoom += (5.4 - appliedZoom) * 0.04;
        appliedScale += (1 - appliedScale) * 0.05;
        camera.position.z = appliedZoom;
      }

      group.rotation.y = autoRotY + (hc?.rotY ?? 0);
      group.rotation.x = autoRotX + (hc?.rotX ?? 0);

      const br = reduce ? 1 : 1 + Math.sin(t * 1.57) * 0.045;
      group.scale.setScalar(br * appliedScale);
      boostRef.current *= 0.94;
      pMat.size = 0.13 + boost * 0.09;
      lMat.opacity = 0.18 + boost * 0.5;
      coreLayers.forEach((s, i) => {
        const u = s.userData;
        const fl = reduce
          ? 0
          : Math.sin(t * u.sp + u.ph) * 0.05 + Math.sin(t * 0.5) * 0.03;
        s.scale.setScalar(u.base * br * (1 + fl) + boost * (1.6 - i * 0.3));
        s.material.opacity = u.op * (1 + fl * 0.6) + boost * 0.12;
      });

      // 커서 글로우 — 부드러운 추적 + 코어 색상 그라데이션
      if (!reduce && pointerIn && screenToGlow(px, py)) {
        glowTarget.copy(glowHit);
        glowPos.lerp(glowTarget, 0.065);
        cursorGlow.position.copy(glowPos);
        const targetOp = GLOW_BASE_OP + boost * 0.1;
        glowOp += (targetOp - glowOp) * 0.08;
        const breath = Math.sin(t * 1.4) * 0.06;
        cursorGlow.scale.setScalar(
          GLOW_BASE_SCALE * (1 + breath) + boost * 0.35,
        );
        const colorMix =
          0.35 + THREE.MathUtils.clamp((glowPos.y + 1.8) / 3.6, 0, 1) * 0.45;
        glowMat.color.copy(COL_FROM).lerp(COL_TO, colorMix);
      } else {
        glowOp += (0 - glowOp) * 0.12;
      }
      glowMat.opacity = glowOp;

      bloom.strength =
        0.85 + boost * 0.6 + glowOp * 0.15 + (hc?.active ? 0.12 : 0);
      composer.render();
    };
    animate();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onPointer);
      document.documentElement.removeEventListener("mouseleave", onPointerLeave);
      document.documentElement.removeEventListener("mouseenter", onPointerEnter);
      composer.dispose();
      renderer.dispose();
      pGeo.dispose();
      lGeo.dispose();
      pMat.dispose();
      lMat.dispose();
      glowMat.dispose();
      TEX_DOT.dispose();
      TEX_SOFT.dispose();
      coreLayers.forEach((s) => s.material.dispose());
    };
  }, [reduce, handControlRef]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-[1] h-screen w-screen transition-[filter] duration-[550ms] ease-apple"
      style={{ filter: dimmed ? "brightness(0.4) saturate(0.85)" : "none" }}
    />
  );
});

export default Core;
