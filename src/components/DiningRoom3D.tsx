"use client";

import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { SEATING_ZONES } from "@/data/menu";
import type { SeatingZone } from "@/lib/supabase";

interface DiningRoom3DProps {
  selectedZone: SeatingZone;
  onSelectZone: (zone: SeatingZone) => void;
}

export default function DiningRoom3D({ selectedZone, onSelectZone }: DiningRoom3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const selectedZoneRef = useRef<SeatingZone>(selectedZone);
  const onSelectRef = useRef(onSelectZone);
  const [hoveredZone, setHoveredZone] = useState<SeatingZone | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  selectedZoneRef.current = selectedZone;
  onSelectRef.current = onSelectZone;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "default",
        failIfMajorPerformanceCaveat: false,
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const width = container.clientWidth || 560;
    const height = container.clientHeight || 360;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;

    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf4eee5);

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 100);
    camera.position.set(0, 11.2, 14.5);
    camera.lookAt(0, 0.4, 0);

    // Warm sunlit gallery lighting
    const hemi = new THREE.HemisphereLight(0xfff9f0, 0xd8cbb8, 0.95);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff1dc, 1.35);
    sun.position.set(9, 15, 8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 36;
    sun.shadow.camera.left = -10;
    sun.shadow.camera.right = 10;
    sun.shadow.camera.top = 10;
    sun.shadow.camera.bottom = -10;
    scene.add(sun);

    const hearthLight = new THREE.PointLight(0xe86b3a, 2.2, 7.5, 1.6);
    hearthLight.position.set(0, 1.3, -2.5);
    scene.add(hearthLight);

    const privateCandleLight = new THREE.PointLight(0xffb86b, 1.3, 6, 1.8);
    privateCandleLight.position.set(4.5, 1.5, 0);
    scene.add(privateCandleLight);

    // Architectural maquette plinth
    const plinthGroup = new THREE.Group();
    scene.add(plinthGroup);

    const baseGeo = new THREE.BoxGeometry(14.6, 0.45, 8.2);
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0xe7ddd0,
      roughness: 0.85,
      metalness: 0.04,
    });
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.y = -0.225;
    baseMesh.receiveShadow = true;
    plinthGroup.add(baseMesh);

    // Shared materials
    const cedarMat = new THREE.MeshStandardMaterial({ color: 0x8e5d3c, roughness: 0.72 });
    const walnutMat = new THREE.MeshStandardMaterial({ color: 0x4b3123, roughness: 0.6 });
    const plasterMat = new THREE.MeshStandardMaterial({ color: 0xf7f2ea, roughness: 0.9 });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xb89358,
      roughness: 0.35,
      metalness: 0.65,
    });
    const oliveMat = new THREE.MeshStandardMaterial({ color: 0x465b41, roughness: 0.85 });
    const linenMat = new THREE.MeshStandardMaterial({ color: 0xfaf7f2, roughness: 0.92 });

    const zonePads: Record<SeatingZone, THREE.Mesh> = {} as Record<SeatingZone, THREE.Mesh>;
    const zoneRings: Record<SeatingZone, THREE.Mesh> = {} as Record<SeatingZone, THREE.Mesh>;
    const pickableObjects: THREE.Object3D[] = [];

    const createZoneFloor = (
      zone: SeatingZone,
      x: number,
      w: number,
      d: number,
      baseColor: number
    ) => {
      const geo = new THREE.BoxGeometry(w, 0.14, d);
      const mat = new THREE.MeshStandardMaterial({
        color: baseColor,
        roughness: 0.84,
        metalness: 0.04,
      });
      const pad = new THREE.Mesh(geo, mat);
      pad.position.set(x, 0.07, 0);
      pad.receiveShadow = true;
      pad.userData = { zone };
      plinthGroup.add(pad);
      zonePads[zone] = pad;
      pickableObjects.push(pad);

      // Subtle brass/terracotta architectural outline frame
      const ringGeo = new THREE.BoxGeometry(w + 0.16, 0.06, d + 0.16);
      const ringMat = new THREE.MeshStandardMaterial({
        color: 0xa34828,
        roughness: 0.45,
        metalness: 0.3,
        transparent: true,
        opacity: 0.0,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.set(x, 0.03, 0);
      plinthGroup.add(ring);
      zoneRings[zone] = ring;

      // Invisible taller hit-volume for effortless clicking
      const hitGeo = new THREE.BoxGeometry(w, 2.8, d);
      const hitMat = new THREE.MeshBasicMaterial({ visible: false });
      const hit = new THREE.Mesh(hitGeo, hitMat);
      hit.position.set(x, 1.4, 0);
      hit.userData = { zone };
      plinthGroup.add(hit);
      pickableObjects.push(hit);
    };

    const addTableSet = (
      x: number,
      z: number,
      radius: number,
      isRect: boolean,
      zone: SeatingZone,
      tableMat = cedarMat
    ) => {
      const g = new THREE.Group();
      g.position.set(x, 0.14, z);

      const top = isRect
        ? new THREE.Mesh(new THREE.BoxGeometry(radius * 2.1, 0.09, radius * 1.15), tableMat)
        : new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 0.09, 24), tableMat);
      top.position.y = 0.62;
      top.castShadow = true;
      top.receiveShadow = true;
      top.userData = { zone };
      g.add(top);

      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.62, 12), walnutMat);
      leg.position.y = 0.31;
      leg.castShadow = true;
      g.add(leg);

      // Stoneware plates on table
      const plateCount = isRect ? 4 : 3;
      for (let i = 0; i < plateCount; i++) {
        const angle = (i / plateCount) * Math.PI * 2 + 0.4;
        const px = Math.cos(angle) * (radius * 0.56);
        const pz = Math.sin(angle) * (radius * (isRect ? 0.36 : 0.56));
        const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.03, 12), linenMat);
        plate.position.set(px, 0.68, pz);
        g.add(plate);
      }

      plinthGroup.add(g);
    };

    // 1. GARDEN TERRACE (left: x = -4.5)
    createZoneFloor("Garden Terrace", -4.5, 4.3, 6.8, 0xe8e5db);
    // Cedar pergola posts & beams
    const postPositions = [
      [-6.4, -3.1],
      [-2.6, -3.1],
      [-6.4, 3.1],
      [-2.6, 3.1],
    ];
    for (const [px, pz] of postPositions) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.35, 0.14), cedarMat);
      post.position.set(px, 1.3, pz);
      post.castShadow = true;
      plinthGroup.add(post);
    }
    for (let s = -2.9; s <= 2.9; s += 0.72) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.07, 0.11), cedarMat);
      slat.position.set(-4.5, 2.48, s);
      slat.castShadow = true;
      plinthGroup.add(slat);
    }
    // Indigenous garden planters
    const planterCoords = [
      [-6.1, -2.2],
      [-6.1, 0.2],
      [-6.1, 2.3],
      [-3.1, 2.6],
    ];
    for (const [tx, tz] of planterCoords) {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.42, 14), plasterMat);
      pot.position.set(tx, 0.35, tz);
      pot.castShadow = true;
      plinthGroup.add(pot);

      const foliage = new THREE.Mesh(new THREE.DodecahedronGeometry(0.46, 1), oliveMat);
      foliage.position.set(tx, 0.92, tz);
      foliage.scale.set(1, 1.15, 1);
      foliage.castShadow = true;
      plinthGroup.add(foliage);
    }
    addTableSet(-4.5, -1.65, 0.62, false, "Garden Terrace");
    addTableSet(-4.2, 0.35, 0.68, true, "Garden Terrace");
    addTableSet(-4.7, 2.05, 0.56, false, "Garden Terrace");

    // 2. MAIN DINING ROOM (center: x = 0)
    createZoneFloor("Main Dining Room", 0, 4.3, 6.8, 0xf2ebe0);
    // Back limewash wall + Open Wood-Fire Hearth
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.25, 0.22), plasterMat);
    backWall.position.set(0, 1.26, -3.28);
    backWall.receiveShadow = true;
    backWall.castShadow = true;
    plinthGroup.add(backWall);

    const hearthHood = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.5, 0.65), walnutMat);
    hearthHood.position.set(0, 1.62, -2.92);
    hearthHood.castShadow = true;
    plinthGroup.add(hearthHood);

    const emberMat = new THREE.MeshStandardMaterial({
      color: 0xd95d39,
      emissive: 0xc94922,
      emissiveIntensity: 1.6,
      roughness: 0.4,
    });
    const hearthEmbers = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.32, 0.35), emberMat);
    hearthEmbers.position.set(0, 0.68, -2.85);
    plinthGroup.add(hearthEmbers);

    addTableSet(-0.95, -0.75, 0.54, false, "Main Dining Room");
    addTableSet(1.05, -0.55, 0.54, false, "Main Dining Room");
    addTableSet(0.0, 1.55, 0.66, true, "Main Dining Room");

    // 3. PRIVATE CHEF'S TABLE (right: x = 4.5)
    createZoneFloor("Private Chef's Table", 4.5, 4.3, 6.8, 0xeae1d4);
    // Partial limewash architectural walls for intimacy
    const rightBackWall = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.25, 0.22), plasterMat);
    rightBackWall.position.set(4.5, 1.26, -3.28);
    rightBackWall.castShadow = true;
    plinthGroup.add(rightBackWall);

    const dividerWall = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.9, 5.2), plasterMat);
    dividerWall.position.set(2.42, 1.09, -0.65);
    dividerWall.castShadow = true;
    plinthGroup.add(dividerWall);

    // Long Walnut Chef's Table for 8–14 guests
    const longTable = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.11, 4.4), walnutMat);
    longTable.position.set(4.65, 0.78, 0.15);
    longTable.castShadow = true;
    longTable.receiveShadow = true;
    longTable.userData = { zone: "Private Chef's Table" };
    plinthGroup.add(longTable);

    const pedestalA = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.64, 0.35), walnutMat);
    pedestalA.position.set(4.65, 0.44, -1.2);
    plinthGroup.add(pedestalA);

    const pedestalB = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.64, 0.35), walnutMat);
    pedestalB.position.set(4.65, 0.44, 1.5);
    plinthGroup.add(pedestalB);

    // Brass taper candles down the walnut table
    for (let cz = -1.2; cz <= 1.5; cz += 0.9) {
      const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.34, 10), brassMat);
      candle.position.set(4.65, 1.0, cz);
      plinthGroup.add(candle);
    }

    // Raycaster for hover + click
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let localHovered: SeatingZone | null = null;

    const getHitZone = (clientX: number, clientY: number): SeatingZone | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(pickableObjects, false);
      const z = hits[0]?.object?.userData?.zone as SeatingZone | undefined;
      return z ?? null;
    };

    const handlePointerMove = (e: PointerEvent) => {
      const z = getHitZone(e.clientX, e.clientY);
      if (z !== localHovered) {
        localHovered = z;
        setHoveredZone(z);
        renderer.domElement.style.cursor = z ? "pointer" : "grab";
      }
    };

    const handleClick = (e: MouseEvent) => {
      const z = getHitZone(e.clientX, e.clientY);
      if (z) {
        onSelectRef.current(z);
      }
    };

    const handlePointerLeave = () => {
      localHovered = null;
      setHoveredZone(null);
      renderer.domElement.style.cursor = "default";
    };

    renderer.domElement.addEventListener("pointermove", handlePointerMove);
    renderer.domElement.addEventListener("click", handleClick);
    renderer.domElement.addEventListener("pointerleave", handlePointerLeave);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 560;
      const h = container.clientHeight || 360;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", handleResize);

    // Smooth ambient orbit + live zone highlight animation
    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      rafId = window.requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      // Gentle architectural gallery sway
      plinthGroup.rotation.y = Math.sin(t * 0.28) * 0.14;
      hearthLight.intensity = 2.0 + Math.sin(t * 4.2) * 0.35;
      emberMat.emissiveIntensity = 1.45 + Math.sin(t * 3.8) * 0.3;

      const active = selectedZoneRef.current;
      (["Garden Terrace", "Main Dining Room", "Private Chef's Table"] as SeatingZone[]).forEach(
        (zone) => {
          const pad = zonePads[zone];
          const ring = zoneRings[zone];
          if (!pad || !ring) return;

          const isSelected = zone === active;
          const isHovered = zone === localHovered;
          const targetY = isSelected ? 0.16 : isHovered ? 0.11 : 0.07;
          pad.position.y += (targetY - pad.position.y) * 0.12;

          const ringMat = ring.material as THREE.MeshStandardMaterial;
          const targetOpacity = isSelected ? 0.92 : isHovered ? 0.45 : 0.0;
          ringMat.opacity += (targetOpacity - ringMat.opacity) * 0.14;
          ringMat.color.setHex(
            zone === "Garden Terrace" ? 0x3f523b : zone === "Main Dining Room" ? 0xa34828 : 0x8b5e3c
          );
        }
      );

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", handleResize);
      renderer.domElement.removeEventListener("pointermove", handlePointerMove);
      renderer.domElement.removeEventListener("click", handleClick);
      renderer.domElement.removeEventListener("pointerleave", handlePointerLeave);
      renderer.dispose();
    };
  }, []);

  const activeInfo = SEATING_ZONES.find((z) => z.id === selectedZone) ?? SEATING_ZONES[0];

  return (
    <div className="flex flex-col border border-hairline bg-[#F4EEE5]">
      <div className="flex items-center justify-between border-b border-hairline px-5 py-3.5 bg-[#FAF7F2]">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#A34828]">
            Interactive 3D Maquette
          </p>
          <p className="font-serif text-lg text-[#1C1917]">
            Click a room to select your seating zone
          </p>
        </div>
        <span className="font-mono text-[11px] text-[#57534E]">
          {hoveredZone ? `Preview: ${hoveredZone}` : `Selected: ${selectedZone}`}
        </span>
      </div>

      {/* 3D Canvas or graceful architectural fallback */}
      <div className="relative h-[300px] sm:h-[340px] w-full overflow-hidden">
        {!webglFailed ? (
          <div ref={mountRef} className="h-full w-full" aria-label="Interactive 3D map of Karura Table seating zones" />
        ) : (
          <div className="grid h-full grid-cols-3 gap-3 p-6 bg-[#F4EEE5]">
            {SEATING_ZONES.map((z) => {
              const active = z.id === selectedZone;
              return (
                <button
                  key={z.id}
                  type="button"
                  onClick={() => onSelectZone(z.id)}
                  className={`flex flex-col justify-between border p-4 text-left transition-colors ${
                    active
                      ? "border-[#A34828] bg-[#FAF7F2]"
                      : "border-hairline bg-[#FAF7F2]/60 hover:bg-[#FAF7F2]"
                  }`}
                >
                  <span className="font-mono text-[10px] uppercase tracking-widest text-[#A34828]">
                    {z.capacity}
                  </span>
                  <span className="font-serif text-xl text-[#1C1917]">{z.shortLabel}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Subtle zone selector bar overlaid neatly at bottom of stage */}
        <div className="absolute inset-x-3 bottom-3 grid grid-cols-3 gap-1.5 bg-[#FAF7F2]/92 p-1.5 border border-hairline backdrop-blur-xs">
          {SEATING_ZONES.map((zone) => {
            const active = zone.id === selectedZone;
            return (
              <button
                key={zone.id}
                type="button"
                onClick={() => onSelectZone(zone.id)}
                className={`px-2 py-2 text-center transition-colors cursor-pointer ${
                  active
                    ? "bg-[#1C1917] text-[#FAF7F2]"
                    : "text-[#1C1917] hover:bg-[#F1EAE0]"
                }`}
              >
                <span className="block text-[11px] font-medium leading-tight truncate">
                  {zone.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Live synced zone dossier */}
      <div className="border-t border-hairline bg-[#FAF7F2] px-5 py-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h4 className="font-serif text-2xl text-[#1C1917]">{activeInfo.shortLabel}</h4>
          <span className="font-mono text-xs text-[#3F523B]">{activeInfo.capacity}</span>
        </div>
        <p className="mt-1.5 text-sm leading-relaxed text-[#57534E]">{activeInfo.ambiance}</p>
        <p className="mt-2 font-mono text-[11px] uppercase tracking-[0.12em] text-[#A34828]">
          Best for: {activeInfo.bestFor}
        </p>
      </div>
    </div>
  );
}
