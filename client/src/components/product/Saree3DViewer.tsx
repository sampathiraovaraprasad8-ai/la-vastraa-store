import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RotateCcw, Sun, Sparkles } from 'lucide-react';
import { SareeZone, trackEvent } from '../../lib/analytics';

export type FabricShaderPreset = 'silk' | 'organza' | 'cotton';
export type LightingPreset = 'daylight' | 'wedding';

interface Saree3DViewerProps {
  productId: string;
  productTitle: string;
  colorHex: string;
  textureUrl: string;
  shaderPreset?: string;
}

interface ZoneMaterials {
  body: THREE.MeshPhysicalMaterial;
  border: THREE.MeshPhysicalMaterial;
  pallu: THREE.MeshPhysicalMaterial;
  blouse: THREE.MeshPhysicalMaterial;
}

interface SareeTemplateInstance {
  group: THREE.Group;
  materials: ZoneMaterials;
  zoneMeshes: Map<THREE.Object3D, SareeZone>;
}

const ZONE_LABELS: Record<SareeZone, { title: string; detail: string }> = {
  body: {
    title: 'Body Drape & Pleats',
    detail: 'Continuous handwoven silk pleats with fabric sheen mapping.',
  },
  border: {
    title: 'Zari Border',
    detail: 'Metallic antique-gold selvedge running along hem and pallu.',
  },
  pallu: {
    title: 'Sculpted Pallu',
    detail: 'Gracefully draped shoulder fall catching ambient light.',
  },
  blouse: {
    title: 'Tailored Blouse Zone',
    detail: 'Custom-tintable blouse material for instant contrast styling.',
  },
};

const BLOUSE_SWATCHES = [
  { name: 'Matching Saree', hex: '' },
  { name: 'Antique Gold', hex: '#A9844C' },
  { name: 'Royal Maroon', hex: '#4A1420' },
  { name: 'Ivory Raw Silk', hex: '#EFE6D5' },
  { name: 'Emerald Zari', hex: '#1D4D37' },
  { name: 'Midnight Ink', hex: '#232836' },
];

function getPresetParams(preset: FabricShaderPreset) {
  switch (preset) {
    case 'organza':
      return {
        roughness: 0.24,
        metalness: 0.14,
        sheen: 0.95,
        sheenRoughness: 0.25,
        clearcoat: 0.18,
        opacity: 0.9,
        transparent: true,
        transmission: 0.16,
      };
    case 'cotton':
      return {
        roughness: 0.84,
        metalness: 0.02,
        sheen: 0.16,
        sheenRoughness: 0.85,
        clearcoat: 0,
        opacity: 1,
        transparent: false,
        transmission: 0,
      };
    case 'silk':
    default:
      return {
        roughness: 0.34,
        metalness: 0.08,
        sheen: 0.88,
        sheenRoughness: 0.3,
        clearcoat: 0.12,
        opacity: 1,
        transparent: false,
        transmission: 0,
      };
  }
}

function createProceduralWeaveBump(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 64, 64);
    for (let y = 0; y < 64; y += 2) {
      ctx.fillStyle = y % 4 === 0 ? '#969696' : '#6c6c6c';
      ctx.fillRect(0, y, 64, 1);
    }
    for (let x = 0; x < 64; x += 2) {
      ctx.fillStyle = x % 4 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.14)';
      ctx.fillRect(x, 0, 1, 64);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  return tex;
}

/**
 * Modular multi-zone procedural saree template.
 * Named zones (`body`, `border`, `pallu`, `blouse`) mirror standard GLTF mesh/material
 * naming so a future `.glb` draped saree model can drop cleanly into this same interface.
 */
