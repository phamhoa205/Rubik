import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { FACES, Face, StickerColor } from '../lib/cube/constants';
import { parseNxNMoveToken } from '../lib/puzzles/nxn';
import { AnimatedMove } from './Cube3D';

interface Cube3DNxNProps {
  size: 2 | 3 | 4 | 5;
  facelets: StickerColor[];
  onPaintSticker: (index: number) => void;
  readOnly?: boolean;
  cubeStyle?: 'standard' | 'mirror' | 'fisher' | 'void';
  animatedMove?: AnimatedMove | null;
}

const MATTE_COLORS: Record<StickerColor, number> = {
  U: 0xffffff,
  D: 0xffdf00,
  F: 0x16c758,
  B: 0x2574ff,
  R: 0xf42c38,
  L: 0xff7b14,
  X: 0xa3b2c6,
};

// Mirror cube uses refined brushed metallic tones by face thickness so each piece is distinguishable
const MIRROR_COLORS: Record<StickerColor, number> = {
  U: 0xf1f5f9,
  D: 0x94a3b8,
  F: 0xe2e8f0,
  B: 0x64748b,
  R: 0xcbd5e1,
  L: 0x475569,
  X: 0x334155,
};

const VIEW_PRESETS: { label: string; x: number; y: number }[] = [
  { label: 'Trước', x: 0.44, y: -0.62 },
  { label: 'Sau', x: -0.42, y: 2.52 },
  { label: 'U', x: 1.54, y: 0 },
  { label: 'F', x: 0, y: 0 },
  { label: 'R', x: 0, y: -Math.PI / 2 },
  { label: 'B', x: 0, y: Math.PI },
  { label: 'L', x: 0, y: Math.PI / 2 },
  { label: 'D', x: -1.54, y: 0 },
];

function createRoundedSquareShape(w: number, r: number): THREE.Shape {
  const hw = w / 2;
  const s = new THREE.Shape();
  s.moveTo(-hw + r, -hw);
  s.lineTo(hw - r, -hw);
  s.quadraticCurveTo(hw, -hw, hw, -hw + r);
  s.lineTo(hw, hw - r);
  s.quadraticCurveTo(hw, hw, hw - r, hw);
  s.lineTo(-hw + r, hw);
  s.quadraticCurveTo(-hw, hw, -hw, hw - r);
  s.lineTo(-hw, -hw + r);
  s.quadraticCurveTo(-hw, -hw, -hw + r, -hw);
  return s;
}

interface CapRef {
  mesh: THREE.Mesh;
  material: THREE.MeshLambertMaterial;
  cubie: [number, number, number]; // integer grid coords in [0..n-1]
  homePos: [number, number, number];
  homeRot: [number, number, number];
}

interface ActiveTurn {
  axis: 'x' | 'y' | 'z';
  startAngle: number;
  startTime: number;
  durationMs: number;
  attached: CapRef[];
}

