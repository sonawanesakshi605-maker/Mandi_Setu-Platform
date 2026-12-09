import { useEffect, useState } from 'react';
import { Search, RefreshCw, MapPin, Navigation } from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar
} from 'recharts';
import { apiRequest } from '../services/api';
import { DataSourceBanner } from '../components/DataSourceBanner';
import { SmartAgriImage } from '../components/SmartAgriImage';

interface PriceRow {
  id: number | string;
  commodity: string;
  market: string;
  state: string;
  district: string;
  variety: string;
  grade: string;
  min_price: number;
  max_price: number;
  modal_price: number;
  unit: string;
  currency: string;
  source: string;
  data_mode: 'live' | 'demo';
  price_date: string;
  arrival_date?: string;
  last_updated: string;
}

interface HistoryPoint {
  price_date: string;
  modal_price: number;
  market: string;
}

interface NearbyMarket {
  id: number;
  name: string;
  state: string;
  district: string;
  distanceKm: number;
  drivingDistanceText?: string;
  drivingDurationText?: string;
  directionsUrl: string;
}

export function MarketIntelligencePage() {
  const [search, setSearch] = useState('');
  const [commodity, setCommodity] = useState('');
  const [stateFilter, setStateFilter] = useState('');
  const [districtFilter, setDistrictFilter] = useState('');
  const [grade, setGrade] = useState('');
  const [arrivalDate, setArrivalDate] = useState('');
  const [days, setDays] = useState(14);
  const [offset, setOffset] = useState(0);
  const [total, setTotal] = useState(0);
  const limit = 10;

  const [commodities, setCommodities] = useState<string[]>([]);
  const [states, setStates] = useState<string[]>([]);
  const [districts, setDistricts] = useState<string[]>([]);
  const [records, setRecords] = useState<PriceRow[]>([]);
  const [history, setHistory] = useState<HistoryPoint[]>([]);
  const [dataMode, setDataMode] = useState<'live' | 'fallback'>('fallback');
  const [isLive, setIsLive] = useState(false);
  const [liveStatus, setLiveStatus] = useState<'LIVE_CONNECTED' | 'FALLBACK_MODE' | 'API_ERROR'>('FALLBACK_MODE');
  const [connectionStatus, setConnectionStatus] = useState('');
  const [cached, setCached] = useState(false);
  const [retryAfterSeconds, setRetryAfterSeconds] = useState<number | undefined>(undefined);
  const [sourceLabel, setSourceLabel] = useState('');
  const [lastUpdated, setLastUpdated] = useState('');
  const [fallbackReason, setFallbackReason] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [staleNotice, setStaleNotice] = useState('');
  const [nearbyMarkets, setNearbyMarkets] = useState<NearbyMarket[]>([]);

  useEffect(() => {
    apiRequest<{ commodities: { name: string }[]; states: string[]; districts: string[] }>('/markets/meta')
      .then((meta) => {
        setCommodities(meta.commodities.map((c) => c.name));
        setStates(meta.states);
        setDistricts(meta.districts);
      })
      .catch(() => {});

    apiRequest<{ markets: NearbyMarket[] }>('/markets/nearby')
      .then((res) => setNearbyMarkets(res.markets))
      .catch(() => {});
  }, []);

  const detectLocation = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        apiRequest<{ markets: NearbyMarket[] }>(
          `/markets/nearby?lat=${pos.coords.latitude}&lon=${pos.coords.longitude}`
        )
          .then((res) => setNearbyMarkets(res.markets))
          .catch(() => {});
      },
      () => {}
    );
  };

  const loadPrices = async (forceRefresh = false) => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (commodity) params.set('commodity', commodity);
      if (stateFilter) params.set('state', stateFilter);
      if (districtFilter) params.set('district', districtFilter);
      if (grade) params.set('grade', grade);
      if (arrivalDate) params.set('arrivalDate', arrivalDate);
      params.set('limit', String(limit));
      params.set('offset', String(offset));
      if (forceRefresh) params.set('forceRefresh', 'true');

      const [priceRes, histRes] = await Promise.all([
        apiRequest<{
          dataMode: 'live' | 'fallback';
          isLive: boolean;
          liveStatus?: 'LIVE_CONNECTED' | 'FALLBACK_MODE' | 'API_ERROR';
          connectionStatus?: string;
          cached?: boolean;
          retryAfterSeconds?: number;
          sourceLabel: string;
          lastUpdated?: string;
          fallbackReason?: string;
          staleNotice?: string;
          total?: number;
          records: PriceRow[];
        }>(`/markets/prices?${params.toString()}`),
        apiRequest<{ history: HistoryPoint[] }>(
          `/markets/history?commodity=${encodeURIComponent(commodity || 'Onion')}&days=${days}`
        )
      ]);
      setDataMode(priceRes.dataMode);
      setIsLive(Boolean(priceRes.isLive));
      setLiveStatus(priceRes.liveStatus || 'FALLBACK_MODE');
      setConnectionStatus(priceRes.connectionStatus || '');
      setCached(Boolean(priceRes.cached));
      setRetryAfterSeconds(priceRes.retryAfterSeconds);
      setSourceLabel(priceRes.sourceLabel);
      setLastUpdated(priceRes.lastUpdated || '');
      setFallbackReason(priceRes.fallbackReason || '');
      setStaleNotice(priceRes.staleNotice || '');
      setTotal(priceRes.total || priceRes.records.length);
      setRecords(priceRes.records);
      setHistory(histRes.history);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPrices(false);
  }, [commodity, stateFilter, districtFilter, grade, arrivalDate, days, offset]);

  // Auto-refresh every 5 minutes only when tab is visible and online
  useEffect(() => {
    const timer = setInterval(() => {
      if (!document.hidden && navigator.onLine) {
        loadPrices(false);
      }
    }, 5 * 60 * 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-bold text-[#123D2B] sm:text-3xl">
            Live Mandi Price Intelligence
          </h1>
          <p className="text-sm text-[#657367]">
            Verified/Demo agricultural market rates with source attribution, grade, unit, and historical trends.
          </p>
        </div>
        <button type="button" onClick={() => loadPrices(true)} className="ms-btn-secondary inline-flex items-center gap-2 text-sm">
          <RefreshCw className="h-4 w-4" aria-hidden="true" /> Refresh Prices
        </button>
      </div>

      <DataSourceBanner
        dataMode={dataMode}
        isLive={isLive}
        liveStatus={liveStatus}
        connectionStatus={connectionStatus}
        cached={cached}
        retryAfterSeconds={retryAfterSeconds}
        sourceLabel={sourceLabel}
        lastUpdated={lastUpdated}
        fallbackReason={fallbackReason}
        onRefresh={() => loadPrices(true)}
      />

      {staleNotice && (
        <div role="status" className="rounded-xl border border-[#F4B942]/60 bg-[#F4B942]/15 px-4 py-2.5 text-xs text-[#18251C]">
          {staleNotice}
        </div>
      )}

      {/* Filters */}
      <div className="ms-card grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-6">
        <div className="lg:col-span-2">
          <label htmlFor="mkt-search" className="mb-1 block text-xs font-semibold text-[#657367]">
            Search Commodity / Mandi / District
          </label>
          <div className="flex gap-2">
            <input
              id="mkt-search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="e.g., Onion, Lasalgaon, Pune"
              className="ms-input"
            />
            <button type="button" onClick={() => loadPrices(false)} className="ms-btn-primary px-4" aria-label="Search markets">
              <Search className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div>
          <label htmlFor="mkt-commodity" className="mb-1 block text-xs font-semibold text-[#657367]">Commodity</label>
          <select id="mkt-commodity" value={commodity} onChange={(e) => setCommodity(e.target.value)} className="ms-input">
            <option value="">All Commodities</option>
            {commodities.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="mkt-state" className="mb-1 block text-xs font-semibold text-[#657367]">State</label>
          <select id="mkt-state" value={stateFilter} onChange={(e) => setStateFilter(e.target.value)} className="ms-input">
            <option value="">All States</option>
            {states.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="mkt-district" className="mb-1 block text-xs font-semibold text-[#657367]">District</label>
          <select id="mkt-district" value={districtFilter} onChange={(e) => setDistrictFilter(e.target.value)} className="ms-input">
            <option value="">All Districts</option>
            {districts.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="mkt-grade" className="mb-1 block text-xs font-semibold text-[#657367]">Grade / Date</label>
          <div className="flex gap-1.5">
            <select id="mkt-grade" value={grade} onChange={(e) => { setGrade(e.target.value); setOffset(0); }} className="ms-input">
              <option value="">All</option>
              <option value="A">A</option>
              <option value="B">B</option>
            </select>
            <input
              type="date"
              aria-label="Arrival Date Filter"
              value={arrivalDate}
              onChange={(e) => { setArrivalDate(e.target.value); setOffset(0); }}
              className="ms-input"
            />
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="ms-card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-heading text-lg font-bold text-[#123D2B]">
              Historical Price Trend ({commodity || 'Onion'})
            </h2>
            <select
              aria-label="Trend date range"
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              className="rounded-lg border border-[#CED8C5] px-2.5 py-1 text-xs font-semibold"
            >
              <option value={7}>Last 7 Days</option>
              <option value={14}>Last 14 Days</option>
              <option value={30}>Last 30 Days</option>
            </select>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={history}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E3E9DC" />
                <XAxis dataKey="price_date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Line type="monotone" dataKey="modal_price" name="Modal Price (₹/qtl)" stroke="#23834B" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="ms-card p-5">
          <h2 className="font-heading mb-3 text-lg font-bold text-[#123D2B]">Market-wise Modal Price Comparison</h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={records.slice(0, 6)}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E3E9DC" />
                <XAxis dataKey="market" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="modal_price" name="Modal Price (₹/qtl)" fill="#123D2B" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Price Table */}
      <div className="ms-card overflow-hidden">
        {loading ? (
          <p className="p-8 text-center text-sm text-[#657367]">Loading market intelligence...</p>
        ) : error ? (
          <p role="alert" className="p-8 text-center text-sm text-[#D64545]">{error}</p>
        ) : records.length === 0 ? (
          <p className="p-8 text-center text-sm text-[#657367]">No mandi price records match your filters.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#123D2B] text-white">
                <tr>
                  <th className="px-4 py-3 font-semibold">Commodity (Variety / Grade)</th>
                  <th className="px-4 py-3 font-semibold">Mandi / District</th>
                  <th className="px-4 py-3 font-semibold">Min – Max (₹)</th>
                  <th className="px-4 py-3 font-semibold">Modal Price</th>
                  <th className="px-4 py-3 font-semibold">Source & Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3E9DC]">
                {records.map((r) => (
                  <tr key={r.id} className="hover:bg-[#F5F7F1]">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <SmartAgriImage
                          query={r.commodity}
                          alt={`${r.commodity} produce`}
                          className="h-11 w-11 shrink-0 rounded-lg"
                        />
                        <div>
                          <p className="font-semibold text-[#123D2B]">{r.commodity}</p>
                          <p className="text-xs text-[#657367]">{r.variety} • Grade {r.grade}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium">{r.market}</p>
                      <p className="text-xs text-[#657367]">{r.district}, {r.state}</p>
                    </td>
                    <td className="px-4 py-3 text-[#657367]">
                      ₹{r.min_price.toLocaleString('en-IN')} – ₹{r.max_price.toLocaleString('en-IN')}
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-heading text-base font-bold text-[#23834B]">
                        ₹{r.modal_price.toLocaleString('en-IN')}
                      </span>
                      <span className="ml-1 text-xs text-[#657367]">/{r.unit}</span>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#657367]">
                      <span className="inline-block rounded bg-[#F4B942]/20 px-2 py-0.5 font-semibold text-[#9A6B00]">
                        {r.source}
                      </span>
                      <p className="mt-1">Arrival Date: {r.arrival_date || r.price_date}</p>
                      <p className="text-[11px]">Updated: {new Date(r.last_updated).toLocaleString('en-IN')}</p>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {/* Pagination Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E3E9DC] bg-[#F5F7F1] px-4 py-3 text-xs text-[#657367]">
          <span>
            Showing {records.length} of {total} record(s) • Auto-refresh: 5 min (official dataset updates periodically)
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={offset === 0}
              onClick={() => setOffset(Math.max(0, offset - limit))}
              className="rounded-lg border border-[#CED8C5] bg-white px-3 py-1.5 font-semibold text-[#123D2B] disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={offset + records.length >= total}
              onClick={() => setOffset(offset + limit)}
              className="rounded-lg border border-[#CED8C5] bg-white px-3 py-1.5 font-semibold text-[#123D2B] disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Nearby APMC Markets & Directions */}
      <section className="ms-card space-y-4 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <MapPin className="h-5 w-5 text-[#23834B]" aria-hidden="true" />
            <h2 className="font-heading text-lg font-bold text-[#123D2B]">
              Nearby APMC Markets & Directions
            </h2>
          </div>
          <button type="button" onClick={detectLocation} className="ms-btn-secondary inline-flex items-center gap-1.5 text-xs">
            <Navigation className="h-3.5 w-3.5" aria-hidden="true" /> Use My Location
          </button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {nearbyMarkets.map((m) => (
            <div key={m.id} className="overflow-hidden rounded-xl border border-[#E3E9DC] bg-[#F5F7F1] text-sm">
              <SmartAgriImage query={`${m.district} agricultural market india`} alt={m.name} className="h-32 w-full" showSource />
              <div className="flex items-center justify-between p-4">
                <div>
                  <p className="font-semibold text-[#123D2B]">{m.name}</p>
                  <p className="text-xs text-[#657367]">{m.district}, {m.state}</p>
                  <p className="mt-1 text-xs font-semibold text-[#23834B]">
                    {m.drivingDistanceText ? `${m.drivingDistanceText} (${m.drivingDurationText})` : `${m.distanceKm} km away`}
                  </p>
                </div>
                <a
                  href={m.directionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ms-btn-primary inline-flex items-center gap-1 px-3 py-2 text-xs"
                >
                  Directions →
                </a>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
