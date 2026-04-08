/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { motion, AnimatePresence } from 'motion/react';
import { Loader2, MousePointer2, Move, Layers, Box } from 'lucide-react';

// --- Texture Generation Utilities ---

function generateCobblestoneTextures() {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Displacement/Height Map
  const dispCanvas = document.createElement('canvas');
  dispCanvas.width = size;
  dispCanvas.height = size;
  const dispCtx = dispCanvas.getContext('2d')!;

  // Diffuse/Color Map
  const diffuseCanvas = document.createElement('canvas');
  diffuseCanvas.width = size;
  diffuseCanvas.height = size;
  const diffuseCtx = diffuseCanvas.getContext('2d')!;

  // Fill backgrounds
  dispCtx.fillStyle = '#000';
  dispCtx.fillRect(0, 0, size, size);
  diffuseCtx.fillStyle = '#f0f0f0'; // Light grout
  diffuseCtx.fillRect(0, 0, size, size);

  const rows = 12;
  const cols = 8;
  const cellW = size / cols;
  const cellH = size / rows;

  const naturalColors = [
    { r: 210, g: 210, b: 210 }, // Light Gray
    { r: 190, g: 190, b: 190 }, // Medium Gray
    { r: 210, g: 200, b: 180 }, // Light Sandy Brown
    { r: 190, g: 180, b: 160 }, // Muted Earth Brown
    { r: 220, g: 215, b: 205 }, // Warm Gray/Beige
  ];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * cellW + (r % 2 === 0 ? 0 : cellW / 2);
      const y = r * cellH;
      
      // Randomize stone shape slightly
      const w = cellW * (0.8 + Math.random() * 0.15);
      const h = cellH * (0.8 + Math.random() * 0.15);
      const ox = (cellW - w) / 2 + (Math.random() - 0.5) * 5;
      const oy = (cellH - h) / 2 + (Math.random() - 0.5) * 5;

      const stoneX = x + ox;
      const stoneY = y + oy;

      // Draw stone on height map (gradient for rounded look)
      const grad = dispCtx.createRadialGradient(
        stoneX + w / 2, stoneY + h / 2, 0,
        stoneX + w / 2, stoneY + h / 2, Math.max(w, h) / 1.5
      );
      const brightness = 180 + Math.random() * 75;
      grad.addColorStop(0, `rgb(${brightness},${brightness},${brightness})`);
      grad.addColorStop(0.8, `rgb(${brightness * 0.6},${brightness * 0.6},${brightness * 0.6})`);
      grad.addColorStop(1, 'black');

      dispCtx.fillStyle = grad;
      drawRoundedRect(dispCtx, stoneX, stoneY, w, h, 15);
      dispCtx.fill();

      // Draw stone on diffuse map
      const baseColor = naturalColors[Math.floor(Math.random() * naturalColors.length)];
      const variation = (Math.random() - 0.5) * 15;
      
      diffuseCtx.fillStyle = `rgb(${baseColor.r + variation},${baseColor.g + variation},${baseColor.b + variation})`;
      drawRoundedRect(diffuseCtx, stoneX, stoneY, w, h, 15);
      diffuseCtx.fill();

      // Add some "noise" to diffuse (lighter noise)
      diffuseCtx.fillStyle = `rgba(0,0,0,${Math.random() * 0.05})`;
      diffuseCtx.beginPath();
      diffuseCtx.arc(stoneX + Math.random() * w, stoneY + Math.random() * h, Math.random() * 10, 0, Math.PI * 2);
      diffuseCtx.fill();
    }
  }

  // Wrap around for tiling (simple offset draw)
  // In a real app we'd do proper seamless tiling, but for this demo offset rows work okay

  const diffuseTex = new THREE.CanvasTexture(diffuseCanvas);
  diffuseTex.wrapS = diffuseTex.wrapT = THREE.RepeatWrapping;
  
  const dispTex = new THREE.CanvasTexture(dispCanvas);
  dispTex.wrapS = dispTex.wrapT = THREE.RepeatWrapping;

  return { diffuseTex, dispTex };
}