export const Cube3DNxN: React.FC<Cube3DNxNProps> = ({
  size,
  facelets,
  onPaintSticker,
  readOnly = false,
  cubeStyle = 'standard',
  animatedMove = null,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const capRefs = useRef<(CapRef | null)[]>([]);
  const cubeGroupRef = useRef<THREE.Group | null>(null);
  const pivotGroupRef = useRef<THREE.Group | null>(null);
  const turnAnimRef = useRef<ActiveTurn | null>(null);
  const lastNonceRef = useRef<number>(-1);

  const targetRotRef = useRef({ x: 0.44, y: -0.62 });
  const currentRotRef = useRef({ x: 0.44, y: -0.62 });
  const onPaintRef = useRef(onPaintSticker);
  const readOnlyRef = useRef(readOnly);
  onPaintRef.current = onPaintSticker;
  readOnlyRef.current = readOnly;

  const finishTurn = () => {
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

    const ambientLight = new THREE.AmbientLight(0xffffff, 2.05);
    scene.add(ambientLight);
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.05);
    keyLight.position.set(4, 7, 6);
    scene.add(keyLight);
    const fillLight = new THREE.DirectionalLight(0xffffff, 0.55);
    fillLight.position.set(-5, -4, -3);
    scene.add(fillLight);

    const cubeGroup = new THREE.Group();
    if (cubeStyle === 'fisher') {
      cubeGroup.rotation.z = Math.PI / 8;
    }
    scene.add(cubeGroup);
    cubeGroupRef.current = cubeGroup;

    const pivotGroup = new THREE.Group();
    cubeGroup.add(pivotGroup);
    pivotGroupRef.current = pivotGroup;

    // Dark matte core
    const coreMat = new THREE.MeshBasicMaterial({ color: 0x111827 });
    const coreGeo = new THREE.BoxGeometry(2.86, 2.86, 2.86);
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    cubeGroup.add(coreMesh);

    const cell = 3.0 / size;
    const capWidth = cell * 0.87;
    const radius = cell * 0.12;
    const shape = createRoundedSquareShape(capWidth, radius);
    const capGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.08,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.022,
      bevelSegments: 3,
      curveSegments: 8,
    });

    const total = 6 * size * size;
    const created: (CapRef | null)[] = new Array(total).fill(null);
    const clickable: THREE.Mesh[] = [];
    const halfOffset = (size - 1) / 2;
    const faceDist = 1.41;

    const colorMap = cubeStyle === 'mirror' ? MIRROR_COLORS : MATTE_COLORS;

    FACES.forEach((face, fIdx) => {
      const base = fIdx * size * size;
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          const localIdx = r * size + c;
          const globalIdx = base + localIdx;
          const isTrueCenter = size % 2 === 1 && r === Math.floor(size / 2) && c === Math.floor(size / 2);

          // Void cube omits the 6 center caps to show hollow holes
          if (cubeStyle === 'void' && isTrueCenter) {
            continue;
          }

          let px = 0;
          let py = 0;
          let pz = 0;
          let rot: [number, number, number] = [0, 0, 0];
          let cubie: [number, number, number] = [0, 0, 0];

          const cx = (c - halfOffset) * cell;
          const cy = (halfOffset - r) * cell;

          if (face === 'F') {
            px = cx;
            py = cy;
            pz = faceDist;
            rot = [0, 0, 0];
            cubie = [c, size - 1 - r, size - 1];
          } else if (face === 'B') {
            px = -cx;
            py = cy;
            pz = -faceDist;
            rot = [0, Math.PI, 0];
            cubie = [size - 1 - c, size - 1 - r, 0];
          } else if (face === 'R') {
            px = faceDist;
            py = cy;
            pz = -cx;
            rot = [0, Math.PI / 2, 0];
            cubie = [size - 1, size - 1 - r, size - 1 - c];
          } else if (face === 'L') {
            px = -faceDist;
            py = cy;
            pz = cx;
            rot = [0, -Math.PI / 2, 0];
            cubie = [0, size - 1 - r, c];
          } else if (face === 'U') {
            px = cx;
            py = faceDist;
            pz = -cy;
            rot = [-Math.PI / 2, 0, 0];
            cubie = [c, size - 1, r];
          } else {
            px = cx;
            py = -faceDist;
            pz = cy;
            rot = [Math.PI / 2, 0, 0];
            cubie = [c, 0, size - 1 - r];
          }

          // Mirror cube subtle thickness offset per sticker color for iconic stepped 3D look
          const mat = new THREE.MeshLambertMaterial({ color: colorMap[face] });
          const mesh = new THREE.Mesh(capGeo, mat);
          mesh.position.set(px, py, pz);
          mesh.rotation.set(rot[0], rot[1], rot[2]);
          mesh.userData = { globalIdx, isCenter: isTrueCenter };
          cubeGroup.add(mesh);

          if (!isTrueCenter) {
            clickable.push(mesh);
          }

          created[globalIdx] = {
            mesh,
            material: mat,
            cubie,
            homePos: [px, py, pz],
            homeRot: rot,
          };
        }
      }
    });

    capRefs.current = created;

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let hoveredMesh: THREE.Mesh | null = null;

    const getHit = (clientX: number, clientY: number): THREE.Mesh | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return null;
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(clickable, false);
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

    const drag = { active: false, pointerId: -1, startX: 0, startY: 0, lastX: 0, lastY: 0, moved: false };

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
          targetRotRef.current.x = Math.max(-1.56, Math.min(1.56, targetRotRef.current.x + dy * 0.011));
        }
      } else if (e.pointerType === 'mouse' && !readOnlyRef.current) {
        setHover(getHit(e.clientX, e.clientY));
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (drag.pointerId !== e.pointerId) return;
      const wasTap = !drag.moved;
      drag.active = false;
      renderer.domElement.style.cursor = 'grab';
      if (wasTap && !readOnlyRef.current) {
        const hit = getHit(e.clientX, e.clientY);
        if (hit && typeof hit.userData.globalIdx === 'number') {
          onPaintRef.current(hit.userData.globalIdx);
        }
      }
    };

    renderer.domElement.style.cursor = 'grab';
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointercancel', onPointerUp);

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
        const progress = Math.min(1, (performance.now() - anim.startTime) / anim.durationMs);
        const eased = 1 - Math.pow(1 - progress, 3);
        pivotGroup.rotation.set(0, 0, 0);
        pivotGroup.rotation[anim.axis] = anim.startAngle * (1 - eased);
        if (progress >= 1) finishTurn();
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
      coreGeo.dispose();
      coreMat.dispose();
      capGeo.dispose();
      created.forEach((c) => c?.material.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [size, cubeStyle]);

  // Sync colors
  useEffect(() => {
    const colorMap = cubeStyle === 'mirror' ? MIRROR_COLORS : MATTE_COLORS;
    for (let i = 0; i < facelets.length; i++) {
      const cap = capRefs.current[i];
      if (!cap) continue;
      const c = facelets[i] ?? 'X';
      cap.material.color.setHex(colorMap[c]);
    }
  }, [facelets, cubeStyle]);

  // Animate layer rotation (including wide moves Uw/Rw/Fw on 4x4 & 5x5!)
  useEffect(() => {
    if (!animatedMove || animatedMove.nonce === lastNonceRef.current) return;
    lastNonceRef.current = animatedMove.nonce;

    const pivotGroup = pivotGroupRef.current;
    if (!pivotGroup) return;
    finishTurn();

    const parsed = parseNxNMoveToken(animatedMove.move);
    if (!parsed) return;

    let axis: 'x' | 'y' | 'z';
    let axisIdx: number;
    let fromHigh: boolean;
    let baseAngle: number;

    switch (parsed.face) {
      case 'U': axis = 'y'; axisIdx = 1; fromHigh = true; baseAngle = -Math.PI / 2; break;
      case 'D': axis = 'y'; axisIdx = 1; fromHigh = false; baseAngle = Math.PI / 2; break;
      case 'R': axis = 'x'; axisIdx = 0; fromHigh = true; baseAngle = -Math.PI / 2; break;
      case 'L': axis = 'x'; axisIdx = 0; fromHigh = false; baseAngle = Math.PI / 2; break;
      case 'F': axis = 'z'; axisIdx = 2; fromHigh = true; baseAngle = -Math.PI / 2; break;
      case 'B': axis = 'z'; axisIdx = 2; fromHigh = false; baseAngle = Math.PI / 2; break;
    }

    const depth = Math.min(parsed.depth, size - 1);
    const angle = parsed.turns === 2 ? baseAngle * 2 : parsed.turns === 3 ? -baseAngle : baseAngle;

    const attached: CapRef[] = [];
    for (const s of capRefs.current) {
      if (!s) continue;
      const coord = s.cubie[axisIdx];
      const inLayer = fromHigh ? coord >= size - depth : coord < depth;
      if (inLayer) {
        pivotGroup.add(s.mesh);
        attached.push(s);
      }
    }

    const startAngle = -angle;
    pivotGroup.rotation.set(0, 0, 0);
    pivotGroup.rotation[axis] = startAngle;

    turnAnimRef.current = {
      axis,
      startAngle,
      startTime: performance.now(),
      durationMs: parsed.turns === 2 ? 320 : 250,
      attached,
    };
  }, [animatedMove, size]);

  return (
    <div className="relative rounded-xl bg-slate-50/70 border border-slate-200/80 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-1.5 px-3 py-2 border-b border-slate-200/70 bg-white">
        <span className="text-[11px] font-medium text-slate-500">
          Chạm ô để tô · Kéo xoay 3D
        </span>
        <div className="flex flex-wrap items-center gap-1">
          {VIEW_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                targetRotRef.current = { x: preset.x, y: preset.y };
              }}
              className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 transition-colors cursor-pointer"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>
      <div className="relative w-full h-[300px] sm:h-[340px]">
        <div ref={containerRef} className="w-full h-full touch-none select-none" />
      </div>
    </div>
  );
};
