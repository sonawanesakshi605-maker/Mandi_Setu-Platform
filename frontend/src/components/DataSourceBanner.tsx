import { CheckCircle2, Info, AlertTriangle, RefreshCw } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export function DataSourceBanner({
  dataMode,
  isLive = false,
  liveStatus,
  connectionStatus,
  cached = false,
  retryAfterSeconds,
  sourceLabel,
  lastUpdated,
  fallbackReason,
  onRefresh
}: {
  dataMode?: string;
  isLive?: boolean;
  liveStatus?: string;
  connectionStatus?: string;
  cached?: boolean;
  retryAfterSeconds?: number;
  sourceLabel?: string;
  lastUpdated?: string;
  fallbackReason?: string;
  onRefresh?: () => void;
}) {
  const { t } = useLanguage();
  const verifiedLive = (liveStatus === 'LIVE_CONNECTED' || dataMode === 'live') && isLive === true;
  const isError = liveStatus === 'API_ERROR';

  return (
    <div
      role="status"
      className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
        verifiedLive
          ? 'border-[#218653]/30 bg-[#218653]/10 text-[#123D2B]'
          : isError
          ? 'border-[#D64545]/40 bg-[#D64545]/10 text-[#18251C]'
          : 'border-[#F4B942]/60 bg-[#F4B942]/15 text-[#18251C]'
      }`}
    >
      <div className="flex items-start gap-3">
        {verifiedLive ? (
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#218653]" aria-hidden="true" />
        ) : isError ? (
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#D64545]" aria-hidden="true" />
        ) : (
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-[#9A6B00]" aria-hidden="true" />
        )}
        <div>
          <div className="flex flex-wrap items-center gap-2">
            {verifiedLive ? (
              <span className="rounded-full bg-[#218653] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white">
                LIVE CONNECTED
              </span>
            ) : isError ? (
              <span className="rounded-full bg-[#D64545] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white">
                API ERROR
              </span>
            ) : (
              <span className="rounded-full bg-[#9A6B00]/15 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-[#9A6B00]">
                REFERENCE DATA
              </span>
            )}
            {cached && (
              <span className="rounded-full bg-[#123D2B]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#123D2B]">
                Cached Data
              </span>
            )}
            <p className="font-semibold">{verifiedLive ? t('liveBanner') : t('demoBanner')}</p>
          </div>
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-[#657367]">
            {connectionStatus && <span>Connection: {connectionStatus}</span>}
            {sourceLabel && <span>Source: {sourceLabel}</span>}
            {lastUpdated && (
              <span>Last Updated: {new Date(lastUpdated).toLocaleString('en-IN')}</span>
            )}
            {retryAfterSeconds ? <span>Retry Status: Cooldown {retryAfterSeconds}s</span> : null}
            {!verifiedLive && fallbackReason && <span>Info: {fallbackReason}</span>}
          </div>
        </div>
      </div>

      {onRefresh && (
        <button
          type="button"
          onClick={onRefresh}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#CED8C5] bg-white px-3 py-1.5 text-xs font-semibold text-[#123D2B] hover:bg-[#F5F7F1]"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Refresh Prices
        </button>
      )}
    </div>
  );
}
