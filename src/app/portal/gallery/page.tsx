'use client';
import { useEffect, useState } from 'react';
import Image from 'next/image';

interface Album { id: string; title: string; eventDate: string; _count: { media: number } }
interface ImageItem { id: string; title: string; streamUrl: string; album?: { title: string; eventDate: string } }

export default function GalleryPage() {
  const [albums, setAlbums] = useState<Album[]>([]);
  const [images, setImages] = useState<ImageItem[]>([]);
  const [selectedAlbum, setSelectedAlbum] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    const url = selectedAlbum ? `/api/member/gallery?albumId=${selectedAlbum}` : '/api/member/gallery';
    fetch(url)
      .then(r => r.json())
      .then(d => { setAlbums(d.albums || []); setImages(d.images || []); })
      .finally(() => setLoading(false));
  }, [selectedAlbum]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-serif font-bold text-brand-900">🖼️ Photo Gallery</h1>

      {/* Album filter */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setSelectedAlbum(null)}
          className={`px-4 py-1.5 rounded-full text-sm font-medium transition-all ${!selectedAlbum ? 'bg-brand-700 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:border-brand-300'}`}
        >All Albums</button>
        {albums.map(a => (
          <button
            key={a.id}
            onClick={() => setSelectedAlbum(a.id)}
            className={`px-4 py-1.5 rounded-full text-sm font-medium transition-all ${selectedAlbum === a.id ? 'bg-brand-700 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:border-brand-300'}`}
          >{a.title} ({a._count.media})</button>
        ))}
      </div>

      {loading && <p className="text-gray-400 text-sm">Loading photos…</p>}
      {!loading && images.length === 0 && (
        <div className="card text-center py-16 text-gray-400">No photos in this album yet.</div>
      )}

      {/* Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
        {images.map(img => (
          <button
            key={img.id}
            onClick={() => setLightbox(img.streamUrl)}
            className="group relative aspect-square rounded-xl overflow-hidden bg-brand-100 focus:outline-none focus:ring-2 focus:ring-brand-500"
            aria-label={img.title}
          >
            <Image
              src={img.streamUrl}
              alt={img.title}
              fill
              className="object-cover transition-transform duration-300 group-hover:scale-105"
              unoptimized
            />
            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-all" />
          </button>
        ))}
      </div>

      {/* Lightbox */}
      {lightbox && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
          onClick={() => setLightbox(null)}
        >
          <button
            onClick={() => setLightbox(null)}
            className="absolute top-4 right-4 text-white/70 hover:text-white text-3xl font-bold"
            aria-label="Close"
          >✕</button>
          <div onClick={e => e.stopPropagation()} className="relative max-w-4xl max-h-[85vh]">
            <Image
              src={lightbox}
              alt="Full size"
              width={1200}
              height={800}
              className="object-contain max-h-[85vh] rounded-xl"
              unoptimized
            />
          </div>
        </div>
      )}
    </div>
  );
}
