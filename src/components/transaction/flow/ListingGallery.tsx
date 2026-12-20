// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 PropXchain Ltd

import { useState } from 'react';
import { Camera, ChevronLeft, ChevronRight, Home } from 'lucide-react';

import { cn } from '@/lib/utils';

import type { ReactElement } from 'react';
import type { ListingImage } from '@/types/listing.types';

type GalleryView = 'photos' | 'floorplan';

const THUMBNAIL_LIMIT = 5;

const ARROW_CLASS =
  'absolute top-1/2 z-20 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/30 bg-black/50 text-white backdrop-blur-lg transition-transform hover:scale-110 motion-reduce:hover:scale-100';

function hideBrokenImage(event: React.SyntheticEvent<HTMLImageElement>): void {
  event.currentTarget.style.display = 'none';
}

interface ListingGalleryProps {
  images: ListingImage[];
  floorplanUrl: string | null;
  address: string;
  isCompact?: boolean;
}

interface PhotoHeroProps {
  images: ListingImage[];
  activeImage: number;
  address: string;
  onStep: (delta: number) => void;
}

function PhotoHero({ images, activeImage, address, onStep }: PhotoHeroProps): ReactElement {
  const heroImage = images[activeImage]?.url;
  return (
    <>
      {heroImage ? (
        <img
          key={heroImage}
          src={heroImage}
          alt={address}
          className="absolute inset-0 z-10 h-full w-full animate-in fade-in object-cover duration-500 motion-reduce:animate-none"
          onError={hideBrokenImage}
        />
      ) : (
        <Home className="relative z-10 h-16 w-16 text-gray-400 drop-shadow-lg dark:text-slate-500" aria-hidden />
      )}
      {images.length > 1 && (
        <>
          <button type="button" aria-label="Previous photo" onClick={() => onStep(-1)} className={cn(ARROW_CLASS, 'left-2')}>
            <ChevronLeft className="h-5 w-5" aria-hidden />
          </button>
          <button type="button" aria-label="Next photo" onClick={() => onStep(1)} className={cn(ARROW_CLASS, 'right-2')}>
            <ChevronRight className="h-5 w-5" aria-hidden />
          </button>
        </>
      )}
      {images.length > 0 && (
        <span className="absolute bottom-2.5 right-3 z-20 inline-flex items-center gap-1 rounded-lg bg-black/60 px-2.5 py-1 text-[10px] font-semibold text-slate-200 backdrop-blur-lg">
          <Camera className="h-3 w-3" aria-hidden /> {activeImage + 1} / {images.length}
        </span>
      )}
    </>
  );
}

interface ThumbnailRowProps {
  images: ListingImage[];
  activeImage: number;
  onPick: (index: number) => void;
  isCompact: boolean;
}

function ThumbnailRow({ images, activeImage, onPick, isCompact }: ThumbnailRowProps): ReactElement {
  const thumbnails = images.slice(0, THUMBNAIL_LIMIT);
  const extraCount = Math.max(images.length - THUMBNAIL_LIMIT, 0);
  return (
    <div className={cn('flex gap-1', isCompact ? 'mb-0' : 'mb-4')}>
      {thumbnails.map((image, index) => (
        <button
          key={`${index}-${image.url}`}
          type="button"
          aria-label={`Show photo ${index + 1}`}
          aria-current={index === activeImage}
          onClick={() => onPick(index)}
          className={cn(
            'flex-1 cursor-pointer overflow-hidden rounded-[10px] border transition-colors',
            isCompact ? 'h-9' : 'h-12 lg:h-14',
            index === activeImage
              ? 'border-teal-500/40 bg-teal-50 dark:bg-slate-700/10'
              : 'border-gray-200 bg-gray-50 hover:border-gray-300 dark:border-slate-700/10 dark:bg-slate-700/5 dark:hover:border-slate-600/20',
          )}
        >
          <img src={image.url} alt={image.caption || `Image ${index + 1}`} className="h-full w-full object-cover" onError={hideBrokenImage} />
        </button>
      ))}
      {extraCount > 0 && (
        <div className="flex h-12 flex-1 items-center justify-center rounded-[10px] border border-gray-200 bg-gray-50 text-xs font-semibold text-gray-500 dark:border-slate-700/8 dark:bg-slate-700/5 dark:text-slate-500 lg:h-14">
          +{extraCount}
        </div>
      )}
    </div>
  );
}

interface ViewSwitchProps {
  view: GalleryView;
  onChange: (view: GalleryView) => void;
}

const VIEW_LABELS: Record<GalleryView, string> = { photos: 'Photos', floorplan: 'Floor plan' };

function ViewSwitch({ view, onChange }: ViewSwitchProps): ReactElement {
  return (
    <div role="group" aria-label="Property pictures" className="mb-2 flex gap-1.5">
      {(Object.keys(VIEW_LABELS) as GalleryView[]).map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={option === view}
          onClick={() => onChange(option)}
          className={cn(
            'min-h-11 flex-1 rounded-full border px-3 text-xs font-semibold transition-colors',
            option === view
              ? 'border-transparent bg-teal-600 text-white dark:bg-teal-400 dark:text-slate-900'
              : 'border-gray-200 text-gray-600 hover:bg-teal-500/5 dark:border-slate-700/40 dark:text-slate-300',
          )}
        >
          {VIEW_LABELS[option]}
        </button>
      ))}
    </div>
  );
}

export function ListingGallery({ images, floorplanUrl, address, isCompact = false }: ListingGalleryProps): ReactElement {
  const [chosenImage, setActiveImage] = useState(0);
  const [view, setView] = useState<GalleryView>('photos');
  const activeImage = Math.min(chosenImage, Math.max(images.length - 1, 0));
  const isShowingPlan = view === 'floorplan' && !!floorplanUrl;
  const step = (delta: number): void => setActiveImage((activeImage + delta + images.length) % images.length);

  return (
    <>
      {floorplanUrl && <ViewSwitch view={view} onChange={setView} />}
      <div className={cn('relative mb-2 flex w-full items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-gray-100 to-gray-200 dark:from-[#131a2e] dark:to-[#0f1628]', isCompact ? 'h-32 lg:h-40' : 'h-48 lg:h-64')}>
        {isShowingPlan ? (
          <img src={floorplanUrl} alt={`Floor plan of ${address}`} className="absolute inset-0 z-10 h-full w-full bg-white object-contain" onError={hideBrokenImage} />
        ) : (
          <PhotoHero images={images} activeImage={activeImage} address={address} onStep={step} />
        )}
      </div>
      {!isShowingPlan && images.length > 1 && <ThumbnailRow images={images} activeImage={activeImage} onPick={setActiveImage} isCompact={isCompact} />}
    </>
  );
}
