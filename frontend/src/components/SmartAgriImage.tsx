import { useEffect, useState } from 'react';
import { Sprout } from 'lucide-react';
import { apiRequest } from '../services/api';

interface ImagePayload {
  url: string | null;
  localFallbackUrl?: string;
  source: string;
  isLiveImage: boolean;
  fetchedAt?: string;
}

const LOCAL_CROPS = [
  'onion',
  'tomato',
  'potato',
  'wheat',
  'rice',
  'soybean',
  'cotton',
  'maize',
  'grapes',
  'pomegranate',
  'banana',
  'chilli'
];

function getLocalCropUrl(query: string): string {
  const q = query.trim().toLowerCase();
  for (const crop of LOCAL_CROPS) {
    if (q.includes(crop)) return `/images/crops/${crop}.svg`;
  }
  if (q.includes('paddy')) return '/images/crops/rice.svg';
  if (q.includes('corn')) return '/images/crops/maize.svg';
  if (q.includes('chili')) return '/images/crops/chilli.svg';
  return '/images/crops/default-crop.svg';
}

const clientImageCache = new Map<string, ImagePayload>();

export function SmartAgriImage({
  query,
  alt,
  className = 'h-40 w-full',
  showSource = false
}: {
  query: string;
  alt: string;
  className?: string;
  showSource?: boolean;
}) {
  const normalized = query.trim().toLowerCase();
  const localDefault = getLocalCropUrl(query);

  const [imgData, setImgData] = useState<ImagePayload | null>(
    () => clientImageCache.get(normalized) || null
  );
  const [loading, setLoading] = useState(!clientImageCache.has(normalized));
  const [srcStage, setSrcStage] = useState<'primary' | 'local' | 'icon'>('primary');

  useEffect(() => {
    let active = true;
    const cached = clientImageCache.get(normalized);
    if (cached) {
      setImgData(cached);
      setLoading(false);
      setSrcStage('primary');
      return;
    }

    setLoading(true);
    apiRequest<ImagePayload>(`/images/search?q=${encodeURIComponent(query)}`)
      .then((res) => {
        if (!active) return;
        clientImageCache.set(normalized, res);
        setImgData(res);
        setSrcStage('primary');
      })
      .catch(() => {
        if (!active) return;
        setSrcStage('local');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [query, normalized]);

  const activeSrc =
    srcStage === 'primary'
      ? imgData?.url || imgData?.localFallbackUrl || localDefault
      : localDefault;

  const handleImgError = () => {
    if (srcStage === 'primary' && activeSrc !== localDefault) {
      setSrcStage('local');
    } else {
      setSrcStage('icon');
    }
  };

  return (
    <div className={`group relative overflow-hidden bg-[#E3E9DC]/60 ${className}`}>
      {loading && (
        <div
          aria-hidden="true"
          className="absolute inset-0 animate-pulse bg-[#E3E9DC]"
        />
      )}

      {srcStage !== 'icon' ? (
        <img
          src={activeSrc}
          alt={alt}
          loading="lazy"
          onError={handleImgError}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
      ) : (
        <div
          role="img"
          aria-label={alt}
          className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#123D2B] to-[#23834B] p-2 text-white"
        >
          <Sprout className="h-6 w-6 text-[#F4B942]" aria-hidden="true" />
        </div>
      )}

      {showSource && imgData?.isLiveImage && srcStage === 'primary' && (
        <span className="absolute bottom-1.5 right-1.5 rounded bg-black/65 px-2 py-0.5 text-[10px] text-white backdrop-blur-sm">
          {imgData.source}
        </span>
      )}
    </div>
  );
}
