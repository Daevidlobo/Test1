import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useThree, useFrame, ThreeEvent } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { ActiveMode, GalleryConfig, HoverHint } from '../types';
import { HangingPhotoWall } from './HangingPhotoWall';

interface RoomSceneProps {
  config: GalleryConfig;
  activeMode: ActiveMode;
  onSelectPrint: (index: number) => void;
  onOpenTelescope: () => void;
  onOpenBook: (albumId: string) => void;
  onOpenCamera: () => void;
  onHoverHint: (hint: HoverHint | null) => void;
  onSceneReady: () => void;
}

// Exact Blender Camera_Hero converted to Three.js Y-up:
// Blender loc (0, -3.02, 1.33) -> Three (0, 1.33, 3.02)
// Blender target (0, 0, 1.15)  -> Three (0, 1.15, 0)
const HERO_CAM_POS = new THREE.Vector3(0, 1.33, 3.02);
const HERO_CAM_TARGET = new THREE.Vector3(0, 1.15, 0);

const BOOK_MESH_TO_ALBUM: Record<string, { id: string; label: string }> = {
  Book_Goa: { id: 'goa', label: 'GOA' },
  Book_Utah: { id: 'utah', label: 'UTAH' },
  Book_NewYork: { id: 'new-york', label: 'NEW YORK' },
  Book_Thailand: { id: 'thailand', label: 'THAILAND' },
  Book_Ladakh: { id: 'ladakh', label: 'LADAKH' },
};

