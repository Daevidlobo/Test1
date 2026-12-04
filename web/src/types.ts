export interface FavoritePrint {
  id: string;
  orientation: 'portrait' | 'landscape';
  title: string;
  location: string;
  year: string;
  image: string;
}

export interface AlbumPhoto {
  id: string;
  caption: string;
  aspect: 'portrait' | 'landscape';
  image: string;
}

export interface AlbumDay {
  dayNumber: string;
  heading: string;
  journalNote: string;
  photos: AlbumPhoto[];
}

export interface TripAlbum {
  id: string;
  meshName: string;
  title: string;
  subtitle: string;
  dates: string;
  accentColor: string;
  days: AlbumDay[];
}

export interface TelescopeShot {
  id: string;
  title: string;
  coordinates: string;
  focalInfo: string;
  caption: string;
  image: string;
}

export interface CameraHighlight {
  id: string;
  title: string;
  filmSim: string;
  exif: string;
  image: string;
}

export interface GalleryConfig {
  favorites: FavoritePrint[];
  albums: TripAlbum[];
  telescope: TelescopeShot[];
  cameraHighlights: CameraHighlight[];
}

export type ActiveMode =
  | { type: 'room' }
  | { type: 'print'; index: number }
  | { type: 'telescope' }
  | { type: 'book'; albumId: string }
  | { type: 'camera' };

export interface HoverHint {
  label: string;
  sublabel?: string;
  x: number;
  y: number;
}
