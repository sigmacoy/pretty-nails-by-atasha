'use client';

import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Search, Eye, Heart, X, ChevronDown } from 'lucide-react';
import { useQuery, useMutation } from '@/hooks/useApi';
import { galleryApi } from '@/lib/api';
import { GalleryDto, FavoriteResponse } from '@/types';
import { Button } from '@/components/ui';
import { Input } from '@/components/ui/Input';
import { Skeleton } from '@/components/ui/Skeleton';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { Lightbox } from '@/components/gallery/Lightbox';
import { useAuth } from '@/lib/auth';

interface CategoryOption {
  value: string;
  label: string;
}

const GALLERY_CATEGORIES: CategoryOption[] = [
  { value: '', label: 'All designs' },
  { value: 'GEL', label: 'Structured BIAB & Gel' },
  { value: 'EXTENSION', label: 'Soft Gel Extensions' },
  { value: 'PEDICURE', label: 'Luxe Pedicure' },
  { value: 'NAIL_ART', label: 'Bespoke Nail Art' },
];

const STYLE_FILTERS: CategoryOption[] = [
  { value: '', label: 'All styles' },
  { value: 'minimal', label: 'Minimal' },
  { value: 'french', label: 'French' },
  { value: 'chrome', label: 'Chrome' },
  { value: 'marble', label: 'Marble' },
  { value: 'velvet', label: 'Velvet' },
  { value: 'glitter', label: 'Glitter' },
  { value: 'ombre', label: 'Ombre' },
  { value: 'matte', label: 'Matte' },
  { value: 'cat_eye', label: 'Cat Eye' },
  { value: 'aura', label: 'Aura' },
];

const COLOR_FILTERS: CategoryOption[] = [
  { value: '', label: 'All colors' },
  { value: 'red', label: 'Red' },
  { value: 'pink', label: 'Pink' },
  { value: 'nude', label: 'Nude' },
  { value: 'white', label: 'White' },
  { value: 'black', label: 'Black' },
  { value: 'blue', label: 'Blue' },
  { value: 'purple', label: 'Purple' },
  { value: 'green', label: 'Green' },
  { value: 'yellow', label: 'Yellow' },
  { value: 'orange', label: 'Orange' },
  { value: 'brown', label: 'Brown' },
  { value: 'silver', label: 'Silver' },
  { value: 'gold', label: 'Gold' },
];

const SHAPE_FILTERS: CategoryOption[] = [
  { value: '', label: 'All shapes' },
  { value: 'almond', label: 'Almond' },
  { value: 'coffin', label: 'Coffin' },
  { value: 'stiletto', label: 'Stiletto' },
  { value: 'square', label: 'Square' },
  { value: 'round', label: 'Round' },
  { value: 'ballerina', label: 'Ballerina' },
  { value: 'squoval', label: 'Squoval' },
  { value: 'lipstick', label: 'Lipstick' },
];

function formatCategory(category?: string): string {
  if (!category) return '';
  switch (category.toUpperCase()) {
    case 'GEL':
      return 'Structured BIAB & Gel';
    case 'EXTENSION':
      return 'Soft Gel Extension';
    case 'PEDICURE':
      return 'Luxe Pedicure';
    case 'NAIL_ART':
      return 'Bespoke Nail Art';
    case 'CAT-EYE FINISH':
      return 'Cat-Eye Finish';
    case 'BESPOKE ART':
      return 'Bespoke Nail Art';
    case 'STRUCTURED BIAB':
      return 'Structured BIAB';
    case 'GEL OVERLAY':
      return 'Gel Overlay';
    case 'STUDIO CRAFT':
      return 'Studio Craft';
    default:
      return category.charAt(0) + category.slice(1).toLowerCase().replace(/_/g, ' ');
  }
}

function formatFilterValue(value?: string): string {
  if (!value) return '';
  return value.charAt(0).toUpperCase() + value.slice(1).replace(/_/g, ' ');
}

