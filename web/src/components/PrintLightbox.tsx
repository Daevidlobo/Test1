import React, { useEffect } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { FavoritePrint } from '../types';

interface PrintLightboxProps {
  prints: FavoritePrint[];
  activeIndex: number;
  onChangeIndex: (index: number) => void;
  onClose: () => void;
}

export const PrintLightbox: React.FC<PrintLightboxProps> = ({
  prints,
  activeIndex,
  onChangeIndex,
  onClose,
}) => {
  const current = prints[activeIndex];

  const handlePrev = () => {
    onChangeIndex((activeIndex - 1 + prints.length) % prints.length);
  };

  const handleNext = () => {
    onChangeIndex((activeIndex + 1) % prints.length);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') handlePrev();
      if (e.key === 'ArrowRight') handleNext();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIndex, prints.length]);

  if (!current) return null;

  return (
    <>
      <button className="hud-close-btn" onClick={onClose} aria-label="Return print to wall">
        <X size={14} />
        <span>Close</span>
      </button>

      <button className="nav-arrow-btn left" onClick={handlePrev} aria-label="Previous print">
        <ChevronLeft size={20} />
      </button>

      <button className="nav-arrow-btn right" onClick={handleNext} aria-label="Next print">
        <ChevronRight size={20} />
      </button>

      <div className="print-overlay" onClick={onClose}>
        <div className="print-card-frame" onClick={(e) => e.stopPropagation()}>
          <div className={`print-image-slot ${current.orientation}`}>
            {current.image ? (
              <img src={current.image} alt={current.title} />
            ) : (
              <div className="blank-slot-mark">
                <span>{current.title}</span>
                <span style={{ opacity: 0.65, fontSize: 10 }}>
                  Set image path in src/data/gallery.json
                </span>
              </div>
            )}
          </div>

          <div className="print-meta-row">
            <span className="print-meta-title">{current.title}</span>
            <span className="print-meta-sub">
              {current.location} · {activeIndex + 1} / {prints.length}
            </span>
          </div>
        </div>
      </div>
    </>
  );
};