function buildProceduralSareeTemplate(
  baseColorHex: string,
  preset: FabricShaderPreset,
  weaveBump: THREE.CanvasTexture,
): SareeTemplateInstance {
  const group = new THREE.Group();
  const zoneMeshes = new Map<THREE.Object3D, SareeZone>();
  const pbr = getPresetParams(preset);
  const baseColor = new THREE.Color(baseColorHex || '#4A1420');

  const materials: ZoneMaterials = {
    body: new THREE.MeshPhysicalMaterial({
      color: baseColor,
      bumpMap: weaveBump,
      bumpScale: preset === 'cotton' ? 0.018 : 0.01,
      sheenColor: new THREE.Color('#f7e8cc'),
      side: THREE.DoubleSide,
      ...pbr,
    }),
    border: new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#b89146'),
      bumpMap: weaveBump,
      bumpScale: 0.022,
      roughness: 0.28,
      metalness: 0.68,
      clearcoat: 0.35,
      sheen: 0.6,
      sheenColor: new THREE.Color('#fff2cf'),
      side: THREE.DoubleSide,
    }),
    pallu: new THREE.MeshPhysicalMaterial({
      color: baseColor.clone().offsetHSL(0, 0.02, 0.03),
      bumpMap: weaveBump,
      bumpScale: 0.012,
      sheenColor: new THREE.Color('#ffe9be'),
      side: THREE.DoubleSide,
      ...pbr,
    }),
    blouse: new THREE.MeshPhysicalMaterial({
      color: baseColor.clone(),
      bumpMap: weaveBump,
      bumpScale: preset === 'cotton' ? 0.015 : 0.008,
      sheenColor: new THREE.Color('#f7e8cc'),
      side: THREE.DoubleSide,
      ...pbr,
    }),
  };

  // 1. BODY ZONE — Pleated flowing skirt cylinder
  const skirtGeo = new THREE.CylinderGeometry(0.42, 0.72, 2.05, 72, 24, true);
  const pos = skirtGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const angle = Math.atan2(z, x);
    const radial = Math.hypot(x, z);
    const heightRatio = (1.025 - y) / 2.05; // 0 at waist, 1 at hem
    // Front box pleats ripple subtly outward near the front (+Z)
    const frontFactor = Math.max(0, Math.sin(angle));
    const pleatWave =
      Math.sin(angle * 16) * 0.024 * (0.35 + heightRatio * 0.65) * (0.4 + frontFactor * 0.9);
    const flare = radial + pleatWave;
    pos.setX(i, Math.cos(angle) * flare);
    pos.setZ(i, Math.sin(angle) * flare);
  }
  skirtGeo.computeVertexNormals();
  const skirtMesh = new THREE.Mesh(skirtGeo, materials.body);
  skirtMesh.name = 'body';
  skirtMesh.position.y = -0.38;
  skirtMesh.castShadow = true;
  skirtMesh.receiveShadow = true;
  group.add(skirtMesh);
  zoneMeshes.set(skirtMesh, 'body');

  // Diagonal front torso wrap (also part of `body`)
  const wrapCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.36, 0.45, 0.25),
    new THREE.Vector3(-0.04, 0.85, 0.36),
    new THREE.Vector3(0.32, 1.32, 0.14),
  ]);
  const wrapGeo = new THREE.TubeGeometry(wrapCurve, 32, 0.14, 16, false);
  wrapGeo.scale(1.35, 1, 0.28);
  const wrapMesh = new THREE.Mesh(wrapGeo, materials.body);
  wrapMesh.name = 'body';
  wrapMesh.castShadow = true;
  group.add(wrapMesh);
  zoneMeshes.set(wrapMesh, 'body');

  // 2. BORDER ZONE — Hem Zari Band + Waistband Accent
  const hemBorderGeo = new THREE.CylinderGeometry(0.695, 0.742, 0.16, 72, 1, true);
  const hemBorder = new THREE.Mesh(hemBorderGeo, materials.border);
  hemBorder.name = 'border';
  hemBorder.position.y = -1.33;
  hemBorder.castShadow = true;
  group.add(hemBorder);
  zoneMeshes.set(hemBorder, 'border');

  const waistBandGeo = new THREE.TorusGeometry(0.425, 0.024, 14, 64);
  const waistBand = new THREE.Mesh(waistBandGeo, materials.border);
  waistBand.name = 'border';
  waistBand.rotation.x = Math.PI / 2;
  waistBand.position.y = 0.64;
  group.add(waistBand);
  zoneMeshes.set(waistBand, 'border');

  // 3. PALLU ZONE — Cascading shoulder-to-back panel + zari tip
  const palluGeo = new THREE.PlaneGeometry(0.62, 1.48, 20, 28);
  const pAttr = palluGeo.attributes.position;
  for (let i = 0; i < pAttr.count; i++) {
    const px = pAttr.getX(i);
    const py = pAttr.getY(i);
    const t = (0.74 - py) / 1.48; // 0 top shoulder -> 1 bottom edge
    const sway = Math.sin(px * 8) * 0.025 * t;
    const arch = Math.sin(t * Math.PI * 0.7) * 0.16;
    pAttr.setZ(i, -0.22 - t * 0.28 + sway - arch * 0.35);
    pAttr.setX(i, px - t * 0.1);
  }
  palluGeo.computeVertexNormals();
  const palluMesh = new THREE.Mesh(palluGeo, materials.pallu);
  palluMesh.name = 'pallu';
  palluMesh.position.set(0.24, 0.62, -0.05);
  palluMesh.rotation.y = -0.32;
  palluMesh.castShadow = true;
  group.add(palluMesh);
  zoneMeshes.set(palluMesh, 'pallu');

  const palluBorderGeo = new THREE.PlaneGeometry(0.63, 0.17, 16, 2);
  const palluBorder = new THREE.Mesh(palluBorderGeo, materials.border);
  palluBorder.name = 'border';
  palluBorder.position.set(0.14, -0.09, -0.49);
  palluBorder.rotation.set(0.18, -0.32, 0);
  group.add(palluBorder);
  zoneMeshes.set(palluBorder, 'border');

  // 4. BLOUSE ZONE — Fitted bodice + sleeves
  const bodiceGeo = new THREE.CylinderGeometry(0.32, 0.34, 0.56, 48, 8);
  bodiceGeo.scale(1.08, 1, 0.78);
  const bodiceMesh = new THREE.Mesh(bodiceGeo, materials.blouse);
  bodiceMesh.name = 'blouse';
  bodiceMesh.position.set(0, 1.02, 0);
  bodiceMesh.castShadow = true;
  group.add(bodiceMesh);
  zoneMeshes.set(bodiceMesh, 'blouse');

  const sleeveGeo = new THREE.CylinderGeometry(0.11, 0.095, 0.26, 24);
  const leftSleeve = new THREE.Mesh(sleeveGeo, materials.blouse);
  leftSleeve.name = 'blouse';
  leftSleeve.position.set(-0.41, 1.13, 0);
  leftSleeve.rotation.z = 0.62;
  group.add(leftSleeve);
  zoneMeshes.set(leftSleeve, 'blouse');

  const rightSleeve = new THREE.Mesh(sleeveGeo, materials.blouse);
  rightSleeve.name = 'blouse';
  rightSleeve.position.set(0.41, 1.13, 0);
  rightSleeve.rotation.z = -0.62;
  group.add(rightSleeve);
  zoneMeshes.set(rightSleeve, 'blouse');

  // Gold blouse sleeve trims (`border` zone)
  const trimGeo = new THREE.TorusGeometry(0.098, 0.012, 10, 28);
  const leftTrim = new THREE.Mesh(trimGeo, materials.border);
  leftTrim.name = 'border';
  leftTrim.position.set(-0.48, 1.03, 0);
  leftTrim.rotation.set(Math.PI / 2, 0, 0.62);
  group.add(leftTrim);
  zoneMeshes.set(leftTrim, 'border');

  const rightTrim = new THREE.Mesh(trimGeo, materials.border);
  rightTrim.name = 'border';
  rightTrim.position.set(0.48, 1.03, 0);
  rightTrim.rotation.set(Math.PI / 2, 0, -0.62);
  group.add(rightTrim);
  zoneMeshes.set(rightTrim, 'border');

  return { group, materials, zoneMeshes };
}

