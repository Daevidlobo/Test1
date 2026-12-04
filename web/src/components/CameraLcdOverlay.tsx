import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, X } from 'lucide-react';
import { CameraHighlight } from '../types';

interface CameraLcdOverlayProps {
  highlights: CameraHighlight[];
  onClose: () => void;
}

export const CameraLcdOverlay: React.FC<CameraLcdOverlayProps> = ({
  highlights,
  onClose,
}) => {
  const [index, setIndex] = useState(0);

  const prev = () => setIndex((i) => (i - 1 + highlights.length) % highlights.length);
  const next = () => setIndex((i) => (i + 1) % highlights.length);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') prev();
      if (e.key === 'ArrowRight') next();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [highlights.length]);

  const current = highlights[index];
  if (!current) return null;

  return (
    <>
      <button className="hud-close-btn" onClick={onClose} aria-label="Return camera to desk">
        <X size={14} />
        <span>Close</span>
      </button>

      <div className="camera-lcd-overlay">
        <div className="camera-body-panel">
          <div className="camera-lcd-screen">
            {current.image ? (
              <img src={current.image} alt={current.title} />
            ) : (
              <div className="blank-slot-mark" style={{ color: 'rgba(243, 239, 231, 0.55)' }}>
                <span>{current.title}</span>
                <span style={{ fontSize: 10, opacity: 0.65 }}>
                  Add highlight image in gallery.json
                </span>
              </div>
            )}

            <div className="camera-lcd-hud-top">
              <span>{current.filmSim}</span>
              <span>
                {index + 1}/{highlights.length}
              </span>
            </div>

            <div className="camera-lcd-hud-bottom">
              <span>{current.title.toUpperCase()}</span>
              <span>{current.exif}</span>
            </div>
          </div>

          {/* Tactile Rear D-Pad Controls */}
          <div className="camera-dpad-col">
            <div className="camera-dpad">
              <div />
              <button className="dpad-btn" onClick={prev} aria-label="Previous highlight">
                <ChevronUp size={15} />
              </button>
              <div />

              <button className="dpad-btn" onClick={prev} aria-label="Previous highlight">
                <ChevronLeft size={15} />
              </button>
              <div className="dpad-center">OK</div>
              <button className="dpad-btn" onClick={next} aria-label="Next highlight">
                <ChevronRight size={15} />
              </button>

              <div />
              <button className="dpad-btn" onClick={next} aria-label="Next highlight">
                <ChevronDown size={15} />
              </button>
              <div />
            </div>
            <span
              style={{
                fontFamily: 'JetBrains Mono, monospace',
                fontSize: 9,
                letterSpacing: '0.14em',
                color: 'rgba(243,239,231,0.45)',
              }}
            >
              PLAYBACK
            </span>
          </div>
        </div>
      </div>
    </>
  );
};
