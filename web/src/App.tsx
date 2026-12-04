import React, { Suspense, useCallback, useMemo, useState } from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import { useProgress } from '@react-three/drei';
import galleryData from './data/gallery.json';
import { ActiveMode, GalleryConfig, HoverHint } from './types';
import { RoomScene } from './components/RoomScene';
import { PrintLightbox } from './components/PrintLightbox';
import { TelescopeViewfinder } from './components/TelescopeViewfinder';
import { CameraLcdOverlay } from './components/CameraLcdOverlay';
import { EditorialAlbumOverlay } from './components/EditorialAlbumOverlay';

const config = galleryData as GalleryConfig;

const LoadingVeil: React.FC<{ sceneReady: boolean }> = ({ sceneReady }) => {
  const { progress } = useProgress();
  const done = sceneReady && progress >= 100;
  return (
    <div className={`loading-veil ${done ? 'hidden' : ''}`}>
      <div className="loading-bar-track">
        <div className="loading-bar-fill" style={{ width: `${Math.max(12, progress)}%` }} />
      </div>
      <div className="loading-label">Loading evening studio</div>
    </div>
  );
};

export default function App() {
  const [activeMode, setActiveMode] = useState<ActiveMode>({ type: 'room' });
  const [showBookOverlay, setShowBookOverlay] = useState(false);
  const [showTelescopeOverlay, setShowTelescopeOverlay] = useState(false);
  const [showCameraOverlay, setShowCameraOverlay] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);

  const handleCloseToRoom = useCallback(() => {
    setShowBookOverlay(false);
    setShowTelescopeOverlay(false);
    setShowCameraOverlay(false);
    setActiveMode({ type: 'room' });
  }, []);

  const handleSelectPrint = useCallback((index: number) => {
    setActiveMode({ type: 'print', index });
  }, []);

  const handleOpenTelescope = useCallback(() => {
    setActiveMode({ type: 'telescope' });
    // Let the 3D camera glide into the telescope before fading in the circular lens overlay
    window.setTimeout(() => setShowTelescopeOverlay(true), 620);
  }, []);

  const handleOpenBook = useCallback((albumId: string) => {
    setActiveMode({ type: 'book', albumId });
    // Let the 3D camera glide into a close-up of the book stack before opening the editorial album
    window.setTimeout(() => setShowBookOverlay(true), 780);
  }, []);

  const handleOpenCamera = useCallback(() => {
    setActiveMode({ type: 'camera' });
    // Let the 3D camera glide in and flip Prop_Camera 180 deg before showing the rear LCD controls
    window.setTimeout(() => setShowCameraOverlay(true), 740);
  }, []);

  const activeAlbum = useMemo(() => {
    if (activeMode.type !== 'book') return null;
    return config.albums.find((a) => a.id === activeMode.albumId) ?? null;
  }, [activeMode]);

  const stageDimClass =
    activeMode.type === 'print' || showTelescopeOverlay
      ? 'deep-dimmed'
      : activeMode.type === 'camera' && showCameraOverlay
      ? 'dimmed'
      : '';

  return (
    <main className="app-root">
      <LoadingVeil sceneReady={sceneReady} />

      <div className={`canvas-stage ${stageDimClass}`}>
        <Canvas
          shadows
          dpr={[1, 2]}
          camera={{ fov: 27.1, near: 0.05, far: 30, position: [0, 1.33, 3.02] }}
          gl={{
            antialias: true,
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 0.94,
            outputColorSpace: THREE.SRGBColorSpace,
          }}
        >
          <color attach="background" args={['#c8c1b4']} />
          <Suspense fallback={null}>
            <RoomScene
              config={config}
              activeMode={activeMode}
              onSelectPrint={handleSelectPrint}
              onOpenTelescope={handleOpenTelescope}
              onOpenBook={handleOpenBook}
              onOpenCamera={handleOpenCamera}
              onHoverHint={() => {}}
              onSceneReady={() => setSceneReady(true)}
            />
          </Suspense>
        </Canvas>
      </div>

      {/* Unclipped Hanging Print Centered Viewer */}
      {activeMode.type === 'print' && (
        <PrintLightbox
          prints={config.favorites}
          activeIndex={activeMode.index}
          onChangeIndex={(index) => setActiveMode({ type: 'print', index })}
          onClose={handleCloseToRoom}
        />
      )}

      {/* Circular, Grid-Less Swipeable Telescope Viewfinder */}
      {activeMode.type === 'telescope' && showTelescopeOverlay && (
        <TelescopeViewfinder
          shots={config.telescope}
          onClose={handleCloseToRoom}
        />
      )}

      {/* Retro Camera Rear LCD Viewfinder (CLASSIC CHROME style) */}
      {activeMode.type === 'camera' && showCameraOverlay && (
        <CameraLcdOverlay
          highlights={config.cameraHighlights}
          onClose={handleCloseToRoom}
        />
      )}

      {/* Full-Screen 2D Editorial Trip Album Overlay */}
      {activeMode.type === 'book' && showBookOverlay && activeAlbum && (
        <EditorialAlbumOverlay album={activeAlbum} onBack={handleCloseToRoom} />
      )}
    </main>
  );
}
