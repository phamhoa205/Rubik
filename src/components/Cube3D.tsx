import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import {
  CORNERS,
  EDGES,
  FACE_OFFSET,
  Face,
  StickerColor,
} from '../lib/cube/constants';

export interface AnimatedMove {
  move: string;
  nonce: number;
}

interface Cube3DProps {
  facelets: StickerColor[];
  onPaintSticker: (index: number) => void;
  readOnly?: boolean;
  showSpeffz?: boolean;
  animatedMove?: AnimatedMove | null;
}

// Bright, clean, vivid matte speedcube colors (zero specular glare)
const GAN_COLORS: Record<StickerColor, number> = {
  U: 0xffffff, // Pure crisp white
  D: 0xffdf00, // Bright vibrant yellow
  F: 0x16c758, // Bright emerald green
  B: 0x2574ff, // Bright royal blue
  R: 0xf42c38, // Bright clear red
  L: 0xff7b14, // Bright GAN orange
  X: 0xa3b2c6, // Clean neutral gray for empty stickers
};

const LABEL_TEXT_COLOR: Record<StickerColor, string> = {
  U: '#1e293b',
  D: '#1e293b',
  F: '#ffffff',
  B: '#ffffff',
  R: '#ffffff',
  L: '#ffffff',
  X: '#334155',
};

const SPEFFZ_BY_INDEX: Record<number, string> = {};
for (const e of EDGES) {
  SPEFFZ_BY_INDEX[e.indices[0]] = e.speffz[0];
  SPEFFZ_BY_INDEX[e.indices[1]] = e.speffz[1];
}
for (const c of CORNERS) {
  SPEFFZ_BY_INDEX[c.indices[0]] = c.speffz[0];
  SPEFFZ_BY_INDEX[c.indices[1]] = c.speffz[1];
  SPEFFZ_BY_INDEX[c.indices[2]] = c.speffz[2];
}

const VIEW_PRESETS: { label: string; x: number; y: number }[] = [
  { label: '3D Trước', x: 0.44, y: -0.62 },
  { label: '3D Sau', x: -0.42, y: 2.52 },
  { label: 'U', x: 1.54, y: 0 },
  { label: 'F', x: 0, y: 0 },
  { label: 'R', x: 0, y: -Math.PI / 2 },
  { label: 'B', x: 0, y: Math.PI },
  { label: 'L', x: 0, y: Math.PI / 2 },
  { label: 'D', x: -1.54, y: 0 },
];

function createFlorianShape(
  w: number,
  h: number,
  rTL: number,
  rTR: number,
  rBR: number,
  rBL: number
): THREE.Shape {
  const hw = w / 2;
  const hh = h / 2;
  const s = new THREE.Shape();

  s.moveTo(-hw + rBL, -hh);
  s.lineTo(hw - rBR, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + rBR);
  s.lineTo(hw, hh - rTR);
  s.quadraticCurveTo(hw, hh, hw - rTR, hh);
  s.lineTo(-hw + rTL, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - rTL);
  s.lineTo(-hw, -hh + rBL);
  s.quadraticCurveTo(-hw, -hh, -hw + rBL, -hh);

  return s;
}

function getFlorianRadii(row: number, col: number): [number, number, number, number] {
  const rOut = 0.085;
  const rIn = 0.285;
  if (row === 1 && col === 1) return [rIn, rIn, rIn, rIn];
  if (row === 0 && col === 1) return [rOut, rOut, rIn, rIn];
  if (row === 2 && col === 1) return [rIn, rIn, rOut, rOut];
  if (row === 1 && col === 0) return [rOut, rIn, rIn, rOut];
  if (row === 1 && col === 2) return [rIn, rOut, rOut, rIn];
  if (row === 0 && col === 0) return [rOut, rOut, rIn, rOut];
  if (row === 0 && col === 2) return [rOut, rOut, rOut, rIn];
  if (row === 2 && col === 0) return [rOut, rIn, rOut, rOut];
  return [rIn, rOut, rOut, rOut];
}

