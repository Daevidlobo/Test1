import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { TelescopeShot } from '../types';

interface TelescopeViewfinderProps {
  shots: TelescopeShot[];
  onClose: () => void;
}

export const TelescopeViewfinder: React.FC<TelescopeViewfinderProps> = ({
  shots,
  onClose,
}) => {
  const [index, setIndex] = useState(0);
  const [dragOffset, setDragOffset] = useState(0);
  const dragStartX = useRef<number | null>(null);

  const prev = () => setIndex((i) => (i - 1 + shots.length) % shots.length);
  const next = () => setIndex((i) => (i + 1) % shots.length);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') prev();
      if (e.key === 'ArrowRight') next();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [shots.length]);

  const onPointerDown = (e: React.PointerEvent) => {
    dragStartX.current = e.clientX;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (dragStartX.current === null) return;
    setDragOffset(e.clientX - dragStartX.current);
  };

  const onPointerUp = () => {
    if (dragStartX.current === null) return;
    if (dragOffset < -48) next();
    else if (dragOffset > 48) prev();
    dragStartX.current = null;
    setDragOffset(0);
  };

  const current = shots[index];
  if (!current) return null;

  return (
    <>
      <button className="hud-close-btn" onClick={onClose} aria-label="Close telescope view">
        <X size={14} />
        <span>Close</span>
      </button>

      <button className="nav-arrow-btn left" onClick={prev} aria-label="Previous telescope capture">
        <ChevronLeft size={20} />
      </button>

      <button className="nav-arrow-btn right" onClick={next} aria-label="Next telescope capture">
        <ChevronRight size={20} />
      </button>

      <div className="telescope-overlay" onClick={onClose}>
        {/* Clean circular, grid-less optical lens aperture (zero crosshairs or grid lines) */}
        <div
          className="telescope-lens-housing"
          onClick={(e) => e.stopPropagation()}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <div className="telescope-lens-aperture">
            <div
              className="telescope-slide"
              style={{ transform: `translateX(${dragOffset * 0.45}px)` }}
            >
              {current.image ? (
                <img src={current.image} alt={current.title} draggable={false} />
              ) : (
                <div className="telescope-blank-sky">
                  <span style={{ fontSize: 12, letterSpacing: '0.18em', textTransform: 'uppercase' }}>
                    {current.title}
                  </span>
                  <span style={{ fontSize: 11, opacity: 0.55 }}>
                    Swipe or use arrows · Add image in gallery.json
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="telescope-caption-bar" onClick={(e) => e.stopPropagation()}>
          <div className="telescope-title">{current.title}</div>
          <div className="telescope-meta">
            {current.coordinates} · {current.focalInfo}
          </div>
          <div className="telescope-dots">
            {shots.map((s, i) => (
              <button
                key={s.id}
                className={`telescope-dot ${i === index ? 'active' : ''}`}
                onClick={() => setIndex(i)}
                aria-label={`View ${s.title}`}
              />
            ))}
          </div>
        </div>
      </div>
    </>
  );
};