export function Saree3DViewer({
  productId,
  productTitle,
  colorHex,
  textureUrl,
  shaderPreset = 'silk',
}: Saree3DViewerProps) {
  const normalizedPreset: FabricShaderPreset =
    shaderPreset === 'organza' || shaderPreset === 'cotton' ? shaderPreset : 'silk';

  const containerRef = useRef<HTMLDivElement | null>(null);
  const materialsRef = useRef<ZoneMaterials | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const lightsRef = useRef<{
    scene: THREE.Scene;
    hemi: THREE.HemisphereLight;
    key: THREE.DirectionalLight;
    rim: THREE.SpotLight;
  } | null>(null);

  const metricsRef = useRef({
    startedAt: Date.now(),
    rotations: 0,
    zooms: 0,
    lastAzimuth: 0,
    lastDistance: 0,
  });

  const [lighting, setLighting] = useState<LightingPreset>('daylight');
  const [selectedBlouse, setSelectedBlouse] = useState<string>('');
  const [activeZone, setActiveZone] = useState<SareeZone>('body');
  const [webglError, setWebglError] = useState(false);

  // Initialize Three.js WebGL stage once per saree configuration
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    } catch {
      setWebglError(true);
      return;
    }

    setWebglError(false);
    const width = Math.max(280, container.clientWidth);
    const height = Math.max(360, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#efe7da');

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 30);
    camera.position.set(0.25, 0.55, 3.85);

    const hemi = new THREE.HemisphereLight('#fffdf8', '#c6b49d', 1.15);
    scene.add(hemi);

    const key = new THREE.DirectionalLight('#fffaf2', 1.65);
    key.position.set(2.5, 4.2, 3.4);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    scene.add(key);

    const rim = new THREE.SpotLight('#ffd690', 1.1, 14, Math.PI / 5, 0.5);
    rim.position.set(-2.6, 2.8, -2.5);
    scene.add(rim);

    lightsRef.current = { scene, hemi, key, rim };

    // Subtle champagne pedestal shadow catcher
    const stageGeo = new THREE.CylinderGeometry(1.15, 1.25, 0.08, 48);
    const stageMat = new THREE.MeshStandardMaterial({
      color: '#dfd1bd',
      roughness: 0.72,
      metalness: 0.06,
    });
    const stage = new THREE.Mesh(stageGeo, stageMat);
    stage.position.y = -1.46;
    stage.receiveShadow = true;
    scene.add(stage);

    const weaveBump = createProceduralWeaveBump();
    const template = buildProceduralSareeTemplate(
      colorHex,
      normalizedPreset,
      weaveBump,
    );
    template.group.position.y = 0.02;
    scene.add(template.group);
    materialsRef.current = template.materials;

    // Load uploaded saree photography onto `body` and `pallu` materials cleanly
    let loadedPhotoTex: THREE.Texture | null = null;
    if (textureUrl) {
      const loader = new THREE.TextureLoader();
      loader.setCrossOrigin('anonymous');
      loader.load(
        textureUrl,
        (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.wrapS = THREE.RepeatWrapping;
          tex.wrapT = THREE.RepeatWrapping;
          tex.repeat.set(1.6, 1.2);
          loadedPhotoTex = tex;

          // Blend image texture lightly over the base dye color so zari & silk folds shine
          template.materials.body.map = tex;
          template.materials.body.color.set('#ffffff').lerp(new THREE.Color(colorHex || '#4A1420'), 0.28);
          template.materials.body.needsUpdate = true;

          template.materials.pallu.map = tex;
          template.materials.pallu.color.set('#ffffff').lerp(new THREE.Color(colorHex || '#4A1420'), 0.22);
          template.materials.pallu.needsUpdate = true;
        },
        undefined,
        () => {
          // Safe fallback: procedural dye + weave bump already active
        },
      );
    }

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.target.set(0, 0.12, 0);
    controls.minDistance = 2.4;
    controls.maxDistance = 5.4;
    controls.minPolarAngle = Math.PI * 0.24;
    controls.maxPolarAngle = Math.PI * 0.66;
    controls.update();
    controlsRef.current = controls;

    metricsRef.current = {
      startedAt: Date.now(),
      rotations: 0,
      zooms: 0,
      lastAzimuth: controls.getAzimuthalAngle(),
      lastDistance: camera.position.distanceTo(controls.target),
    };

    const onControlChange = () => {
      const az = controls.getAzimuthalAngle();
      const dist = camera.position.distanceTo(controls.target);
      if (Math.abs(az - metricsRef.current.lastAzimuth) > 0.22) {
        metricsRef.current.rotations += 1;
        metricsRef.current.lastAzimuth = az;
      }
      if (Math.abs(dist - metricsRef.current.lastDistance) > 0.25) {
        metricsRef.current.zooms += 1;
        metricsRef.current.lastDistance = dist;
      }
    };
    controls.addEventListener('change', onControlChange);

    // Raycast click to focus/identify `body`, `border`, `pallu`, or `blouse`
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      const moved = Math.hypot(
        e.clientX - pointerDownPos.x,
        e.clientY - pointerDownPos.y,
      );
      if (moved > 6) return; // Dragged rather than clicked

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      const hits = raycaster.intersectObjects(
        Array.from(template.zoneMeshes.keys()),
        false,
      );
      if (hits[0]) {
        const hitZone = template.zoneMeshes.get(hits[0].object);
        if (hitZone) {
          setActiveZone(hitZone);
          trackEvent({
            eventType: 'viewer_3d_zone_focus',
            productId,
            zone: hitZone,
            metadata: { source: 'mesh_click', preset: normalizedPreset },
          });
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (!containerRef.current) return;
      const nextW = Math.max(280, containerRef.current.clientWidth);
      const nextH = Math.max(360, containerRef.current.clientHeight);
      camera.aspect = nextW / nextH;
      camera.updateProjectionMatrix();
      renderer.setSize(nextW, nextH);
    };
    window.addEventListener('resize', onResize);

    let rafId = 0;
    const renderLoop = () => {
      rafId = requestAnimationFrame(renderLoop);
      controls.update();
      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(renderLoop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      controls.removeEventListener('change', onControlChange);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);

      // Flush engagement duration, rotations, and zooms cleanly
      const elapsed = Date.now() - metricsRef.current.startedAt;
      if (elapsed > 800) {
        trackEvent({
          eventType: 'viewer_3d_engagement',
          productId,
          durationMs: elapsed,
          metadata: {
            rotations: metricsRef.current.rotations,
            zooms: metricsRef.current.zooms,
            preset: normalizedPreset,
          },
        });
      }

      controls.dispose();
      weaveBump.dispose();
      loadedPhotoTex?.dispose();
      stageGeo.dispose();
      stageMat.dispose();
      template.group.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
        }
      });
      Object.values(template.materials).forEach((m) => m.dispose());
      renderer.dispose();
    };
  }, [productId, colorHex, textureUrl, normalizedPreset]);

  // Apply Lighting Preset live without rebuilding WebGL scene
  useEffect(() => {
    const refs = lightsRef.current;
    if (!refs) return;
    if (lighting === 'wedding') {
      refs.scene.background = new THREE.Color('#2c1d19');
      refs.hemi.color.set('#ffe4b8');
      refs.hemi.groundColor.set('#5a392b');
      refs.hemi.intensity = 1.05;
      refs.key.color.set('#ffd28e');
      refs.key.intensity = 2.15;
      refs.rim.color.set('#ffba59');
      refs.rim.intensity = 2.0;
    } else {
      refs.scene.background = new THREE.Color('#efe7da');
      refs.hemi.color.set('#fffdf8');
      refs.hemi.groundColor.set('#c6b49d');
      refs.hemi.intensity = 1.15;
      refs.key.color.set('#fffaf2');
      refs.key.intensity = 1.65;
      refs.rim.color.set('#ffd690');
      refs.rim.intensity = 1.1;
    }
  }, [lighting]);

  // Apply Blouse Color Swatch live to `blouse` zone material only
  useEffect(() => {
    const mat = materialsRef.current?.blouse;
    if (!mat) return;
    mat.color.set(selectedBlouse || colorHex || '#4A1420');
    mat.needsUpdate = true;
  }, [selectedBlouse, colorHex]);

  const handleToggleLighting = (next: LightingPreset) => {
    setLighting(next);
    trackEvent({
      eventType: 'viewer_3d_lighting_toggle',
      productId,
      metadata: { lighting: next },
    });
  };

  const handleSwatchClick = (swatch: { name: string; hex: string }) => {
    setSelectedBlouse(swatch.hex);
    setActiveZone('blouse');
    trackEvent({
      eventType: 'viewer_3d_swatch_click',
      productId,
      zone: 'blouse',
      metadata: {
        colorName: swatch.name,
        colorHex: swatch.hex || colorHex,
      },
    });
  };

  const handleZoneSelect = (zone: SareeZone) => {
    setActiveZone(zone);
    trackEvent({
      eventType: 'viewer_3d_zone_focus',
      productId,
      zone,
      metadata: { source: 'zone_button', preset: normalizedPreset },
    });
  };

  const handleResetView = () => {
    controlsRef.current?.reset();
  };

  if (webglError) {
    return (
      <div className="flex aspect-[500/620] flex-col items-center justify-center border border-hairline bg-beige-surface px-6 text-center">
        <p className="vasanthi-eyebrow">3D STUDIO UNAVAILABLE</p>
        <p className="mt-2 max-w-[320px] text-[13px] text-muted">
          Your browser could not initialize WebGL 3D preview for {productTitle}.
          Please use the studio photo gallery.
        </p>
      </div>
    );
  }

  return (
    <div className="border border-hairline bg-ivory">
      <div className="relative aspect-[500/580] w-full overflow-hidden sm:aspect-[520/560]">
        <div
          ref={containerRef}
          aria-label={`Interactive 3D drape preview of ${productTitle}`}
          className="size-full cursor-grab active:cursor-grabbing"
        />

        {/* Top-left Fabric Preset Pill */}
        <div className="pointer-events-none absolute top-3.5 left-3.5 flex items-center gap-2">
          <span className="bg-ink/80 px-2.5 py-1 text-[9px] font-semibold tracking-[0.18em] text-ivory uppercase backdrop-blur-xs">
            {normalizedPreset.toUpperCase()} SHADER
          </span>
        </div>

        {/* Top-right Lighting Preset Toggle + Reset */}
        <div className="absolute top-3.5 right-3.5 flex items-center gap-1.5">
          <button
            type="button"
            aria-pressed={lighting === 'daylight'}
            onClick={() => handleToggleLighting('daylight')}
            className={`inline-flex cursor-pointer items-center gap-1.5 border px-2.5 py-1.5 text-[10px] font-semibold tracking-[0.12em] uppercase transition-colors ${
              lighting === 'daylight'
                ? 'border-maroon bg-maroon text-ivory'
                : 'border-hairline bg-ivory/95 text-ink hover:border-maroon'
            }`}
          >
            <Sun size={12} />
            Daylight
          </button>
          <button
            type="button"
            aria-pressed={lighting === 'wedding'}
            onClick={() => handleToggleLighting('wedding')}
            className={`inline-flex cursor-pointer items-center gap-1.5 border px-2.5 py-1.5 text-[10px] font-semibold tracking-[0.12em] uppercase transition-colors ${
              lighting === 'wedding'
                ? 'border-gold bg-maroon text-gold'
                : 'border-hairline bg-ivory/95 text-ink hover:border-maroon'
            }`}
          >
            <Sparkles size={12} />
            Warm Wedding Light
          </button>
          <button
            type="button"
            onClick={handleResetView}
            aria-label="Reset 3D camera"
            title="Reset 3D view"
            className="inline-flex size-[30px] cursor-pointer items-center justify-center border border-hairline bg-ivory/95 text-ink transition-colors hover:border-maroon hover:text-maroon"
          >
            <RotateCcw size={13} />
          </button>
        </div>

        {/* Bottom-left Active Zone Readout */}
        <div className="pointer-events-none absolute bottom-3.5 left-3.5 max-w-[290px] border border-hairline/80 bg-ivory/92 px-3.5 py-2.5 backdrop-blur-xs">
          <p className="text-[9px] font-semibold tracking-[0.18em] text-gold uppercase">
            ZONE · {ZONE_LABELS[activeZone].title}
          </p>
          <p className="mt-0.5 text-[11px] leading-snug text-muted">
            {ZONE_LABELS[activeZone].detail}
          </p>
        </div>
      </div>

      {/* Pure-JS Controls Footer: Zone Selector & Blouse Color Swatches */}
      <div className="space-y-4 border-t border-hairline bg-white px-4 py-4 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[10px] font-semibold tracking-[0.16em] text-ink uppercase">
            INSPECT ZONE
          </span>
          <div className="flex flex-wrap gap-1.5">
            {(['body', 'border', 'pallu', 'blouse'] as SareeZone[]).map((z) => (
              <button
                key={z}
                type="button"
                aria-pressed={activeZone === z}
                onClick={() => handleZoneSelect(z)}
                className={`cursor-pointer border px-2.5 py-1 text-[10px] font-semibold tracking-[0.12em] uppercase transition-colors ${
                  activeZone === z
                    ? 'border-maroon bg-maroon text-ivory'
                    : 'border-hairline bg-ivory text-ink hover:border-maroon'
                }`}
              >
                {z}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline/70 pt-3">
          <div>
            <p className="text-[10px] font-semibold tracking-[0.16em] text-ink uppercase">
              BLOUSE CONTRAST SWATCHES
            </p>
            <p className="text-[11px] text-muted">
              Drag to rotate 360° · Scroll to zoom · Click drape zones
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {BLOUSE_SWATCHES.map((sw) => {
              const active = selectedBlouse === sw.hex;
              const displayHex = sw.hex || colorHex || '#4A1420';
              return (
                <button
                  key={sw.name}
                  type="button"
                  title={sw.name}
                  aria-label={`Preview blouse color: ${sw.name}`}
                  aria-pressed={active}
                  onClick={() => handleSwatchClick(sw)}
                  className={`size-6 cursor-pointer rounded-full border transition-transform ${
                    active
                      ? 'scale-115 border-2 border-maroon ring-2 ring-gold/60'
                      : 'border-hairline hover:scale-110'
                  }`}
                  style={{ backgroundColor: displayHex }}
                />
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