function makeLabelTexture(text: string, color: string, isCenter: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);

  if (isCenter) {
    ctx.strokeStyle = color === '#ffffff' ? 'rgba(255,255,255,0.4)' : 'rgba(30,41,59,0.22)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(64, 64, 42, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.fillStyle = color;
  ctx.font = isCenter
    ? '800 46px Inter, system-ui, sans-serif'
    : '800 42px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 64, 66);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

interface FacePlacement {
  face: Face;
  rot: [number, number, number];
  getPos: (row: number, col: number) => [number, number, number];
  getCubie: (row: number, col: number) => [number, number, number];
}

const FACE_PLACEMENTS: FacePlacement[] = [
  {
    face: 'F',
    rot: [0, 0, 0],
    getPos: (r, c) => [c - 1, 1 - r, 1.335],
    getCubie: (r, c) => [c - 1, 1 - r, 1],
  },
  {
    face: 'B',
    rot: [0, Math.PI, 0],
    getPos: (r, c) => [1 - c, 1 - r, -1.335],
    getCubie: (r, c) => [1 - c, 1 - r, -1],
  },
  {
    face: 'R',
    rot: [0, Math.PI / 2, 0],
    getPos: (r, c) => [1.335, 1 - r, 1 - c],
    getCubie: (r, c) => [1, 1 - r, 1 - c],
  },
  {
    face: 'L',
    rot: [0, -Math.PI / 2, 0],
    getPos: (r, c) => [-1.335, 1 - r, c - 1],
    getCubie: (r, c) => [-1, 1 - r, c - 1],
  },
  {
    face: 'U',
    rot: [-Math.PI / 2, 0, 0],
    getPos: (r, c) => [c - 1, 1.335, r - 1],
    getCubie: (r, c) => [c - 1, 1, r - 1],
  },
  {
    face: 'D',
    rot: [Math.PI / 2, 0, 0],
    getPos: (r, c) => [c - 1, -1.335, 1 - r],
    getCubie: (r, c) => [c - 1, -1, 1 - r],
  },
];

interface StickerRefs {
  mesh: THREE.Mesh;
  material: THREE.MeshLambertMaterial;
  labelMesh: THREE.Mesh;
  labelMaterial: THREE.MeshBasicMaterial;
  face: Face;
  isCenter: boolean;
  speffz: string;
  cubie: [number, number, number];
  homePos: [number, number, number];
  homeRot: [number, number, number];
}

interface ActiveTurnAnim {
  axis: 'x' | 'y' | 'z';
  startAngle: number;
  startTime: number;
  durationMs: number;
  attached: StickerRefs[];
}

function getMoveAxisAndAngle(move: string): {
  axis: 'x' | 'y' | 'z';
  layerCoord: number;
  angle: number;
} | null {
  const face = move[0] as Face;
  const suffix = move.slice(1);
  let axis: 'x' | 'y' | 'z';
  let layerCoord: number;
  let baseAngle: number;

  switch (face) {
    case 'U':
      axis = 'y';
      layerCoord = 1;
      baseAngle = -Math.PI / 2;
      break;
    case 'D':
      axis = 'y';
      layerCoord = -1;
      baseAngle = Math.PI / 2;
      break;
    case 'R':
      axis = 'x';
      layerCoord = 1;
      baseAngle = -Math.PI / 2;
      break;
    case 'L':
      axis = 'x';
      layerCoord = -1;
      baseAngle = Math.PI / 2;
      break;
    case 'F':
      axis = 'z';
      layerCoord = 1;
      baseAngle = -Math.PI / 2;
      break;
    case 'B':
      axis = 'z';
      layerCoord = -1;
      baseAngle = Math.PI / 2;
      break;
    default:
      return null;
  }

  let angle = baseAngle;
  if (suffix === "'") angle = -baseAngle;
  else if (suffix === '2') angle = baseAngle * 2;

  return { axis, layerCoord, angle };
}

export const Cube3D: React.FC<Cube3DProps> = ({
  facelets,
  onPaintSticker,
  readOnly = false,
  showSpeffz = false,
  animatedMove = null,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stickerRefs = useRef<StickerRefs[]>([]);
  const cubeGroupRef = useRef<THREE.Group | null>(null);
  const pivotGroupRef = useRef<THREE.Group | null>(null);
  const turnAnimRef = useRef<ActiveTurnAnim | null>(null);
  const lastNonceRef = useRef<number>(-1);

  const targetRotRef = useRef({ x: 0.44, y: -0.62 });
  const currentRotRef = useRef({ x: 0.44, y: -0.62 });
  const onPaintRef = useRef(onPaintSticker);
  const readOnlyRef = useRef(readOnly);
  const textureCacheRef = useRef<Map<string, THREE.CanvasTexture>>(new Map());

  onPaintRef.current = onPaintSticker;
  readOnlyRef.current = readOnly;

  const finishTurnAnim = () => {
    const anim = turnAnimRef.current;
    const cubeGroup = cubeGroupRef.current;
    const pivotGroup = pivotGroupRef.current;
    if (!anim || !cubeGroup || !pivotGroup) return;

    pivotGroup.rotation.set(0, 0, 0);
    for (const s of anim.attached) {
      cubeGroup.add(s.mesh);
      s.mesh.position.set(s.homePos[0], s.homePos[1], s.homePos[2]);
      s.mesh.rotation.set(s.homeRot[0], s.homeRot[1], s.homeRot[2]);
    }
    turnAnimRef.current = null;
  };

  // Build Three.js scene once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();

    const width = container.clientWidth || 360;
    const height = container.clientHeight || 320;
    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 100);
    camera.position.set(0, 0, 7.6);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.NoToneMapping;
    container.appendChild(renderer.domElement);

    // Bright, crisp diffuse studio lighting — pure matte with zero specular glare
    const ambientLight = new THREE.AmbientLight(0xffffff, 2.05);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.05);
    keyLight.position.set(4, 7, 6);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xffffff, 0.55);
    fillLight.position.set(-5, -4, -3);
    scene.add(fillLight);

    // Root pivot for smooth 3D rotation
    const cubeGroup = new THREE.Group();
    scene.add(cubeGroup);
    cubeGroupRef.current = cubeGroup;

    // Layer animation pivot inside cubeGroup
    const pivotGroup = new THREE.Group();
    cubeGroup.add(pivotGroup);
    pivotGroupRef.current = pivotGroup;

    // Pure matte dark internal core — never reflects glare at any angle
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0x111827,
    });
    const coreBoxGeo = new THREE.BoxGeometry(2.74, 2.74, 2.74);
    const coreBox = new THREE.Mesh(coreBoxGeo, coreMat);
    cubeGroup.add(coreBox);

    const coreSphereGeo = new THREE.SphereGeometry(1.42, 24, 24);
    const coreSphere = new THREE.Mesh(coreSphereGeo, coreMat);
    cubeGroup.add(coreSphere);

    // Reusable 9 Florian cap geometries
    const capGeometries: THREE.ExtrudeGeometry[] = [];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const [rTL, rTR, rBR, rBL] = getFlorianRadii(r, c);
        const shape = createFlorianShape(0.895, 0.895, rTL, rTR, rBR, rBL);
        const geo = new THREE.ExtrudeGeometry(shape, {
          depth: 0.13,
          bevelEnabled: true,
          bevelThickness: 0.042,
          bevelSize: 0.038,
          bevelSegments: 5,
          curveSegments: 14,
        });
        capGeometries.push(geo);
      }
    }

    const labelGeo = new THREE.PlaneGeometry(0.64, 0.64);
    const createdStickers: StickerRefs[] = new Array(54);
    const clickableMeshes: THREE.Mesh[] = [];

    for (const placement of FACE_PLACEMENTS) {
      const base = FACE_OFFSET[placement.face];
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          const localIdx = r * 3 + c;
          const globalIdx = base + localIdx;
          const isCenter = localIdx === 4;

          const mat = new THREE.MeshLambertMaterial({
            color: GAN_COLORS[placement.face],
          });

          const mesh = new THREE.Mesh(capGeometries[localIdx], mat);
          const homePos = placement.getPos(r, c);
          const homeRot = placement.rot;
          const cubie = placement.getCubie(r, c);
          mesh.position.set(homePos[0], homePos[1], homePos[2]);
          mesh.rotation.set(homeRot[0], homeRot[1], homeRot[2]);
          mesh.userData = { globalIdx, isCenter };
          cubeGroup.add(mesh);

          if (!isCenter) {
            clickableMeshes.push(mesh);
          }

          const labelMat = new THREE.MeshBasicMaterial({
            transparent: true,
            depthWrite: false,
            opacity: isCenter ? 0.92 : 0.88,
          });
          const labelMesh = new THREE.Mesh(labelGeo, labelMat);
          labelMesh.position.set(0, 0, 0.176);
          labelMesh.visible = isCenter;
          mesh.add(labelMesh);

          createdStickers[globalIdx] = {
            mesh,
            material: mat,
            labelMesh,
            labelMaterial: labelMat,
            face: placement.face,
            isCenter,
            speffz: SPEFFZ_BY_INDEX[globalIdx] ?? '',
            cubie,
            homePos,
            homeRot,
          };
        }
      }
    }

    stickerRefs.current = createdStickers;

    // Raycaster for 3D click-to-paint & hover highlight
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let hoveredMesh: THREE.Mesh | null = null;

    const getHitSticker = (clientX: number, clientY: number): THREE.Mesh | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return null;
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      return hits.length > 0 ? (hits[0].object as THREE.Mesh) : null;
    };

    const setHover = (mesh: THREE.Mesh | null) => {
      if (hoveredMesh === mesh) return;
      if (hoveredMesh) {
        (hoveredMesh.material as THREE.MeshLambertMaterial).emissive.setHex(0x000000);
      }
      hoveredMesh = mesh;
      if (hoveredMesh && !readOnlyRef.current) {
        (hoveredMesh.material as THREE.MeshLambertMaterial).emissive.setHex(0x1f1f1f);
        renderer.domElement.style.cursor = 'pointer';
      } else {
        renderer.domElement.style.cursor = drag.active ? 'grabbing' : 'grab';
      }
    };

    const drag = {
      active: false,
      pointerId: -1,
      startX: 0,
      startY: 0,
      lastX: 0,
      lastY: 0,
      moved: false,
    };

    const onPointerDown = (e: PointerEvent) => {
      drag.active = true;
      drag.pointerId = e.pointerId;
      drag.startX = e.clientX;
      drag.startY = e.clientY;
      drag.lastX = e.clientX;
      drag.lastY = e.clientY;
      drag.moved = false;
      renderer.domElement.setPointerCapture(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (drag.active && drag.pointerId === e.pointerId) {
        const dx = e.clientX - drag.lastX;
        const dy = e.clientY - drag.lastY;
        if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 6) {
          drag.moved = true;
          setHover(null);
          renderer.domElement.style.cursor = 'grabbing';
        }
        drag.lastX = e.clientX;
        drag.lastY = e.clientY;

        if (drag.moved) {
          targetRotRef.current.y += dx * 0.011;
          targetRotRef.current.x = Math.max(
            -1.56,
            Math.min(1.56, targetRotRef.current.x + dy * 0.011)
          );
        }
      } else if (e.pointerType === 'mouse' && !readOnlyRef.current) {
        const hit = getHitSticker(e.clientX, e.clientY);
        setHover(hit);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (drag.pointerId !== e.pointerId) return;
      const wasTap = !drag.moved;
      drag.active = false;
      renderer.domElement.style.cursor = 'grab';

      if (wasTap && !readOnlyRef.current) {
        const hit = getHitSticker(e.clientX, e.clientY);
        if (hit && typeof hit.userData.globalIdx === 'number') {
          onPaintRef.current(hit.userData.globalIdx);
        }
      }
    };

    const onPointerLeave = () => {
      setHover(null);
    };

    renderer.domElement.style.cursor = 'grab';
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointercancel', onPointerUp);
    renderer.domElement.addEventListener('pointerleave', onPointerLeave);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(1, Math.floor(entry.contentRect.width));
        const h = Math.max(1, Math.floor(entry.contentRect.height));
        const aspect = w / h;
        camera.aspect = aspect;
        camera.position.z = aspect < 1 ? 7.6 / Math.max(aspect, 0.78) : 7.6;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    // Animation loop: camera damping + 3D face layer rotation
    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const curr = currentRotRef.current;
      const tgt = targetRotRef.current;
      curr.x += (tgt.x - curr.x) * 0.16;
      curr.y += (tgt.y - curr.y) * 0.16;
      cubeGroup.rotation.order = 'XYZ';
      cubeGroup.rotation.x = curr.x;
      cubeGroup.rotation.y = curr.y;

      const anim = turnAnimRef.current;
      if (anim) {
        const elapsed = performance.now() - anim.startTime;
        const progress = Math.min(1, elapsed / anim.durationMs);
        // Smooth easeOutCubic
        const eased = 1 - Math.pow(1 - progress, 3);
        const currentAngle = anim.startAngle * (1 - eased);
        pivotGroup.rotation.set(0, 0, 0);
        pivotGroup.rotation[anim.axis] = currentAngle;

        if (progress >= 1) {
          finishTurnAnim();
        }
      }

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerUp);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);

      coreBoxGeo.dispose();
      coreSphereGeo.dispose();
      coreMat.dispose();
      labelGeo.dispose();
      capGeometries.forEach((g) => g.dispose());
      createdStickers.forEach((s) => {
        s.material.dispose();
        s.labelMaterial.dispose();
      });
      textureCacheRef.current.forEach((t) => t.dispose());
      textureCacheRef.current.clear();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Sync facelet colors & Speffz/center decals whenever state changes
  useEffect(() => {
    const getCachedTexture = (text: string, color: string, isCenter: boolean) => {
      const key = `${text}|${color}|${isCenter ? 1 : 0}`;
      let tex = textureCacheRef.current.get(key);
      if (!tex) {
        tex = makeLabelTexture(text, color, isCenter);
        textureCacheRef.current.set(key, tex);
      }
      return tex;
    };

    for (let i = 0; i < 54; i++) {
      const ref = stickerRefs.current[i];
      if (!ref) continue;
      const colorCode = facelets[i] ?? 'X';
      ref.material.color.setHex(GAN_COLORS[colorCode]);

      if (ref.isCenter) {
        ref.labelMaterial.map = getCachedTexture(ref.face, LABEL_TEXT_COLOR[colorCode], true);
        ref.labelMaterial.needsUpdate = true;
        ref.labelMesh.visible = true;
      } else if (showSpeffz && ref.speffz) {
        ref.labelMaterial.map = getCachedTexture(ref.speffz, LABEL_TEXT_COLOR[colorCode], false);
        ref.labelMaterial.needsUpdate = true;
        ref.labelMesh.visible = true;
      } else {
        ref.labelMesh.visible = false;
      }
    }
  }, [facelets, showSpeffz]);

  // Trigger real 3D layer rotation animation when animatedMove changes
  useEffect(() => {
    if (!animatedMove || animatedMove.nonce === lastNonceRef.current) return;
    lastNonceRef.current = animatedMove.nonce;

    const pivotGroup = pivotGroupRef.current;
    if (!pivotGroup) return;

    // Snap any ongoing animation cleanly first
    finishTurnAnim();

    const parsed = getMoveAxisAndAngle(animatedMove.move);
    if (!parsed) return;

    const axisIdx = parsed.axis === 'x' ? 0 : parsed.axis === 'y' ? 1 : 2;
    const attached: StickerRefs[] = [];
    for (const s of stickerRefs.current) {
      if (s && s.cubie[axisIdx] === parsed.layerCoord) {
        pivotGroup.add(s.mesh);
        attached.push(s);
      }
    }

    // Start pre-rotated by -angle so at t=0 stickers match pre-move state, then ease to 0
    const startAngle = -parsed.angle;
    pivotGroup.rotation.set(0, 0, 0);
    pivotGroup.rotation[parsed.axis] = startAngle;

    turnAnimRef.current = {
      axis: parsed.axis,
      startAngle,
      startTime: performance.now(),
      durationMs: animatedMove.move.endsWith('2') ? 340 : 260,
      attached,
    };
  }, [animatedMove]);

  return (
    <div className="relative rounded-xl bg-gradient-to-b from-white via-sky-50/40 to-slate-100/70 border border-slate-200/90 overflow-hidden">
      {/* Top Camera Preset Bar */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 px-3 pt-2.5 pb-1.5 border-b border-slate-200/70 bg-white/80">
        <span className="text-[11px] font-semibold text-slate-600">
          Chạm ô để tô · Kéo để xoay 3D
        </span>
        <div className="flex flex-wrap items-center gap-1">
          {VIEW_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                targetRotRef.current = { x: preset.x, y: preset.y };
              }}
              className="px-2.5 py-1 sm:px-2 sm:py-0.5 rounded-md text-[11px] font-bold bg-white hover:bg-sky-50 hover:text-sky-700 hover:border-sky-300 text-slate-700 border border-slate-200 transition-colors cursor-pointer"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Three.js WebGL Canvas Container */}
      <div className="relative w-full h-[310px] sm:h-[360px]">
        <div ref={containerRef} className="w-full h-full touch-none select-none" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 w-44 h-5 rounded-full bg-slate-900/10 blur-md"
        />
      </div>
    </div>
  );
};
