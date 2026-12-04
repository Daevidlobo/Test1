import React, { useEffect, useState } from 'react';
import { ArrowLeft, X } from 'lucide-react';
import { AlbumPhoto, TripAlbum } from '../types';

interface EditorialAlbumOverlayProps {
  album: TripAlbum;
  onBack: () => void;
}

export const EditorialAlbumOverlay: React.FC<EditorialAlbumOverlayProps> = ({
  album,
  onBack,
}) => {
  const [lightboxPhoto, setLightboxPhoto] = useState<AlbumPhoto | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (lightboxPhoto) setLightboxPhoto(null);
        else onBack();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxPhoto, onBack]);

  return (
    <div className="album-overlay">
      <div className="album-topbar">
        <button className="album-back-btn" onClick={onBack}>
          <ArrowLeft size={15} />
          <span>Back to Room</span>
        </button>

        <span
          style={{
            fontSize: 11,
            letterSpacing: '0.2em',
            textTransform: 'uppercase',
            color: '#6c645a',
          }}
        >
          {album.dates} · {album.title}
        </span>
      </div>

      <div className="album-container">
        <header className="album-hero">
          <div className="album-volume">{album.dates}</div>
          <h1 className="album-title">{album.title}</h1>
          <p className="album-subtitle">{album.subtitle}</p>
        </header>

        {album.days.map((day) => (
          <section key={day.dayNumber} className="album-day-section">
            <div className="album-day-header">
              <div className="album-day-num">{day.dayNumber}</div>
              <div>
                <h2 className="album-day-heading">{day.heading}</h2>
                <p className="album-day-note">{day.journalNote}</p>
              </div>
            </div>

            <div className="album-masonry-grid">
              {day.photos.map((photo) => (
                <article
                  key={photo.id}
                  className="album-photo-card"
                  onClick={() => setLightboxPhoto(photo)}
                >
                  <div className={`album-photo-frame ${photo.aspect}`}>
                    {photo.image ? (
                      <img src={photo.image} alt={photo.caption} loading="lazy" />
                    ) : (
                      <div className="blank-slot-mark">
                        <span>{photo.id.toUpperCase()}</span>
                        <span style={{ fontSize: 10, opacity: 0.65 }}>Blank placeholder</span>
                      </div>
                    )}
                  </div>
                  <p className="album-photo-caption">{photo.caption}</p>
                </article>
              ))}
            </div>
          </section>
        ))}
      </div>

      {lightboxPhoto && (
        <div className="album-lightbox" onClick={() => setLightboxPhoto(null)}>
          <button
            className="hud-close-btn"
            onClick={() => setLightboxPhoto(null)}
            aria-label="Close photo lightbox"
          >
            <X size={14} />
            <span>Close</span>
          </button>

          <div
            className="print-card-frame"
            style={{ maxWidth: 'min(82vw, 900px)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={`print-image-slot ${lightboxPhoto.aspect}`}>
              {lightboxPhoto.image ? (
                <img src={lightboxPhoto.image} alt={lightboxPhoto.caption} />
              ) : (
                <div className="blank-slot-mark">
                  <span>{lightboxPhoto.caption}</span>
                  <span style={{ fontSize: 10, opacity: 0.65 }}>
                    Add photo URL in src/data/gallery.json
                  </span>
                </div>
              )}
            </div>
            <div className="print-meta-row">
              <span className="print-meta-title">{lightboxPhoto.caption}</span>
              <span className="print-meta-sub">{album.title}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