// Curated studio lookbook fallback photography (sample2.jpg to sample7.jpg, omitting hero sample1.jpg)
const localGalleryFallback: GalleryDto[] = [
  {
    id: 'lookbook-1',
    title: 'Magnetic Velvet Cat-Eye in Bronze Shimmer',
    category: 'GEL',
    description: 'Deep multidimensional magnetic velvet shimmer over structured BIAB base with glass apex finish.',
    imageUrl: '/gallery/sample2.jpg',
    isActive: true,
    createdAt: '',
    updatedAt: '',
  },
  {
    id: 'lookbook-2',
    title: 'Tortoiseshell Glass & Noir Minimalist',
    category: 'NAIL_ART',
    description: 'Hand-painted amber tortoiseshell layers accented with delicate noir contours and gold leaf hairline.',
    imageUrl: '/gallery/sample3.jpg',
    isActive: true,
    createdAt: '',
    updatedAt: '',
  },
  {
    id: 'lookbook-3',
    title: 'Burgundy Wave French with Gold Hairline',
    category: 'GEL',
    description: 'Deep Bordeaux negative-space wave french finished with micro gold gilding and reinforced apex.',
    imageUrl: '/gallery/sample4.jpg',
    isActive: true,
    createdAt: '',
    updatedAt: '',
  },
  {
    id: 'lookbook-4',
    title: 'Milky Blush Soft Gel with Glass Cushion Top',
    category: 'EXTENSION',
    description: 'Natural almond sculpted extensions with translucent milky blush gradient and ultra-plump cushion top.',
    imageUrl: '/gallery/sample5.jpg',
    isActive: true,
    createdAt: '',
    updatedAt: '',
  },
  {
    id: 'lookbook-5',
    title: 'Pastel Buttercup & Metallic Foil Accent',
    category: 'NAIL_ART',
    description: 'Subtle spring buttercup monochrome paired with abstract silver foil flakes and satin matte balance.',
    imageUrl: '/gallery/sample6.jpg',
    isActive: true,
    createdAt: '',
    updatedAt: '',
  },
  {
    id: 'lookbook-6',
    title: 'Precision Cuticle Prep & Gold Contour Detail',
    category: 'PEDICURE',
    description: 'Russian dry e-file hygienic care paired with seamless high-shine gel finish and micro-metallic lines.',
    imageUrl: '/gallery/sample7.jpg',
    isActive: true,
    createdAt: '',
    updatedAt: '',
  },
];

/**
 * PURPOSE: Public nail art gallery page with category/style filters and Lightbox image viewer.
 * PARAMS: None.
 * RETURNS: JSX.Element - Gallery page.
 * SIDE EFFECTS: Fetches public gallery items via galleryApi.getPublic(), loads/toggles user favorites, increments view counts, and manages Lightbox state.
 * CALLED BY / CALLS: Calls galleryApi and Lightbox; Next.js route `/gallery`.
 * GOTCHAS: None.
 */