function generateParquetTextures() {
  const size = 1024;
  
  // Diffuse Map
  const diffuseCanvas = document.createElement('canvas');
  diffuseCanvas.width = size;
  diffuseCanvas.height = size;
  const diffuseCtx = diffuseCanvas.getContext('2d')!;

  // Normal Map
  const normalCanvas = document.createElement('canvas');
  normalCanvas.width = size;
  normalCanvas.height = size;
  const normalCtx = normalCanvas.getContext('2d')!;

  // Roughness Map
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const roughCtx = roughCanvas.getContext('2d')!;

  // Backgrounds
  diffuseCtx.fillStyle = '#3d2b1f'; // Darker gap
  diffuseCtx.fillRect(0, 0, size, size);
  
  normalCtx.fillStyle = '#8080ff'; // Flat normal
  normalCtx.fillRect(0, 0, size, size);

  roughCtx.fillStyle = '#666'; // Base roughness
  roughCtx.fillRect(0, 0, size, size);

  const plankW = 128; // Narrower planks like the image
  const plankH = 1024; // Long planks
  const gap = 1;

  // Straight plank pattern logic
  for (let x = 0; x < size; x += plankW) {
    // Offset planks vertically for a more natural look
    const offset = (Math.random() - 0.5) * 200;
    for (let y = -512; y < size + 512; y += plankH) {
      drawPlank(diffuseCtx, normalCtx, roughCtx, x, y + offset, plankW - gap, plankH - gap);
    }
  }

  function drawPlank(dCtx: CanvasRenderingContext2D, nCtx: CanvasRenderingContext2D, rCtx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
    dCtx.save();
    nCtx.save();
    rCtx.save();

    dCtx.translate(x, y);
    nCtx.translate(x, y);
    rCtx.translate(x, y);

    // Base wood color (Warm Golden Oak/Honey)
    // Based on image: rich yellows, oranges, and light browns
    const baseR = 225 + Math.random() * 20;
    const baseG = 175 + Math.random() * 25;
    const baseB = 90 + Math.random() * 30;
    dCtx.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
    dCtx.fillRect(0, 0, w, h);

    // Linear Wood Grain (more pronounced and vertical)
    for (let i = 0; i < 60; i++) {
      const gx = Math.random() * w;
      const gw = 0.5 + Math.random() * 1.5;
      const opacity = 0.05 + Math.random() * 0.12;
      // Darker grain lines
      dCtx.fillStyle = `rgba(80, 40, 10, ${opacity})`;
      dCtx.fillRect(gx, 0, gw, h);
      
      // Lighter highlights
      if (Math.random() > 0.7) {
        dCtx.fillStyle = `rgba(255, 230, 180, ${opacity * 0.5})`;
        dCtx.fillRect(gx + 1, 0, gw, h);
      }
    }

    // Subtle Knots (less dark, more integrated)
    if (Math.random() > 0.85) {
      const kx = Math.random() * w;
      const ky = Math.random() * h;
      const kr = 1 + Math.random() * 3;
      dCtx.fillStyle = 'rgba(60, 30, 10, 0.1)';
      dCtx.beginPath();
      dCtx.ellipse(kx, ky, kr * 2, kr * 4, 0, 0, Math.PI * 2);
      dCtx.fill();
    }

    // Normal map detail (side bevels for planks)
    nCtx.fillStyle = '#8080ff';
    nCtx.fillRect(0, 0, w, h);
    nCtx.fillStyle = '#9080ff'; // Light from left
    nCtx.fillRect(0, 0, 1, h);
    nCtx.fillStyle = '#7080ff'; // Shadow on right
    nCtx.fillRect(w - 1, 0, 1, h);

    // Roughness (slightly glossier than stone)
    rCtx.fillStyle = `rgb(${70 + Math.random() * 50}, ${70 + Math.random() * 50}, ${70 + Math.random() * 50})`;
    rCtx.fillRect(0, 0, w, h);

    dCtx.restore();
    nCtx.restore();
    rCtx.restore();
  }

  const diffuseTex = new THREE.CanvasTexture(diffuseCanvas);
  diffuseTex.wrapS = diffuseTex.wrapT = THREE.RepeatWrapping;
  
  const normalTex = new THREE.CanvasTexture(normalCanvas);
  normalTex.wrapS = normalTex.wrapT = THREE.RepeatWrapping;

  const roughTex = new THREE.CanvasTexture(roughCanvas);
  roughTex.wrapS = roughTex.wrapT = THREE.RepeatWrapping;

  return { diffuseTex, normalTex, roughTex };
}

function drawRoundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

// --- Main Component ---

type ViewMode = 'stone' | 'parquet';