export const RoomScene: React.FC<RoomSceneProps> = ({
  config,
  activeMode,
  onSelectPrint,
  onOpenTelescope,
  onOpenBook,
  onOpenCamera,
  onHoverHint,
  onSceneReady,
}) => {
  const { camera, gl, scene } = useThree();
  const gltf = useGLTF('/models/room.glb', true);
  const lookAtTarget = useRef(HERO_CAM_TARGET.clone());
  const [hoveredBook, setHoveredBook] = useState<string | null>(null);
  const [hoveredProp, setHoveredProp] = useState<'telescope' | 'camera' | null>(null);

  // Store rest transforms for interactive books, telescope tube pivot, and retro camera
  const bookRestPos = useRef<Record<string, THREE.Vector3>>({});
  const cameraPropRest = useRef<{
    pos: THREE.Vector3;
    rot: THREE.Euler;
  } | null>(null);
  const telePivotRestRot = useRef<THREE.Euler | null>(null);

  const isRoomInteractive = activeMode.type === 'room';

  // Subtle studio IBL for realistic brass, lens, and leaf sheen
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.32;
    return () => {
      envTex.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);

  // Configure shadows, anisotropy, natural off-white tints & record rest transforms once GLB loads
  useEffect(() => {
    const root = gltf.scene;
    const maxAniso = gl.capabilities.getMaxAnisotropy();
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = obj.name !== 'Room_Wall';
        mesh.receiveShadow = true;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => {
          const std = m as THREE.MeshStandardMaterial;
          if (!std) return;
          if (std.map) std.map.anisotropy = maxAniso;
          if (std.normalMap) std.normalMap.anisotropy = maxAniso;
          if (std.roughnessMap) std.roughnessMap.anisotropy = maxAniso;
          if (obj.name === 'Room_Wall') std.color.set('#e8e2d6');
          if (obj.name === 'Desk_Top') std.color.set('#ece7dd');
        });
      }
      if (BOOK_MESH_TO_ALBUM[obj.name] && !bookRestPos.current[obj.name]) {
        bookRestPos.current[obj.name] = obj.position.clone();
      }
      if (obj.name === 'Prop_Camera' && !cameraPropRest.current) {
        cameraPropRest.current = {
          pos: obj.position.clone(),
          rot: obj.rotation.clone(),
        };
      }
      if (obj.name === 'Tele_TubePivot' && !telePivotRestRot.current) {
        telePivotRestRot.current = obj.rotation.clone();
      }
    });

    // Lock exact Hero Camera immediately (zero cursor parallax!)
    camera.position.copy(HERO_CAM_POS);
    lookAtTarget.current.copy(HERO_CAM_TARGET);
    camera.lookAt(lookAtTarget.current);
    onSceneReady();
  }, [gltf, camera, gl, onSceneReady]);

  // Smooth GSAP camera glides when switching between room & interactive views
  useEffect(() => {
    const camProp = gltf.scene.getObjectByName('Prop_Camera');

    let targetPos = HERO_CAM_POS;
    let targetLook = HERO_CAM_TARGET;

    if (activeMode.type === 'telescope') {
      // Smooth glide toward the brass telescope eyepiece on the bottom left
      targetPos = new THREE.Vector3(-0.78, 0.96, 1.38);
      targetLook = new THREE.Vector3(-0.88, 0.86, 0.36);
    } else if (activeMode.type === 'book') {
      // Smooth glide into a close-up of the angled book stack
      targetPos = new THREE.Vector3(-0.21, 1.02, 1.24);
      targetLook = new THREE.Vector3(-0.26, 0.84, 0.45);
    } else if (activeMode.type === 'camera') {
      // Smooth glide toward the retro rangefinder camera while lifting & flipping it 180 deg to its rear LCD
      targetPos = new THREE.Vector3(0.32, 0.96, 1.05);
      targetLook = new THREE.Vector3(0.32, 0.92, 0.44);
    }

    gsap.killTweensOf(camera.position);
    gsap.killTweensOf(lookAtTarget.current);

    gsap.to(camera.position, {
      x: targetPos.x,
      y: targetPos.y,
      z: targetPos.z,
      duration: 1.05,
      ease: 'power3.inOut',
    });
    gsap.to(lookAtTarget.current, {
      x: targetLook.x,
      y: targetLook.y,
      z: targetLook.z,
      duration: 1.05,
      ease: 'power3.inOut',
    });

    // Lift and flip Prop_Camera 180 deg to show its rear LCD viewfinder when in camera mode
    if (camProp && cameraPropRest.current) {
      const rest = cameraPropRest.current;
      gsap.killTweensOf(camProp.position);
      gsap.killTweensOf(camProp.rotation);

      if (activeMode.type === 'camera') {
        gsap.to(camProp.position, {
          x: rest.pos.x - 0.02,
          y: rest.pos.y + 0.14,
          z: rest.pos.z + 0.14,
          duration: 1.0,
          ease: 'power3.inOut',
        });
        gsap.to(camProp.rotation, {
          x: rest.rot.x,
          y: rest.rot.y + Math.PI,
          z: rest.rot.z,
          duration: 1.05,
          ease: 'power3.inOut',
        });
      } else {
        gsap.to(camProp.position, {
          x: rest.pos.x,
          y: rest.pos.y,
          z: rest.pos.z,
          duration: 0.9,
          ease: 'power3.inOut',
        });
        gsap.to(camProp.rotation, {
          x: rest.rot.x,
          y: rest.rot.y,
          z: rest.rot.z,
          duration: 0.9,
          ease: 'power3.inOut',
        });
      }
    }
  }, [activeMode, camera, gltf]);

  // Subtle hover slide-out for each individual titled trip book
  useEffect(() => {
    Object.keys(BOOK_MESH_TO_ALBUM).forEach((meshName) => {
      const bookObj = gltf.scene.getObjectByName(meshName);
      const rest = bookRestPos.current[meshName];
      if (!bookObj || !rest) return;

      const isHovered = hoveredBook === meshName && isRoomInteractive;
      gsap.to(bookObj.position, {
        x: rest.x + (isHovered ? -0.008 : 0),
        z: rest.z + (isHovered ? 0.042 : 0),
        duration: 0.34,
        ease: 'power2.out',
      });
    });
  }, [hoveredBook, isRoomInteractive, gltf]);

  // Subtle hover tilt for Telescope tube (stand stays stationary!) & Retro Camera
  useEffect(() => {
    const telePivot = gltf.scene.getObjectByName('Tele_TubePivot');
    if (telePivot && telePivotRestRot.current) {
      const tiltTele = hoveredProp === 'telescope' && isRoomInteractive;
      gsap.to(telePivot.rotation, {
        z: telePivotRestRot.current.z + (tiltTele ? 0.09 : 0),
        duration: 0.38,
        ease: 'power2.out',
      });
    }
    const camProp = gltf.scene.getObjectByName('Prop_Camera');
    if (camProp && cameraPropRest.current && isRoomInteractive) {
      const tiltCam = hoveredProp === 'camera';
      gsap.to(camProp.rotation, {
        x: cameraPropRest.current.rot.x + (tiltCam ? -0.10 : 0),
        duration: 0.34,
        ease: 'power2.out',
      });
      gsap.to(camProp.position, {
        y: cameraPropRest.current.pos.y + (tiltCam ? 0.009 : 0),
        duration: 0.34,
        ease: 'power2.out',
      });
    }
  }, [hoveredProp, isRoomInteractive, gltf]);

  // Keep camera strictly locked on lookAtTarget — ZERO cursor parallax!
  useFrame(() => {
    camera.lookAt(lookAtTarget.current);
  });

  // Resolve interactive ancestor from any clicked/hovered child mesh
  const resolveInteractiveTarget = (obj: THREE.Object3D | null) => {
    let cur: THREE.Object3D | null = obj;
    while (cur) {
      if (BOOK_MESH_TO_ALBUM[cur.name]) {
        return { kind: 'book' as const, meshName: cur.name, ...BOOK_MESH_TO_ALBUM[cur.name] };
      }
      if (cur.name === 'Prop_Telescope') {
        return { kind: 'telescope' as const, label: 'Telescope', sublabel: 'Viewfinder gallery' };
      }
      if (cur.name === 'Prop_Camera') {
        return { kind: 'camera' as const, label: 'Rangefinder', sublabel: 'Classic Chrome LCD' };
      }
      cur = cur.parent;
    }
    return null;
  };

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    if (!isRoomInteractive) return;
    const target = resolveInteractiveTarget(e.object);
    if (!target) return;
    e.stopPropagation();
    document.body.style.cursor = 'pointer';
    if (target.kind === 'book') {
      setHoveredBook(target.meshName);
      setHoveredProp(null);
    } else {
      setHoveredBook(null);
      setHoveredProp(target.kind);
    }
  };

  const handlePointerMove = (e: ThreeEvent<PointerEvent>) => {
    if (!isRoomInteractive) return;
    const target = resolveInteractiveTarget(e.object);
    if (!target) {
      if (hoveredBook) setHoveredBook(null);
      if (hoveredProp) setHoveredProp(null);
      document.body.style.cursor = 'default';
      return;
    }
    e.stopPropagation();
    if (target.kind === 'book') {
      if (hoveredBook !== target.meshName) setHoveredBook(target.meshName);
      if (hoveredProp) setHoveredProp(null);
    } else {
      if (hoveredBook) setHoveredBook(null);
      if (hoveredProp !== target.kind) setHoveredProp(target.kind);
    }
  };

  const handlePointerOut = () => {
    setHoveredBook(null);
    setHoveredProp(null);
    document.body.style.cursor = 'default';
    onHoverHint(null);
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    if (!isRoomInteractive) return;
    const target = resolveInteractiveTarget(e.object);
    if (!target) return;
    e.stopPropagation();
    setHoveredBook(null);
    setHoveredProp(null);
    document.body.style.cursor = 'default';
    onHoverHint(null);

    if (target.kind === 'book') {
      onOpenBook(target.id);
    } else if (target.kind === 'telescope') {
      onOpenTelescope();
    } else if (target.kind === 'camera') {
      onOpenCamera();
    }
  };

  // Warm evening studio lights with subtle soft shadows from hanging prints only
  const shadowCamBounds = useMemo(() => 2.6, []);

  return (
    <>
      {/* Multi-source reference lighting (soft shadows only): neutral-warm fill + lower-left lamp + right shelf lamp */}
      <hemisphereLight args={['#f2eee8', '#8d7a63', 0.85]} />

      <directionalLight
        position={[1.6, 2.5, 3.2]}
        intensity={0.72}
        color="#fff4e4"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.015}
        shadow-radius={8}
        shadow-camera-near={0.5}
        shadow-camera-far={10}
        shadow-camera-left={-shadowCamBounds}
        shadow-camera-right={shadowCamBounds}
        shadow-camera-top={shadowCamBounds}
        shadow-camera-bottom={-shadowCamBounds}
      />

      <pointLight position={[-1.25, 1.05, 0.35]} intensity={3.2} distance={3.6} decay={1.7} color="#ff9c42" />
      <pointLight position={[1.04, 1.44, 0.14]} intensity={0.10} distance={1.2} decay={2.2} color="#ffba70" />

      {/* Baked Draco-compressed 3D room & interactive props */}
      <primitive
        object={gltf.scene}
        onPointerOver={handlePointerOver}
        onPointerMove={handlePointerMove}
        onPointerOut={handlePointerOut}
        onClick={handleClick}
      />

      {/* Dynamic spring-pendulum hanging photo wall */}
      <HangingPhotoWall
        favorites={config.favorites}
        activePrintIndex={activeMode.type === 'print' ? activeMode.index : null}
        interactive={isRoomInteractive}
        onSelectPrint={onSelectPrint}
        onHoverHint={onHoverHint}
      />
    </>
  );
};

useGLTF.preload('/models/room.glb');
