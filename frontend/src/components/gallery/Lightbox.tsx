'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut, RotateCcw, Expand } from 'lucide-react';
import { cn } from '@/lib/utils';

interface LightboxImage {
  id: string;
  imageUrl: string;
  title: string;
  description?: string;
  category?: string;
  style?: string;
  color?: string;
  shape?: string;
}

interface LightboxProps {
  isOpen: boolean;
  onClose: () => void;
  images: LightboxImage[];
  initialIndex: number;
}

const MIN_SCALE = 0.5;
const MAX_SCALE = 5;
const ZOOM_STEP = 0.15;

/**
 * PURPOSE: Full-screen image lightbox modal with keyboard/button navigation for gallery items.
 * PARAMS: props (LightboxProps) - isOpen, onClose, images array, and initialIndex.
 * RETURNS: JSX.Element | null - Lightbox modal when open, or null.
 * SIDE EFFECTS: Registers keydown listeners for Escape, ArrowLeft, and ArrowRight.
 * CALLED BY / CALLS: Used by public gallery page.
 * GOTCHAS: None.
 */
export function Lightbox({ isOpen, onClose, images, initialIndex }: LightboxProps) {
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [scale, setScale] = useState(1);
  const [translate, setTranslate] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const imgRef = useRef<HTMLImageElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const controlsTimeoutRef = useRef<NodeJS.Timeout>();

  const currentImage = images[currentIndex];

  const resetTransform = useCallback(() => {
    setScale(1);
    setTranslate({ x: 0, y: 0 });
  }, []);

  const handleImageLoad = useCallback(() => {
    setIsLoading(false);
    setHasError(false);
    resetTransform();
  }, [resetTransform]);

  const handleImageError = useCallback(() => {
    setIsLoading(false);
    setHasError(true);
  }, []);

  const clampTranslate = useCallback((x: number, y: number) => {
    if (!imgRef.current || !containerRef.current) return { x, y };

    const containerRect = containerRef.current.getBoundingClientRect();
    const imgRect = imgRef.current.getBoundingClientRect();

    const scaledWidth = imgRect.width * scale;
    const scaledHeight = imgRect.height * scale;

    const maxX = Math.max(0, (scaledWidth - containerRect.width) / 2);
    const maxY = Math.max(0, (scaledHeight - containerRect.height) / 2);

    return {
      x: Math.min(maxX, Math.max(-maxX, x)),
      y: Math.min(maxY, Math.max(-maxY, y)),
    };
  }, [scale]);

  const handleWheel = useCallback(
      (e: React.WheelEvent) => {
        if (scale === 1 && (e.deltaX !== 0 || e.deltaY > 0)) return;

        e.preventDefault();
        const zoomFactor = e.deltaY > 0 ? 1 - ZOOM_STEP : 1 + ZOOM_STEP;
        const newScale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale * zoomFactor));

        if (newScale !== scale) {
          const rect = containerRef.current?.getBoundingClientRect();
          if (rect) {
            const mouseX = e.clientX - rect.left - rect.width / 2;
            const mouseY = e.clientY - rect.top - rect.height / 2;
            const scaleRatio = newScale / scale;
            const newTranslate = clampTranslate(
                translate.x * scaleRatio - mouseX * (scaleRatio - 1),
                translate.y * scaleRatio - mouseY * (scaleRatio - 1)
            );
            setTranslate(newTranslate);
          }
          setScale(newScale);
        }
      },
      [scale, translate, clampTranslate]
  );

  const handleMouseDown = useCallback(
      (e: React.MouseEvent) => {
        if (scale <= 1) return;
        e.preventDefault();
        setIsDragging(true);
        setDragStart({ x: e.clientX - translate.x, y: e.clientY - translate.y });
        containerRef.current?.style.setProperty('cursor', 'grabbing');
      },
      [scale, translate]
  );

  const handleMouseMove = useCallback(
      (e: React.MouseEvent) => {
        if (!isDragging || scale <= 1) return;
        const newTranslate = clampTranslate(e.clientX - dragStart.x, e.clientY - dragStart.y);
        setTranslate(newTranslate);
      },
      [isDragging, scale, dragStart, clampTranslate]
  );

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
    containerRef.current?.style.removeProperty('cursor');
  }, []);

  const handleTouchStart = useCallback(
      (e: React.TouchEvent) => {
        if (e.touches.length === 1) {
          const touch = e.touches[0];
          setDragStart({ x: touch.clientX - translate.x, y: touch.clientY - translate.y });
          if (scale > 1) {
            e.preventDefault();
            setIsDragging(true);
          }
        } else if (e.touches.length === 2) {
          setIsDragging(false);
        }
      },
      [scale, translate]
  );

  const handleTouchMove = useCallback(
      (e: React.TouchEvent) => {
        if (e.touches.length === 1 && isDragging && scale > 1) {
          e.preventDefault();
          const touch = e.touches[0];
          const newTranslate = clampTranslate(touch.clientX - dragStart.x, touch.clientY - dragStart.y);
          setTranslate(newTranslate);
        } else if (e.touches.length === 2) {
          e.preventDefault();
          const touch1 = e.touches[0];
          const touch2 = e.touches[1];
          const distance = Math.hypot(touch2.clientX - touch1.clientX, touch2.clientY - touch1.clientY);
          if (!containerRef.current) return;
          containerRef.current.dataset.pinchDistance = distance.toString();
        }
      },
      [isDragging, scale, dragStart, clampTranslate]
  );

  const handleTouchEnd = useCallback(
      (e: React.TouchEvent) => {
        if (e.touches.length === 0) {
          setIsDragging(false);
        }
        if (containerRef.current?.dataset.pinchDistance) {
          delete containerRef.current.dataset.pinchDistance;
        }
      },
      []
  );

  const handleKeyDown = useCallback(
      (e: KeyboardEvent) => {
        if (!isOpen) return;

        switch (e.key) {
          case 'Escape':
            onClose();
            break;
          case 'ArrowLeft':
            e.preventDefault();
            navigate(-1);
            break;
          case 'ArrowRight':
            e.preventDefault();
            navigate(1);
            break;
          case 'ArrowUp':
            if (scale < MAX_SCALE) {
              e.preventDefault();
              zoomIn();
            }
            break;
          case 'ArrowDown':
            if (scale > MIN_SCALE) {
              e.preventDefault();
              zoomOut();
            }
            break;
          case '0':
            e.preventDefault();
            resetTransform();
            break;
          case 'f':
            e.preventDefault();
            toggleFullscreen();
            break;
        }
      },
      [isOpen, onClose, scale]
  );

  useEffect(() => {
    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
      return () => {
        document.removeEventListener('keydown', handleKeyDown);
        document.body.style.overflow = '';
        if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
        if (document.fullscreenElement) document.exitFullscreen();
      };
    }
  }, [isOpen, handleKeyDown]);

  useEffect(() => {
    setCurrentIndex(initialIndex);
    setIsLoading(true);
    setHasError(false);
    resetTransform();
  }, [initialIndex, resetTransform]);

  useEffect(() => {
    if (isOpen && imgRef.current?.complete && imgRef.current.naturalWidth > 0) {
      setIsLoading(false);
    }
  }, [isOpen, currentIndex, currentImage?.imageUrl]);

  const navigate = useCallback(
      (direction: number) => {
        const newIndex = (currentIndex + direction + images.length) % images.length;
        setCurrentIndex(newIndex);
        setIsLoading(true);
        setHasError(false);
      },
      [currentIndex, images.length]
  );

  const zoomIn = useCallback(() => {
    setScale((prev) => Math.min(MAX_SCALE, prev + ZOOM_STEP));
  }, []);

  const zoomOut = useCallback(() => {
    setScale((prev) => Math.max(MIN_SCALE, prev - ZOOM_STEP));
  }, []);

  const rotateImage = useCallback(() => {
    if (imgRef.current) {
      const currentRotation = parseFloat(imgRef.current.dataset.rotation || '0');
      const newRotation = (currentRotation + 90) % 360;
      imgRef.current.dataset.rotation = newRotation.toString();
      imgRef.current.style.transform = `translate(-50%, -50%) scale(${scale}) rotate(${newRotation}deg)`;
    }
  }, [scale]);

  const toggleFullscreen = useCallback(async () => {
    if (!containerRef.current) return;
    try {
      if (!document.fullscreenElement) {
        await containerRef.current.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch (err) {
      console.warn('Fullscreen request failed:', err);
    }
  }, []);

  const handleBackdropClick = useCallback(
      (e: React.MouseEvent) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      },
      [onClose]
  );

  const handleControlsMouseEnter = useCallback(() => {
    if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    setShowControls(true);
  }, []);

  const handleControlsMouseLeave = useCallback(() => {
    controlsTimeoutRef.current = setTimeout(() => setShowControls(false), 2000);
  }, []);

  if (!isOpen) return null;

  const tags = [
    currentImage.category && { label: currentImage.category, color: 'rose' },
    currentImage.style && { label: currentImage.style, color: 'pink' },
    currentImage.color && { label: currentImage.color, color: 'teal' },
    currentImage.shape && { label: currentImage.shape, color: 'orange' },
  ].filter(Boolean) as { label: string; color: string }[];

  return (
      <div
          className={cn(
              'fixed inset-0 z-50 flex items-center justify-center',
              'bg-stone-950/95 backdrop-blur-sm',
              'animate-in fade-in-150 duration-200'
          )}
          onClick={handleBackdropClick}
          onMouseEnter={handleControlsMouseEnter}
          onMouseLeave={handleControlsMouseLeave}
          role="dialog"
          aria-modal="true"
          aria-label={`Image ${currentIndex + 1} of ${images.length}: ${currentImage.title}`}
      >
        <div
            ref={containerRef}
            className="relative w-full h-full max-w-[90vw] max-h-[90vh] flex items-center justify-center"
            onWheel={handleWheel}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
        >
          {isLoading && (
              <div className="absolute inset-0 flex items-center justify-center bg-stone-900/50 z-10">
                <div className="text-center space-y-4">
                  <div className="w-12 h-12 border-4 border-rose-500/30 border-t-rose-500 rounded-full animate-spin mx-auto" />
                  <p className="text-stone-300 text-sm font-medium">Loading image...</p>
                </div>
              </div>
          )}

          {hasError && (
              <div className="absolute inset-0 flex items-center justify-center bg-stone-900/50 z-10">
                <div className="text-center space-y-4 p-6">
                  <div className="w-16 h-16 mx-auto bg-stone-800/50 rounded-full flex items-center justify-center">
                    <RotateCcw className="w-8 h-8 text-stone-400" />
                  </div>
                  <p className="text-stone-300 text-base font-medium">Failed to load image</p>
                  <button
                      onClick={() => {
                        setHasError(false);
                        setIsLoading(true);
                      }}
                      className="px-4 py-2 bg-rose-600 text-white rounded-lg text-sm font-medium hover:bg-rose-500 transition-colors"
                  >
                    Retry
                  </button>
                </div>
              </div>
          )}

          {!hasError && (
              <img
                  ref={imgRef}
                  src={currentImage.imageUrl}
                  alt={currentImage.title}
                  className={cn(
                      'max-w-full max-h-[85vh] object-contain',
                      'transition-transform duration-200 ease-studio',
                      'origin-center',
                      isLoading && 'opacity-0',
                      scale > 1 && 'cursor-grab',
                      isDragging && 'cursor-grabbing',
                      scale <= 1 && 'cursor-zoom-in'
                  )}
                  style={{
                    transform: `translate(-50%, -50%) scale(${scale}) rotate(${imgRef.current?.dataset.rotation || 0}deg)`,
                    left: `calc(50% + ${translate.x}px)`,
                    top: `calc(50% + ${translate.y}px)`,
                    position: 'absolute',
                  }}
                  onLoad={handleImageLoad}
                  onError={handleImageError}
                  draggable={false}
              />
          )}

          {showControls && scale > 1 && (
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-2 bg-stone-900/70 backdrop-blur px-3 py-1.5 rounded-full text-stone-200 text-xs font-medium animate-in fade-in-150">
                <span>Zoom: {Math.round(scale * 100)}%</span>
                <button
                    onClick={resetTransform}
                    className="p-1 hover:bg-stone-700 rounded-full transition-colors"
                    aria-label="Reset zoom"
                    title="Reset (0)"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>
          )}

          {showControls && images.length > 1 && (
              <>
                <button
                    onClick={() => navigate(-1)}
                    className={cn(
                        'absolute left-4 top-1/2 -translate-y-1/2 z-20',
                        'w-12 h-12 rounded-full bg-stone-900/70 backdrop-blur',
                        'flex items-center justify-center text-stone-100',
                        'hover:bg-stone-800/90 hover:scale-105',
                        'transition-all duration-200 ease-studio',
                        'opacity-0 group-hover:opacity-100',
                        'focus:opacity-100 focus:outline-none focus:ring-2 focus:ring-rose-500/50',
                        currentIndex === 0 && 'opacity-30 pointer-events-none'
                    )}
                    onMouseEnter={handleControlsMouseEnter}
                    onMouseLeave={handleControlsMouseLeave}
                    disabled={currentIndex === 0}
                    aria-label="Previous image"
                    aria-disabled={currentIndex === 0}
                >
                  <ChevronLeft className="w-6 h-6 stroke-[1.5]" />
                </button>
                <button
                    onClick={() => navigate(1)}
                    className={cn(
                        'absolute right-4 top-1/2 -translate-y-1/2 z-20',
                        'w-12 h-12 rounded-full bg-stone-900/70 backdrop-blur',
                        'flex items-center justify-center text-stone-100',
                        'hover:bg-stone-800/90 hover:scale-105',
                        'transition-all duration-200 ease-studio',
                        'opacity-0 group-hover:opacity-100',
                        'focus:opacity-100 focus:outline-none focus:ring-2 focus:ring-rose-500/50',
                        currentIndex === images.length - 1 && 'opacity-30 pointer-events-none'
                    )}
                    onMouseEnter={handleControlsMouseEnter}
                    onMouseLeave={handleControlsMouseLeave}
                    disabled={currentIndex === images.length - 1}
                    aria-label="Next image"
                    aria-disabled={currentIndex === images.length - 1}
                >
                  <ChevronRight className="w-6 h-6 stroke-[1.5]" />
                </button>
              </>
          )}

          {/* Always-visible Back button (works on touch devices, no hover/auto-hide dependency) */}
          <button
              type="button"
              onClick={onClose}
              className={cn(
                  'absolute top-4 left-4 z-30',
                  'h-11 pl-3 pr-4 rounded-full bg-stone-900/80 backdrop-blur',
                  'flex items-center gap-1.5 text-stone-100 text-sm font-medium',
                  'hover:bg-stone-800/90 hover:text-rose-300',
                  'transition-colors duration-200',
                  'focus:outline-none focus:ring-2 focus:ring-rose-500/50'
              )}
              aria-label="Back to gallery"
          >
            <ChevronLeft className="w-5 h-5 stroke-[1.75]" />
            <span>Back</span>
          </button>

          <button
              type="button"
              onClick={onClose}
              className={cn(
                  'absolute top-4 right-4 z-30',
                  'w-11 h-11 rounded-full bg-stone-900/80 backdrop-blur',
                  'flex items-center justify-center text-stone-100',
                  'hover:bg-stone-800/90 hover:text-rose-300',
                  'transition-colors duration-200',
                  'focus:outline-none focus:ring-2 focus:ring-rose-500/50'
              )}
              aria-label="Close preview (Esc)"
          >
            <X className="w-6 h-6 stroke-[1.5]" />
          </button>

          {showControls && (
              <div className="absolute top-20 left-4 z-20 flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                <button
                    onClick={zoomIn}
                    disabled={scale >= MAX_SCALE}
                    className={cn(
                        'w-10 h-10 rounded-lg bg-stone-900/70 backdrop-blur',
                        'flex items-center justify-center text-stone-100',
                        'hover:bg-stone-800/90 hover:scale-105',
                        'transition-all duration-200 ease-studio',
                        'focus:outline-none focus:ring-2 focus:ring-rose-500/50',
                        'disabled:opacity-30 disabled:pointer-events-none'
                    )}
                    aria-label="Zoom in (↑)"
                    title="Zoom in (↑)"
                >
                  <ZoomIn className="w-5 h-5" />
                </button>
                <button
                    onClick={zoomOut}
                    disabled={scale <= MIN_SCALE}
                    className={cn(
                        'w-10 h-10 rounded-lg bg-stone-900/70 backdrop-blur',
                        'flex items-center justify-center text-stone-100',
                        'hover:bg-stone-800/90 hover:scale-105',
                        'transition-all duration-200 ease-studio',
                        'focus:outline-none focus:ring-2 focus:ring-rose-500/50',
                        'disabled:opacity-30 disabled:pointer-events-none'
                    )}
                    aria-label="Zoom out (↓)"
                    title="Zoom out (↓)"
                >
                  <ZoomOut className="w-5 h-5" />
                </button>
                <button
                    onClick={rotateImage}
                    className={cn(
                        'w-10 h-10 rounded-lg bg-stone-900/70 backdrop-blur',
                        'flex items-center justify-center text-stone-100',
                        'hover:bg-stone-800/90 hover:scale-105',
                        'transition-all duration-200 ease-studio',
                        'focus:outline-none focus:ring-2 focus:ring-rose-500/50'
                    )}
                    aria-label="Rotate"
                    title="Rotate"
                >
                  <RotateCcw className="w-5 h-5" />
                </button>
                <button
                    onClick={toggleFullscreen}
                    className={cn(
                        'w-10 h-10 rounded-lg bg-stone-900/70 backdrop-blur',
                        'flex items-center justify-center text-stone-100',
                        'hover:bg-stone-800/90 hover:scale-105',
                        'transition-all duration-200 ease-studio',
                        'focus:outline-none focus:ring-2 focus:ring-rose-500/50'
                    )}
                    aria-label={isFullscreen ? 'Exit fullscreen (f)' : 'Enter fullscreen (f)'}
                    title={isFullscreen ? 'Exit fullscreen (f)' : 'Enter fullscreen (f)'}
                >
                  <Expand className="w-5 h-5" />
                </button>
              </div>
          )}

          {showControls && images.length > 1 && (
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                {images.map((_, index) => (
                    <button
                        key={index}
                        onClick={() => setCurrentIndex(index)}
                        className={cn(
                            'w-2.5 h-2.5 rounded-full transition-all duration-200 ease-studio',
                            'focus:outline-none focus:ring-2 focus:ring-rose-500/50 focus:ring-offset-2 focus:ring-offset-stone-950',
                            index === currentIndex
                                ? 'bg-rose-500 w-7 scale-110'
                                : 'bg-stone-500/50 hover:bg-stone-400/70'
                        )}
                        aria-label={`Go to image ${index + 1}`}
                        aria-current={index === currentIndex ? 'true' : 'false'}
                    />
                ))}
              </div>
          )}

          {showControls && (currentImage.title || currentImage.description || tags.length > 0) && (
              <div
                  className="absolute bottom-0 left-0 right-0 z-10 p-4 sm:p-6 bg-gradient-to-t from-stone-950/95 via-stone-950/80 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"
              >
                <div className="max-w-3xl mx-auto">
                  {currentImage.title && (
                      <h3 className="text-lg sm:text-xl font-serif font-medium text-stone-100 mb-1">
                        {currentImage.title}
                      </h3>
                  )}
                  {currentImage.description && (
                      <p className="text-stone-300 text-sm sm:text-base mb-3 leading-relaxed">
                        {currentImage.description}
                      </p>
                  )}
                  {tags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {tags.map((tag, i) => (
                            <span
                                key={i}
                                className={cn(
                                    'px-2.5 py-1 rounded-full text-xs font-medium',
                                    {
                                      'bg-rose-500/20 text-rose-200 border border-rose-500/30': tag.color === 'rose',
                                      'bg-pink-500/20 text-pink-200 border border-pink-500/30': tag.color === 'pink',
                                      'bg-teal-500/20 text-teal-200 border border-teal-500/30': tag.color === 'teal',
                                      'bg-orange-500/20 text-orange-200 border border-orange-500/30': tag.color === 'orange',
                                    }
                                )}
                            >
                      {tag.label}
                    </span>
                        ))}
                      </div>
                  )}
                  <div className="mt-3 text-xs text-stone-500 flex items-center justify-between">
                    <span>Image {currentIndex + 1} of {images.length}</span>
                    <span className="font-mono text-stone-400">{Math.round(scale * 100)}%</span>
                  </div>
                </div>
              </div>
          )}
        </div>

        <div className="sr-only" aria-live="polite">
          {currentImage.title}, {images.length} images total, currently viewing {currentIndex + 1}
        </div>
      </div>
  );
}