export default function GalleryPage() {
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [style, setStyle] = useState('');
  const [color, setColor] = useState('');
  const [shape, setShape] = useState('');
  const [selectedImage, setSelectedImage] = useState<GalleryDto | null>(null);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [isLoadingFavorites, setIsLoadingFavorites] = useState(false);
  const favoritesLoadedRef = useRef(false);

  // Debounced search with 300ms timing
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  // Load user favorites once when authenticated
  useEffect(() => {
    if (!isAuthenticated || authLoading || favoritesLoadedRef.current) return;

    const loadFavorites = async () => {
      try {
        setIsLoadingFavorites(true);
        const response = await galleryApi.getFavorites();
        if (response.data) {
          setFavoriteIds(response.data);
        }
        favoritesLoadedRef.current = true;
      } catch (error) {
        // Token might be expired, ignore silently
        console.log('Favorites not loaded:', error);
        favoritesLoadedRef.current = true;
      } finally {
        setIsLoadingFavorites(false);
      }
    };
    loadFavorites();
  }, [isAuthenticated, authLoading]);

  const { data: galleryData, isLoading } = useQuery(
    () => galleryApi.getPublic({
      search: debouncedSearch,
      category: category || undefined,
      style: style || undefined,
      color: color || undefined,
      shape: shape || undefined,
    }),
    { enabled: true, deps: [debouncedSearch, category, style, color, shape] }
  );

  // Toggle favorite mutation
  const { mutate: toggleFavorite } = useMutation(
    (galleryId: string) => galleryApi.toggleFavorite(galleryId),
    {
      onSuccess: (response) => {
        if (response.data?.isFavorited) {
          setFavoriteIds((prev) => [...prev, response.data.galleryId]);
          toast.success(response.data.message || 'Added to favorites');
        } else {
          setFavoriteIds((prev) => prev.filter((id) => id !== response.data.galleryId));
          toast.success(response.data.message || 'Removed from favorites');
        }
      },
      onError: (error) => {
        toast.error(error.message || 'Failed to update favorite');
      },
    }
  );

  const handleFavoriteClick = (e: React.MouseEvent, galleryId: string) => {
    e.stopPropagation();
    e.preventDefault();
    toggleFavorite(galleryId);
  };

  // Strict deduplication of lookbook items by imageUrl with curated local fallbacks
  const gallery = useMemo(() => {
    const apiItems = galleryData?.data?.filter((item) => item.isActive) || [];
    const seenUrls = new Set<string>();
    // Exclude hero image to preserve distinct lookbook content
    seenUrls.add('/gallery/sample1.jpg');

    const combined: GalleryDto[] = [];

    // Add API items first
    for (const item of apiItems) {
      if (!item.imageUrl) continue;
      const normalized = item.imageUrl.trim();
      if (!seenUrls.has(normalized)) {
        seenUrls.add(normalized);
        combined.push(item);
      }
    }

    // Add local fallbacks to ensure full visual collection
    for (const fallback of localGalleryFallback) {
      const normalized = fallback.imageUrl.trim();
      if (!seenUrls.has(normalized)) {
        seenUrls.add(normalized);
        combined.push(fallback);
      }
    }

    // Apply client-side search and category filtering
    return combined.filter((item) => {
      const matchesCategory = !category || item.category?.toUpperCase() === category.toUpperCase() ||
        (category === 'NAIL_ART' && (item.category === 'NAIL_ART' || item.category === 'BESPOKE ART')) ||
        (category === 'GEL' && (item.category === 'GEL' || item.category === 'STRUCTURED BIAB' || item.category === 'CAT-EYE FINISH'));

      const matchesStyle = !style || item.style?.toLowerCase() === style.toLowerCase();
      const matchesColor = !color || item.color?.toLowerCase() === color.toLowerCase();
      const matchesShape = !shape || item.shape?.toLowerCase() === shape.toLowerCase();

      const matchesSearch = !debouncedSearch ||
        item.title.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
        (item.description && item.description.toLowerCase().includes(debouncedSearch.toLowerCase()));

      return matchesCategory && matchesStyle && matchesColor && matchesShape && matchesSearch;
    });
  }, [galleryData?.data, category, style, color, shape, debouncedSearch]);

  const hasFilters = Boolean(search || category || style || color || shape);

  const handleClearFilters = () => {
    setSearch('');
    setCategory('');
    setStyle('');
    setColor('');
    setShape('');
    setDebouncedSearch('');
  };

  const renderFilterChips = () => {
    const chips: React.ReactNode[] = [];
    if (category) {
      const cat = GALLERY_CATEGORIES.find((c) => c.value === category);
      chips.push(
        <span key={`cat-${category}`} className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs bg-rose-100/50 text-rose-800 border border-rose-200">
          {cat?.label || category}
          <button onClick={() => setCategory('')} className="hover:text-rose-600:text-rose-400"><X className="w-3 h-3" /></button>
        </span>
      );
    }
    if (style) {
      const s = STYLE_FILTERS.find((c) => c.value === style);
      chips.push(
        <span key={`style-${style}`} className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs bg-blue-100/50 text-blue-800 border border-blue-200">
          Style: {s?.label || style}
          <button onClick={() => setStyle('')} className="hover:text-blue-600:text-blue-400"><X className="w-3 h-3" /></button>
        </span>
      );
    }
    if (color) {
      const c = COLOR_FILTERS.find((f) => f.value === color);
      chips.push(
        <span key={`color-${color}`} className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs bg-purple-100/50 text-purple-800 border border-purple-200">
          Color: {c?.label || color}
          <button onClick={() => setColor('')} className="hover:text-purple-600:text-purple-400"><X className="w-3 h-3" /></button>
        </span>
      );
    }
    if (shape) {
      const s = SHAPE_FILTERS.find((f) => f.value === shape);
      chips.push(
        <span key={`shape-${shape}`} className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs bg-green-100/50 text-green-800 border border-green-200">
          Shape: {s?.label || shape}
          <button onClick={() => setShape('')} className="hover:text-green-600:text-green-400"><X className="w-3 h-3" /></button>
        </span>
      );
    }
    if (search) {
      chips.push(
        <span key={`search-${search}`} className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs bg-stone-100 text-stone-800 border border-stone-200">
          Search: "{search}"
          <button onClick={() => { setSearch(''); setDebouncedSearch(''); }} className="hover:text-stone-600"><X className="w-3 h-3" /></button>
        </span>
      );
    }
    return chips;
  };

  return (
    <div className="w-full flex-1 bg-[#FFF0F3] text-stone-900 py-10 sm:py-14 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
        {/* Header */}
        <div className="mb-12 max-w-3xl mx-auto text-center">
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-serif font-normal tracking-tight text-stone-900 leading-[1.08]">
            Studio Lookbook & Custom Art Archive
          </h1>
          <p className="mt-4 text-sm sm:text-base text-stone-600 max-w-2xl mx-auto font-normal leading-relaxed">
            Browse handcrafted sets, Japanese apex gel architecture, structured BIAB overlays, and bespoke hand-painted artwork by Atasha. Select any design to view details or reserve your appointment.
          </p>
        </div>

        {/* Category Tabs & Search / Attribute Filters */}
        <div className="flex flex-col gap-4 mb-10">
          {/* Category tabs */}
          <div
            className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0 sm:flex-wrap scrollbar-none"
            role="tablist"
            aria-label="Lookbook categories"
          >
            {GALLERY_CATEGORIES.map((cat) => {
              const isActive = category === cat.value;
              return (
                <button
                  key={cat.value}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setCategory(cat.value)}
                  className={cn(
                    'inline-flex items-center px-4 sm:px-5 py-2 sm:py-2.5 text-xs sm:text-sm rounded-full transition-all duration-200 whitespace-nowrap border select-none',
                    isActive
                      ? 'bg-rose-900 text-white font-medium border-rose-900 shadow-xs'
                      : 'bg-white/80 text-stone-700 hover:bg-rose-50 border-rose-200/80 font-normal'
                  )}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          {/* Search + Style, Color, Shape Filters */}
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 pt-4 border-t border-rose-200/60">
            {/* Search input */}
            <div className="relative flex-1 md:max-w-sm">
              <label htmlFor="gallery-search-input" className="sr-only">
                Search lookbook designs
              </label>
              <Search
                className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400 pointer-events-none"
                strokeWidth={1.5}
              />
              <Input
                id="gallery-search-input"
                aria-label="Search lookbook designs"
                placeholder="Search lookbook designs..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10 h-10 text-xs sm:text-sm bg-white/90 border border-rose-200/80 rounded-full focus:outline-none focus:ring-1 focus:ring-rose-800/30 focus:border-rose-800/40"
              />
            </div>

            {/* Style, Color, Shape Filter Dropdowns */}
            <div className="flex flex-wrap items-center gap-2">
              {[
                { value: style, setter: setStyle, options: STYLE_FILTERS, label: 'Filter by style' },
                { value: color, setter: setColor, options: COLOR_FILTERS, label: 'Filter by color' },
                { value: shape, setter: setShape, options: SHAPE_FILTERS, label: 'Filter by shape' },
              ].map(({ value, setter, options, label }) => (
                <div key={label} className="relative flex-1 sm:flex-initial min-w-[130px]">
                  <select
                    value={value}
                    onChange={(e) => setter(e.target.value)}
                    className={cn(
                      'w-full h-10 pl-4 pr-9 text-xs sm:text-sm rounded-full border appearance-none cursor-pointer transition-colors focus:outline-none focus:ring-1 focus:ring-rose-800/30 focus:border-rose-800/40',
                      value
                        ? 'bg-rose-50/90 border-rose-300 text-rose-900 font-medium'
                        : 'bg-white/90 border-rose-200/80 text-stone-700 hover:bg-rose-50/50'
                    )}
                    aria-label={label}
                  >
                    {options.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-stone-400"
                    strokeWidth={1.75}
                  />
                </div>
              ))}

              {hasFilters && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleClearFilters}
                  className="h-10 px-4 text-xs text-stone-600 hover:text-stone-900 hover:bg-rose-50 rounded-full shrink-0 border border-rose-200/80 bg-white/80"
                  title="Clear all filters"
                >
                  <span>Reset</span>
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Active Filter Chips */}
        {hasFilters && (
          <div className="flex flex-wrap items-center gap-2 mb-6 p-3 rounded-xl bg-white/60 border border-rose-200/50">
            <span className="text-xs font-medium text-stone-600 mr-2">Active filters:</span>
            {renderFilterChips()}
          </div>
        )}

        {/* Gallery Grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="aspect-[4/5] rounded-2xl overflow-hidden bg-rose-100/40 border border-rose-200/80"
              >
                <Skeleton className="h-full w-full bg-rose-200/30" />
              </div>
            ))}
          </div>
        ) : gallery.length === 0 ? (
          <div className="text-center py-16 px-6 rounded-2xl border border-rose-200/80 bg-white/80 shadow-card max-w-md mx-auto my-12">
            <h2 className="text-2xl font-serif font-normal text-stone-900 mb-2">
              No lookbook entries found in this category
            </h2>
            <p className="text-xs sm:text-sm text-stone-600 max-w-sm mx-auto mb-6 font-sans leading-relaxed">
              {hasFilters
                ? 'No studio finishes match your current search or category filter. Reset filters to view all archive sets.'
                : 'No studio lookbook finishes are published currently.'}
            </p>
            {hasFilters && (
              <button
                type="button"
                className="inline-flex items-center justify-center px-6 py-2.5 rounded-full bg-rose-900 hover:bg-rose-950 text-white text-xs font-sans font-medium transition-colors"
                onClick={handleClearFilters}
              >
                Reset Filter Settings
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 sm:gap-8">
            {gallery.map((item: GalleryDto, index: number) => (
              <GalleryItem
                key={item.id}
                item={item}
                onClick={() => {
                  setLightboxIndex(index);
                  setSelectedImage(item);
                  // Track gallery view when Lightbox opens
                  galleryApi.incrementViewCount(item.id).catch(() => {});
                }}
                isFavorited={favoriteIds.includes(item.id)}
                onFavoriteClick={handleFavoriteClick}
              />
            ))}
          </div>
        )}

        {/* Lightbox */}
        <Lightbox
          isOpen={!!selectedImage}
          onClose={() => setSelectedImage(null)}
          images={gallery.map(item => ({
            id: item.id,
            imageUrl: item.imageUrl,
            title: item.title,
            description: item.description,
            category: item.category,
            style: item.style,
            color: item.color,
            shape: item.shape,
          }))}
          initialIndex={lightboxIndex}
        />
      </div>
    </div>
  );
}

interface GalleryItemProps {
  item: GalleryDto;
  onClick: () => void;
  isFavorited?: boolean;
  onFavoriteClick?: (e: React.MouseEvent, galleryId: string) => void;
}

function GalleryItem({ item, onClick, isFavorited = false, onFavoriteClick }: GalleryItemProps) {
  const router = useRouter();

  const handleSelectDesign = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    const params = new URLSearchParams({ design: item.title });
    if (item.category) params.set('category', item.category);
    router.push(`/booking?${params.toString()}`);
  };

  return (
    <div
      onClick={onClick}
      className="group relative aspect-[4/5] rounded-2xl overflow-hidden cursor-pointer bg-white border border-rose-200/80 shadow-card hover:shadow-[0_8px_28px_-6px_rgba(244,114,182,0.22)] transition-all duration-300"
    >
      {/* Photography Hero Moment */}
      <img
        src={item.imageUrl}
        alt={item.title}
        className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
        loading="lazy"
      />

      {/* Quiet Dark Scrim Overlay */}
      <div className="absolute inset-0 bg-gradient-to-t from-stone-950/90 via-stone-950/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 p-5 flex flex-col justify-between text-left">
        {/* Top Header inside Overlay */}
        <div className="flex items-center justify-between gap-2">
          {item.category ? (
            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-[0.18em] text-rose-200 bg-stone-900/80 border border-rose-900/60">
              {formatCategory(item.category)}
            </span>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-1.5">
            {/* Favorite Heart Button */}
            {onFavoriteClick && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  onFavoriteClick(e, item.id);
                }}
                className={cn(
                  'p-2 rounded-full bg-stone-900/80 hover:bg-rose-950 border border-rose-900/60 transition-all duration-150',
                  isFavorited
                    ? 'text-rose-400'
                    : 'text-rose-100 hover:text-rose-400'
                )}
                aria-label={isFavorited ? 'Remove from favorites' : 'Add to favorites'}
                aria-pressed={isFavorited}
              >
                <Heart className="w-5 h-5 stroke-[1.5]" fill={isFavorited ? 'currentColor' : 'none'} />
              </button>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClick();
              }}
              className="p-2 rounded-full bg-stone-900/80 hover:bg-rose-950 text-rose-100 border border-rose-900/60 transition-colors duration-150"
              aria-label="View design preview"
            >
              <Eye className="w-4 h-4" strokeWidth={1.5} />
            </button>
          </div>
        </div>

        {/* Bottom Details & Direct Book Action */}
        <div>
          <h3 className="font-serif font-medium text-white text-base sm:text-lg line-clamp-1">
            {item.title}
          </h3>
          {item.description && (
            <p className="mt-1 text-xs text-rose-100/80 line-clamp-2 font-normal leading-relaxed">
              {item.description}
            </p>
          )}

          <button
            type="button"
            onClick={handleSelectDesign}
            className="mt-3.5 inline-flex items-center justify-center w-full h-11 px-4 rounded-full bg-rose-900 hover:bg-rose-950 text-white text-xs font-medium transition-colors duration-150 border border-rose-800/80 shadow-xs"
          >
            <span>Select Design</span>
          </button>
        </div>
      </div>
    </div>
  );
}