export default function App() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<ViewMode>('stone');
  const sceneRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    controls: OrbitControls;
    roadGroup: THREE.Group;
    parquetGroup: THREE.Group;
  } | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    // --- Scene Setup ---
    const scene = new THREE.Scene();
    const bgColorStone = '#f2f0eb';
    const bgColorParquet = '#fdfbf7';
    scene.background = new THREE.Color(bgColorStone);
    scene.fog = new THREE.FogExp2(bgColorStone, 0.04);

    const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.set(0, 5, 10);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    containerRef.current.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.maxPolarAngle = Math.PI / 2.1;
    controls.minDistance = 2;
    controls.maxDistance = 50;

    // --- Lighting ---
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.7);
    scene.add(ambientLight);

    const sunLight = new THREE.DirectionalLight(0xffffff, 1.0);
    sunLight.position.set(10, 20, 10);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    scene.add(sunLight);

    const fillLight = new THREE.PointLight(0xfff5e6, 0.3);
    fillLight.position.set(-10, 5, -10);
    scene.add(fillLight);

    // --- Road Construction (Stone) ---
    const roadGroup = new THREE.Group();
    const { diffuseTex: sDiff, dispTex: sDisp } = generateCobblestoneTextures();
    sDiff.repeat.set(2, 10);
    sDisp.repeat.set(2, 10);
    sDiff.needsUpdate = true;
    sDisp.needsUpdate = true;

    const roadGeo = new THREE.PlaneGeometry(10, 50, 100, 500);
    const roadMat = new THREE.MeshStandardMaterial({
      map: sDiff,
      displacementMap: sDisp,
      displacementScale: 0.3,
      roughness: 0.6,
      metalness: 0.05,
    });
    const road = new THREE.Mesh(roadGeo, roadMat);
    road.rotation.x = -Math.PI / 2;
    road.receiveShadow = true;
    roadGroup.add(road);

    const sideGeo = new THREE.PlaneGeometry(20, 50);
    const sideMat = new THREE.MeshStandardMaterial({ color: '#f5f0e8', roughness: 0.9 });
    const leftSide = new THREE.Mesh(sideGeo, sideMat);
    leftSide.rotation.x = -Math.PI / 2;
    leftSide.position.set(-15, -0.1, 0);
    leftSide.receiveShadow = true;
    roadGroup.add(leftSide);
    const rightSide = new THREE.Mesh(sideGeo, sideMat);
    rightSide.rotation.x = -Math.PI / 2;
    rightSide.position.set(15, -0.1, 0);
    rightSide.receiveShadow = true;
    roadGroup.add(rightSide);

    scene.add(roadGroup);

    // --- Parquet Construction ---
    const parquetGroup = new THREE.Group();
    const { diffuseTex: pDiff, normalTex: pNorm, roughTex: pRough } = generateParquetTextures();
    pDiff.repeat.set(4, 4);
    pNorm.repeat.set(4, 4);
    pRough.repeat.set(4, 4);
    pDiff.needsUpdate = true;
    pNorm.needsUpdate = true;
    pRough.needsUpdate = true;

    const parquetGeo = new THREE.PlaneGeometry(60, 60);
    const parquetMat = new THREE.MeshStandardMaterial({
      map: pDiff,
      normalMap: pNorm,
      roughnessMap: pRough,
      roughness: 0.5,
      metalness: 0.1,
    });
    const floor = new THREE.Mesh(parquetGeo, parquetMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.01; // Avoid Z-fighting
    floor.receiveShadow = true;
    parquetGroup.add(floor);
    
    // Warm interior spotlight for parquet
    const warmSpot = new THREE.SpotLight(0xffd4a3, 3.5);
    warmSpot.position.set(0, 20, 5);
    warmSpot.angle = Math.PI / 3;
    warmSpot.penumbra = 0.4;
    warmSpot.decay = 1.5;
    warmSpot.distance = 100;
    warmSpot.castShadow = true;
    parquetGroup.add(warmSpot);

    // Add a point light for general visibility in parquet mode
    const pLight = new THREE.PointLight(0xffffff, 0.8);
    pLight.position.set(0, 10, 0);
    parquetGroup.add(pLight);
    
    // Initial scene state
    scene.add(roadGroup);
    
    sceneRef.current = { scene, camera, renderer, controls, roadGroup, parquetGroup };

    // --- Animation Loop ---
    const animate = () => {
      requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const handleResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener('resize', handleResize);

    setLoading(false);

    return () => {
      window.removeEventListener('resize', handleResize);
      renderer.dispose();
      roadGeo.dispose();
      roadMat.dispose();
      sideGeo.dispose();
      sideMat.dispose();
      parquetGeo.dispose();
      parquetMat.dispose();
      sDiff.dispose();
      sDisp.dispose();
      pDiff.dispose();
      pNorm.dispose();
      pRough.dispose();
    };
  }, []);

  useEffect(() => {
    if (!sceneRef.current) return;
    const { scene, roadGroup, parquetGroup } = sceneRef.current;
    
    if (viewMode === 'stone') {
      if (!scene.children.includes(roadGroup)) scene.add(roadGroup);
      scene.remove(parquetGroup);
      scene.background = new THREE.Color('#f2f0eb');
      scene.fog = new THREE.FogExp2('#f2f0eb', 0.04);
    } else {
      scene.remove(roadGroup);
      if (!scene.children.includes(parquetGroup)) scene.add(parquetGroup);
      // Use a slightly lighter dark color to ensure the floor is visible against it
      const darkBg = '#2a2015'; 
      scene.background = new THREE.Color(darkBg);
      scene.fog = new THREE.FogExp2(darkBg, 0.01);
    }
  }, [viewMode]);

  return (
    <div className={`relative w-full h-screen overflow-hidden font-sans transition-colors duration-700 ${viewMode === 'stone' ? 'bg-[#f2f0eb]' : 'bg-[#2a2015]'}`}>
      {/* Three.js Container */}
      <div ref={containerRef} className="w-full h-full" id="three-canvas" />

      {/* UI Overlay */}
      <div className="absolute inset-0 pointer-events-none flex flex-col justify-between p-8">
        {/* Header */}
        <motion.div 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center justify-between"
        >
          <div>
            <h1 className="text-4xl font-bold tracking-tighter text-[#1a1a1a] uppercase italic">
              {viewMode === 'stone' ? 'Stone' : 'Parquet'} <span className={viewMode === 'stone' ? 'text-stone-500' : 'text-amber-600'}>Path</span>
            </h1>
            <p className="text-xs font-mono text-[#1a1a1a]/40 uppercase tracking-widest mt-1">
              {viewMode === 'stone' ? 'Natural PBR Rendering' : 'Golden Oak Planks'} • Three.js
            </p>
          </div>
          
          <div className="flex gap-4 pointer-events-auto">
            <div className="flex bg-white/80 backdrop-blur-md rounded-full p-1 border border-black/10 shadow-lg">
              <button 
                onClick={() => setViewMode('stone')}
                className={`flex items-center gap-2 px-4 py-2 rounded-full transition-all ${viewMode === 'stone' ? 'bg-stone-500 text-white shadow-md' : 'text-stone-600 hover:bg-stone-100'}`}
              >
                <Box className="w-4 h-4" />
                <span className="text-xs font-bold uppercase tracking-tight">Stone</span>
              </button>
              <button 
                onClick={() => setViewMode('parquet')}
                className={`flex items-center gap-2 px-4 py-2 rounded-full transition-all ${viewMode === 'parquet' ? 'bg-amber-600 text-white shadow-md' : 'text-amber-700 hover:bg-amber-50'}`}
              >
                <Layers className="w-4 h-4" />
                <span className="text-xs font-bold uppercase tracking-tight">Parquet</span>
              </button>
            </div>
          </div>
        </motion.div>

        {/* Footer Info */}
        <div className="flex justify-between items-end">
          <AnimatePresence mode="wait">
            <motion.div 
              key={viewMode}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              transition={{ duration: 0.4 }}
              className="max-w-xs"
            >
              <p className="text-sm text-[#1a1a1a]/60 leading-relaxed">
                {viewMode === 'stone' 
                  ? 'A natural stone road surface. The stones use a muted palette of light grays and browns with realistic displacement.'
                  : 'A warm golden oak plank floor. Linear grain and subtle knots create a rich, polished interior surface with warm spotlighting.'}
              </p>
            </motion.div>
          </AnimatePresence>
          
          <div className="flex flex-col items-end gap-4">
            <div className="hidden md:flex gap-2 pointer-events-auto">
              <div className="flex items-center gap-2 px-3 py-1 rounded-full border border-black/10 bg-white/40 backdrop-blur-sm">
                <Move className="w-3 h-3 text-black/60" />
                <span className="text-[10px] text-black/60 uppercase font-medium">Orbit</span>
              </div>
              <div className="flex items-center gap-2 px-3 py-1 rounded-full border border-black/10 bg-white/40 backdrop-blur-sm">
                <MousePointer2 className="w-3 h-3 text-black/60" />
                <span className="text-[10px] text-black/60 uppercase font-medium">Zoom</span>
              </div>
            </div>
            <div className="text-right">
              <p className="text-[10px] font-mono text-black/20 uppercase tracking-tighter">
                Vertex Count: {viewMode === 'stone' ? '200,000+' : '4'}
              </p>
              <p className="text-[10px] font-mono text-black/20 uppercase tracking-tighter">
                Draw Calls: 3
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Loading State */}
      {loading && (
        <div className="absolute inset-0 bg-[#f2f0eb] flex items-center justify-center z-50">
          <div className="flex flex-col items-center gap-4">
            <Loader2 className="w-8 h-8 text-stone-500 animate-spin" />
            <p className="text-xs font-mono text-black/40 uppercase tracking-widest">
              Generating Textures...
            </p>
          </div>
        </div>
      )}

      {/* Vignette Overlay */}
      <div className="absolute inset-0 pointer-events-none shadow-[inset_0_0_150px_rgba(0,0,0,0.05)]" />
    </div>
  );
}
