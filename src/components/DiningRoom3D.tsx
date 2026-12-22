"use client";

import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RotateCcw, Move3d } from "lucide-react";
import { SEATING_ZONES } from "@/data/menu";
import type { SeatingZone } from "@/lib/supabase";

interface DiningRoom3DProps {
  selectedZone: SeatingZone;
  onSelectZone: (zone: SeatingZone) => void;
}

const SHORT_LABELS: Record<SeatingZone, string> = {
  "Garden Terrace": "Terrace",
  "Main Dining Room": "Main Room",
  "Private Chef's Table": "Chef's Table",
};

function makePlankTexture(baseHex: string, grainHex: string, lineHex: string): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = grainHex;
      ctx.globalAlpha = 0.08 + (i % 5) * 0.02;
      const y = (i * 19) % 256;
      ctx.fillRect(0, y, 256, 2 + (i % 3));
    }
    ctx.globalAlpha = 0.32;
    ctx.strokeStyle = lineHex;
    ctx.lineWidth = 1.5;
    for (let y = 0; y < 256; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeStoneTileTexture(baseHex: string, fleckHex: string, groutHex: string): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 240; i++) {
      ctx.fillStyle = fleckHex;
      ctx.globalAlpha = 0.07 + (i % 4) * 0.025;
      const x = (i * 53) % 256;
      const y = (i * 97) % 256;
      ctx.fillRect(x, y, 3 + (i % 6), 2);
    }
    ctx.globalAlpha = 0.28;
    ctx.strokeStyle = groutHex;
    ctx.lineWidth = 1.2;
    for (let p = 0; p < 256; p += 64) {
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, 256);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(256, p);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.5, 2.5);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export default function DiningRoom3D({ selectedZone, onSelectZone }: DiningRoom3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const selectedZoneRef = useRef<SeatingZone>(selectedZone);
  const onSelectRef = useRef(onSelectZone);
  const overviewRef = useRef(false);
  const [hoveredZone, setHoveredZone] = useState<SeatingZone | null>(null);
  const [isOverview, setIsOverview] = useState(false);

  selectedZoneRef.current = selectedZone;
  onSelectRef.current = onSelectZone;

  const toggleOverview = () => {
    overviewRef.current = !overviewRef.current;
    setIsOverview(overviewRef.current);
  };

  useEffect(() => {
    overviewRef.current = false;
    setIsOverview(false);
  }, [selectedZone]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 560;
    const height = container.clientHeight || 390;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#181E19");
    scene.fog = new THREE.Fog("#181E19", 18, 34);

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 100);
    camera.position.set(0.2, 8.8, 10.6);
    camera.lookAt(0, 0.4, 0.2);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const hemi = new THREE.HemisphereLight("#FFF5E4", "#3B3126", 1.05);
    scene.add(hemi);

    const sunLight = new THREE.DirectionalLight("#FFE8C8", 1.85);
    sunLight.position.set(-7.5, 12.5, 6.5);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 1024;
    sunLight.shadow.mapSize.height = 1024;
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 30;
    sunLight.shadow.camera.left = -9;
    sunLight.shadow.camera.right = 9;
    sunLight.shadow.camera.top = 7;
    sunLight.shadow.camera.bottom = -7;
    sunLight.shadow.bias = -0.0008;
    scene.add(sunLight);

    const fillLight = new THREE.DirectionalLight("#D4A373", 0.58);
    fillLight.position.set(8, 5, -5);
    scene.add(fillLight);

    const cedarDeckTex = makePlankTexture("#C8A882", "#8B633F", "#7A5536");
    const travertineTex = makeStoneTileTexture("#EDE4D6", "#D2C3AE", "#C5B49E");
    const walnutFloorTex = makePlankTexture("#5E4432", "#3B281C", "#2E1E14");

    const plinthMat = new THREE.MeshStandardMaterial({ color: "#2A241E", roughness: 0.88, metalness: 0.08 });
    const plinthTrimMat = new THREE.MeshStandardMaterial({ color: "#C9A16B", roughness: 0.42, metalness: 0.55 });
    const plasterMat = new THREE.MeshStandardMaterial({ color: "#F6F0E6", roughness: 0.9 });
    const cedarMat = new THREE.MeshStandardMaterial({ color: "#7B4E2D", roughness: 0.72 });
    const oakMat = new THREE.MeshStandardMaterial({ color: "#8E5D38", roughness: 0.62 });
    const walnutMat = new THREE.MeshStandardMaterial({ color: "#3D2618", roughness: 0.48, metalness: 0.06 });
    const chairMat = new THREE.MeshStandardMaterial({ color: "#5C3C24", roughness: 0.68 });
    const linenMat = new THREE.MeshStandardMaterial({ color: "#F8F3EA", roughness: 0.92 });
    const ceramicMat = new THREE.MeshStandardMaterial({ color: "#EFE8DC", roughness: 0.42 });
    const brassMat = new THREE.MeshStandardMaterial({ color: "#C59852", roughness: 0.3, metalness: 0.75 });
    const terracottaMat = new THREE.MeshStandardMaterial({ color: "#A95232", roughness: 0.82 });
    const rattanMat = new THREE.MeshStandardMaterial({ color: "#C9A16B", roughness: 0.85 });
    const darkIronMat = new THREE.MeshStandardMaterial({ color: "#26221F", roughness: 0.55, metalness: 0.45 });
    const foliageDark = new THREE.MeshStandardMaterial({ color: "#2F452B", roughness: 0.84 });
    const foliageMid = new THREE.MeshStandardMaterial({ color: "#435C3C", roughness: 0.82 });
    const foliageLight = new THREE.MeshStandardMaterial({ color: "#5C7650", roughness: 0.8 });

    const root = new THREE.Group();
    scene.add(root);

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(11.8, 0.36, 5.7), plinthMat);
    plinth.position.y = -0.18;
    plinth.receiveShadow = true;
    root.add(plinth);

    const plinthBase = new THREE.Mesh(new THREE.BoxGeometry(12.05, 0.14, 5.95), plinthTrimMat);
    plinthBase.position.y = -0.43;
    plinthBase.receiveShadow = true;
    root.add(plinthBase);

    const interactiveMeshes: THREE.Object3D[] = [];
    const zoneBorders: Record<SeatingZone, THREE.Mesh> = {} as Record<SeatingZone, THREE.Mesh>;
    const zoneHighlights: Record<SeatingZone, THREE.MeshStandardMaterial> = {} as Record<SeatingZone, THREE.MeshStandardMaterial>;

    function tagZone(obj: THREE.Object3D, zone: SeatingZone) {
      obj.userData.zone = zone;
      obj.traverse((child) => {
        child.userData.zone = zone;
        if ((child as THREE.Mesh).isMesh) {
          interactiveMeshes.push(child);
        }
      });
    }

    function buildChair(x: number, z: number, rotY: number): THREE.Group {
      const g = new THREE.Group();
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.28), chairMat);
      seat.position.y = 0.26;
      seat.castShadow = true;
      g.add(seat);
      const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.025, 0.24), linenMat);
      cushion.position.y = 0.29;
      g.add(cushion);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 0.035), chairMat);
      back.position.set(0, 0.41, -0.125);
      back.castShadow = true;
      g.add(back);
      for (const lx of [-0.11, 0.11]) {
        for (const lz of [-0.11, 0.11]) {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.013, 0.26, 6), chairMat);
          leg.position.set(lx, 0.13, lz);
          g.add(leg);
        }
      }
      g.position.set(x, 0.06, z);
      g.rotation.y = rotY;
      return g;
    }

    function buildRoundTable(x: number, z: number, radius: number, chairCount: number, mat: THREE.Material, lantern = false): THREE.Group {
      const g = new THREE.Group();
      const top = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 0.97, 0.06, 24), mat);
      top.position.y = 0.44;
      top.castShadow = true;
      top.receiveShadow = true;
      g.add(top);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.42, 12), darkIronMat);
      stem.position.y = 0.21;
      stem.castShadow = true;
      g.add(stem);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.03, 16), darkIronMat);
      foot.position.y = 0.015;
      g.add(foot);

      for (let i = 0; i < chairCount; i++) {
        const a = (i / chairCount) * Math.PI * 2 + 0.35;
        const px = Math.cos(a) * (radius * 0.56);
        const pz = Math.sin(a) * (radius * 0.56);
        const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.018, 14), ceramicMat);
        plate.position.set(px, 0.48, pz);
        g.add(plate);
        const cx = Math.cos(a) * (radius + 0.24);
        const cz = Math.sin(a) * (radius + 0.24);
        g.add(buildChair(cx, cz, -a + Math.PI / 2));
      }

      if (lantern) {
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.04, 12), brassMat);
        base.position.y = 0.49;
        g.add(base);
        const glow = new THREE.Mesh(
          new THREE.CylinderGeometry(0.042, 0.042, 0.11, 12),
          new THREE.MeshStandardMaterial({ color: "#FFE7B8", emissive: "#E88B38", emissiveIntensity: 1.4, roughness: 0.2 })
        );
        glow.position.y = 0.56;
        g.add(glow);
      }

      g.position.set(x, 0.06, z);
      return g;
    }

    function buildBotanicalPlanter(x: number, z: number, scale = 1): THREE.Group {
      const g = new THREE.Group();
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.24 * scale, 0.17 * scale, 0.34 * scale, 16), terracottaMat);
      pot.position.y = 0.17 * scale;
      pot.castShadow = true;
      g.add(pot);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.24 * scale, 0.025 * scale, 8, 16), terracottaMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.34 * scale;
      g.add(rim);

      const clusters = [
        { ox: 0, oy: 0.56, oz: 0, r: 0.24, mat: foliageDark },
        { ox: 0.14, oy: 0.48, oz: 0.08, r: 0.17, mat: foliageMid },
        { ox: -0.13, oy: 0.5, oz: -0.09, r: 0.18, mat: foliageMid },
        { ox: 0.04, oy: 0.72, oz: -0.05, r: 0.16, mat: foliageLight },
        { ox: -0.08, oy: 0.65, oz: 0.12, r: 0.15, mat: foliageLight },
      ];
      for (const c of clusters) {
        const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(c.r * scale, 1), c.mat);
        leaf.position.set(c.ox * scale, c.oy * scale, c.oz * scale);
        leaf.castShadow = true;
        g.add(leaf);
      }
      g.position.set(x, 0.06, z);
      return g;
    }

    function addZoneFloor(zone: SeatingZone, cx: number, w: number, d: number, floorMat: THREE.Material) {
      const group = new THREE.Group();
      const slab = new THREE.Mesh(new THREE.BoxGeometry(w, 0.07, d), floorMat);
      slab.position.set(cx, 0.035, 0);
      slab.receiveShadow = true;
      group.add(slab);

      const borderMat = new THREE.MeshStandardMaterial({
        color: "#A34828",
        emissive: "#A34828",
        emissiveIntensity: 0.25,
        roughness: 0.45,
        metalness: 0.35,
      });
      const border = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.045, d + 0.08), borderMat);
      border.position.set(cx, 0.015, 0);
      group.add(border);
      zoneBorders[zone] = border;
      zoneHighlights[zone] = borderMat;
      tagZone(group, zone);
      root.add(group);
      return group;
    }

    // ZONE 1: GARDEN TERRACE
    const gardenFloorMat = new THREE.MeshStandardMaterial({ map: cedarDeckTex, roughness: 0.82 });
    const gardenGroup = addZoneFloor("Garden Terrace", -3.75, 3.55, 4.75, gardenFloorMat);

    const postPositions = [
      [-5.35, -2.15],
      [-2.15, -2.15],
      [-5.35, 2.15],
      [-2.15, 2.15],
    ];
    for (const [px, pz] of postPositions) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.13, 2.25, 0.13), cedarMat);
      post.position.set(px, 1.16, pz);
      post.castShadow = true;
      gardenGroup.add(post);
    }
    for (const bx of [-5.35, -2.15]) {
      const sideBeam = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 4.5), cedarMat);
      sideBeam.position.set(bx, 2.28, 0);
      sideBeam.castShadow = true;
      gardenGroup.add(sideBeam);
    }
    for (let z = -2.0; z <= 2.01; z += 0.5) {
      const louver = new THREE.Mesh(new THREE.BoxGeometry(3.45, 0.07, 0.09), cedarMat);
      louver.position.set(-3.75, 2.34, z);
      louver.castShadow = true;
      gardenGroup.add(louver);
    }

    gardenGroup.add(buildRoundTable(-3.45, -1.05, 0.52, 4, oakMat, true));
    gardenGroup.add(buildRoundTable(-3.95, 0.95, 0.54, 4, oakMat, true));
    gardenGroup.add(buildBotanicalPlanter(-5.05, -1.75, 1.05));
    gardenGroup.add(buildBotanicalPlanter(-5.05, 0.1, 0.92));
    gardenGroup.add(buildBotanicalPlanter(-5.05, 1.75, 1.12));
    gardenGroup.add(buildBotanicalPlanter(-2.45, 1.8, 0.85));
    tagZone(gardenGroup, "Garden Terrace");

    // ZONE 2: MAIN DINING ROOM
    const mainFloorMat = new THREE.MeshStandardMaterial({ map: travertineTex, roughness: 0.72 });
    const mainGroup = addZoneFloor("Main Dining Room", 0, 3.65, 4.75, mainFloorMat);

    const backWallMain = new THREE.Mesh(new THREE.BoxGeometry(3.65, 2.35, 0.16), plasterMat);
    backWallMain.position.set(0, 1.2, -2.32);
    backWallMain.castShadow = true;
    backWallMain.receiveShadow = true;
    mainGroup.add(backWallMain);

    const dividerWall = new THREE.Mesh(new THREE.BoxGeometry(0.15, 2.1, 3.6), plasterMat);
    dividerWall.position.set(1.86, 1.08, -0.45);
    dividerWall.castShadow = true;
    dividerWall.receiveShadow = true;
    mainGroup.add(dividerWall);

    const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.55, 2.28, 0.52), plasterMat);
    chimney.position.set(0, 1.18, -2.02);
    chimney.castShadow = true;
    mainGroup.add(chimney);

    const hearthBox = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.78, 0.48), darkIronMat);
    hearthBox.position.set(0, 0.58, -1.94);
    mainGroup.add(hearthBox);

    const hearthLedge = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.12, 0.66), plinthTrimMat);
    hearthLedge.position.set(0, 0.14, -1.96);
    mainGroup.add(hearthLedge);

    const emberMat = new THREE.MeshStandardMaterial({
      color: "#FF8C42",
      emissive: "#E8531A",
      emissiveIntensity: 2.2,
      roughness: 0.4,
    });
    const emberBed = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.12, 0.28), emberMat);
    emberBed.position.set(0, 0.3, -1.84);
    mainGroup.add(emberBed);

    const log1 = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.68, 8), walnutMat);
    log1.rotation.z = Math.PI / 2 - 0.18;
    log1.position.set(-0.08, 0.39, -1.82);
    mainGroup.add(log1);

    const log2 = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, 0.62, 8), walnutMat);
    log2.rotation.z = Math.PI / 2 + 0.22;
    log2.position.set(0.1, 0.4, -1.8);
    mainGroup.add(log2);

    const hearthLight = new THREE.PointLight("#FF863A", 3.2, 5.8, 1.7);
    hearthLight.position.set(0, 0.62, -1.45);
    mainGroup.add(hearthLight);

    const moteCount = 18;
    const motePositions = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      motePositions[i * 3] = (Math.random() - 0.5) * 0.72;
      motePositions[i * 3 + 1] = 0.35 + Math.random() * 0.7;
      motePositions[i * 3 + 2] = -1.78 + (Math.random() - 0.5) * 0.16;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute("position", new THREE.BufferAttribute(motePositions, 3));
    const moteMat = new THREE.PointsMaterial({ color: "#FFB35C", size: 0.06, transparent: true, opacity: 0.85 });
    const emberMotes = new THREE.Points(moteGeo, moteMat);
    mainGroup.add(emberMotes);

    const pendantCoords: [number, number][] = [
      [-0.82, -0.35],
      [0.82, -0.35],
      [0, 1.15],
    ];
    for (const [px, pz] of pendantCoords) {
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.75, 6), darkIronMat);
      cord.position.set(px, 2.05, pz);
      mainGroup.add(cord);
      const shade = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.22, 14, 1, true), rattanMat);
      shade.position.set(px, 1.62, pz);
      shade.castShadow = true;
      mainGroup.add(shade);
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.045, 10, 10),
        new THREE.MeshStandardMaterial({ color: "#FFF2D6", emissive: "#F2A84B", emissiveIntensity: 1.5 })
      );
      bulb.position.set(px, 1.55, pz);
      mainGroup.add(bulb);
    }

    mainGroup.add(buildRoundTable(-0.82, -0.35, 0.46, 4, oakMat, false));
    mainGroup.add(buildRoundTable(0.82, -0.35, 0.46, 4, oakMat, false));
    mainGroup.add(buildRoundTable(0, 1.15, 0.52, 4, oakMat, true));
    tagZone(mainGroup, "Main Dining Room");

    // ZONE 3: PRIVATE CHEF'S TABLE
    const privateFloorMat = new THREE.MeshStandardMaterial({ map: walnutFloorTex, roughness: 0.55 });
    const privateGroup = addZoneFloor("Private Chef's Table", 3.75, 3.55, 4.75, privateFloorMat);

    const backWallPriv = new THREE.Mesh(new THREE.BoxGeometry(3.55, 2.35, 0.16), plasterMat);
    backWallPriv.position.set(3.75, 1.2, -2.32);
    backWallPriv.castShadow = true;
    backWallPriv.receiveShadow = true;
    privateGroup.add(backWallPriv);

    const wineCabinet = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.75, 0.22), walnutMat);
    wineCabinet.position.set(3.75, 1.1, -2.16);
    privateGroup.add(wineCabinet);

    for (let row = 0; row < 3; row++) {
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.04, 0.24), brassMat);
      shelf.position.set(3.75, 0.58 + row * 0.48, -2.12);
      privateGroup.add(shelf);
      for (let b = 0; b < 7; b++) {
        const bottle = new THREE.Mesh(
          new THREE.CylinderGeometry(0.032, 0.035, 0.24, 8),
          new THREE.MeshStandardMaterial({
            color: b % 2 === 0 ? "#4D1D14" : "#2D3B23",
            roughness: 0.25,
            metalness: 0.15,
          })
        );
        bottle.position.set(2.85 + b * 0.3, 0.72 + row * 0.48, -2.11);
        privateGroup.add(bottle);
      }
    }

    const longTop = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.08, 3.05), walnutMat);
    longTop.position.set(3.75, 0.52, 0.18);
    longTop.castShadow = true;
    longTop.receiveShadow = true;
    privateGroup.add(longTop);

    for (const lz of [-0.95, 1.3]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.46, 0.12), darkIronMat);
      leg.position.set(3.75, 0.26, lz);
      leg.castShadow = true;
      privateGroup.add(leg);
    }

    for (let i = 0; i < 4; i++) {
      const z = -0.92 + i * 0.74;
      privateGroup.add(buildChair(2.96, z, Math.PI / 2));
      privateGroup.add(buildChair(4.54, z, -Math.PI / 2));
      for (const px of [3.38, 4.12]) {
        const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.018, 14), ceramicMat);
        plate.position.set(px, 0.57, z);
        privateGroup.add(plate);
      }
    }

    const candleFlames: THREE.Mesh[] = [];
    for (const cz of [-0.85, -0.35, 0.18, 0.7, 1.2]) {
      const holder = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.03, 10), brassMat);
      holder.position.set(3.75, 0.575, cz);
      privateGroup.add(holder);
      const wax = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.22, 10), linenMat);
      wax.position.set(3.75, 0.69, cz);
      privateGroup.add(wax);
      const flame = new THREE.Mesh(
        new THREE.SphereGeometry(0.034, 8, 8),
        new THREE.MeshStandardMaterial({ color: "#FFF4CC", emissive: "#FFA238", emissiveIntensity: 2.2 })
      );
      flame.scale.set(0.75, 1.45, 0.75);
      flame.position.set(3.75, 0.83, cz);
      privateGroup.add(flame);
      candleFlames.push(flame);
    }

    const candleLight = new THREE.PointLight("#FFB35C", 2.1, 4.8, 1.6);
    candleLight.position.set(3.75, 1.25, 0.18);
    privateGroup.add(candleLight);
    privateGroup.add(buildBotanicalPlanter(5.05, 1.8, 0.9));
    tagZone(privateGroup, "Private Chef's Table");

    const CAMERA_PRESETS: Record<SeatingZone | "overview", { pos: THREE.Vector3; look: THREE.Vector3 }> = {
      overview: { pos: new THREE.Vector3(0.2, 8.9, 10.6), look: new THREE.Vector3(0, 0.35, 0.1) },
      "Garden Terrace": { pos: new THREE.Vector3(-4.1, 5.9, 7.6), look: new THREE.Vector3(-3.65, 0.45, 0.1) },
      "Main Dining Room": { pos: new THREE.Vector3(0.15, 5.8, 7.7), look: new THREE.Vector3(0, 0.55, -0.35) },
      "Private Chef's Table": { pos: new THREE.Vector3(4.1, 5.9, 7.6), look: new THREE.Vector3(3.7, 0.55, 0.05) },
    };

    const currentLook = new THREE.Vector3(0, 0.4, 0.1);

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let isDragging = false;
    let dragMoved = false;
    let lastX = 0;
    let orbitOffsetX = 0;
    let hovered: SeatingZone | null = null;

    const getHitZone = (clientX: number, clientY: number): SeatingZone | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(interactiveMeshes, false);
      return (hits[0]?.object?.userData?.zone as SeatingZone | undefined) ?? null;
    };

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      dragMoved = false;
      lastX = e.clientX;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (isDragging) {
        const dx = e.clientX - lastX;
        if (Math.abs(dx) > 2) dragMoved = true;
        orbitOffsetX = THREE.MathUtils.clamp(orbitOffsetX + dx * 0.014, -2.4, 2.4);
        lastX = e.clientX;
        renderer.domElement.style.cursor = "grabbing";
        return;
      }
      const zone = getHitZone(e.clientX, e.clientY);
      if (zone !== hovered) {
        hovered = zone;
        setHoveredZone(zone);
      }
      renderer.domElement.style.cursor = zone ? "pointer" : "grab";
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!dragMoved) {
        const zone = getHitZone(e.clientX, e.clientY);
        if (zone) {
          overviewRef.current = false;
          setIsOverview(false);
          onSelectRef.current(zone);
        }
      }
      isDragging = false;
      renderer.domElement.style.cursor = hovered ? "pointer" : "grab";
    };

    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 560;
      const h = container.clientHeight || 390;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", onResize);

    const clock = new THREE.Clock();
    let rafId = 0;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      hearthLight.intensity = 2.9 + Math.sin(t * 7.5) * 0.35 + Math.cos(t * 13.0) * 0.2;
      emberMat.emissiveIntensity = 1.9 + Math.sin(t * 6.2) * 0.4;

      const posAttr = moteGeo.getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i < moteCount; i++) {
        let y = posAttr.getY(i) + 0.0045 + (i % 3) * 0.0015;
        if (y > 1.12) y = 0.34;
        posAttr.setY(i, y);
      }
      posAttr.needsUpdate = true;

      candleLight.intensity = 1.95 + Math.sin(t * 5.2) * 0.18;
      candleFlames.forEach((f, idx) => {
        const s = 1 + Math.sin(t * 8 + idx * 1.4) * 0.08;
        f.scale.set(0.75 * s, 1.45 * s, 0.75 * s);
      });

      const active = selectedZoneRef.current;
      (["Garden Terrace", "Main Dining Room", "Private Chef's Table"] as SeatingZone[]).forEach((z) => {
        const border = zoneBorders[z];
        const mat = zoneHighlights[z];
        const isSel = z === active;
        const isHov = z === hovered;
        border.visible = isSel || isHov;
        mat.color.set(isSel ? "#A34828" : "#C59852");
        mat.emissive.set(isSel ? "#A34828" : "#C59852");
        mat.emissiveIntensity = isSel ? 0.42 + Math.sin(t * 2.5) * 0.1 : 0.22;
      });

      const preset = overviewRef.current ? CAMERA_PRESETS.overview : CAMERA_PRESETS[active];
      const sway = Math.sin(t * 0.42) * 0.22;
      const targetPos = new THREE.Vector3(preset.pos.x + orbitOffsetX + sway, preset.pos.y, preset.pos.z);
      camera.position.lerp(targetPos, 0.065);
      currentLook.lerp(preset.look, 0.075);
      camera.lookAt(currentLook);

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("resize", onResize);
      cedarDeckTex.dispose();
      travertineTex.dispose();
      walnutFloorTex.dispose();
      renderer.dispose();
    };
  }, []);

  const activeZoneMeta = SEATING_ZONES.find((z) => z.id === selectedZone) ?? SEATING_ZONES[0];

  return (
    <div className="border border-[#F6F0E6]/15 bg-[#121613] shadow-[0_28px_70px_-24px_rgba(0,0,0,0.75)]">
      {/* Top Exhibition Header & Zone Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F6F0E6]/12 px-4 py-3">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#D4724E]">
            Interactive 3D Architectural Maquette
          </p>
          <p className="font-serif text-lg text-[#F6F0E6] leading-tight">
            Select a dining room to inspect its lighting &amp; seating
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <span className="hidden sm:inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#F6F0E6]/55">
            <Move3d className="h-3.5 w-3.5 text-[#C9A16B]" />
            Drag to orbit
          </span>
          <button
            type="button"
            onClick={toggleOverview}
            className="inline-flex items-center gap-1.5 border border-[#F6F0E6]/20 bg-[#1B221D] px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#F6F0E6] hover:border-[#D4724E] hover:text-[#E8C59B] transition-colors cursor-pointer"
          >
            <RotateCcw className="h-3 w-3 text-[#D4724E]" />
            {isOverview ? "Focus Room" : "Full Overview"}
          </button>
        </div>
      </div>

      {/* Live Zone Switcher Bar above stage */}
      <div className="grid grid-cols-3 border-b border-[#F6F0E6]/12 bg-[#161B17]">
        {SEATING_ZONES.map((z, idx) => {
          const isSelected = z.id === selectedZone;
          return (
            <button
              key={z.id}
              type="button"
              onClick={() => onSelectZone(z.id)}
              className={[
                "relative flex items-center justify-center gap-2 px-3 py-3 text-center text-xs font-medium tracking-[0.06em] transition-all cursor-pointer",
                idx > 0 ? "border-l border-[#F6F0E6]/10" : "",
                isSelected
                  ? "bg-[#D4724E] text-[#14110F] font-semibold"
                  : "text-[#F6F0E6]/70 hover:bg-[#1E251F] hover:text-[#F6F0E6]",
              ].join(" ")}
            >
              <span className="font-mono text-[10px] opacity-75">0{idx + 1}</span>
              <span className="sm:hidden">{SHORT_LABELS[z.id]}</span>
              <span className="hidden sm:inline">{z.id}</span>
            </button>
          );
        })}
      </div>

      {/* Dramatic Architectural 3D Canvas */}
      <div className="relative h-[360px] w-full bg-[#181E19] sm:h-[440px]">
        <div
          ref={mountRef}
          className="h-full w-full"
          aria-label="Interactive 3D dining room architectural maquette"
        />

        {hoveredZone && hoveredZone !== selectedZone && (
          <div className="pointer-events-none absolute top-3.5 left-3.5 border border-[#F6F0E6]/20 bg-[#14110F]/90 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[#F6F0E6] backdrop-blur-xs">
            Click to focus · {hoveredZone}
          </div>
        )}

        <div className="pointer-events-none absolute right-3.5 bottom-3.5 border border-[#F6F0E6]/15 bg-[#14110F]/80 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.16em] text-[#C9A16B] backdrop-blur-xs">
          Active · {activeZoneMeta.id}
        </div>
      </div>

      {/* Room Specification Strip */}
      <div className="border-t border-[#F6F0E6]/12 bg-[#141815] px-5 py-4 sm:px-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h4 className="font-serif text-2xl text-[#F6F0E6]">{activeZoneMeta.id}</h4>
          <span className="font-mono text-xs text-[#C9A16B]">{activeZoneMeta.capacity}</span>
        </div>
        <p className="mt-1.5 text-sm leading-relaxed text-[#F6F0E6]/72">
          {activeZoneMeta.ambiance}
        </p>
        <p className="mt-2.5 font-mono text-[10px] uppercase tracking-[0.18em] text-[#D4724E]">
          Best for · {activeZoneMeta.bestFor}
        </p>
      </div>
    </div>
  );
}
