import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CloudSun, TrendingUp, Users, FileText, ArrowRight, Sprout, ShieldCheck } from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { apiRequest } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useRealtime } from '../context/RealtimeContext';
import { DataSourceBanner } from '../components/DataSourceBanner';
import { SmartAgriImage } from '../components/SmartAgriImage';

interface WeatherData {
  configured: boolean;
  isLive: boolean;
  location: string;
  temperatureC?: number;
  humidity?: number;
  rainfallProbability?: number;
  condition?: string;
  alerts?: string[];
  recommendations?: string[];
  source?: string;
  message?: string;
}

interface DashboardData {
  user: { name: string; district?: string; state?: string };
  farmerProfile?: { land_area_acres: number; primary_crops: string; preferred_mandi: string } | null;
  dataMode: 'live' | 'fallback';
  isLive: boolean;
  sourceLabel: string;
  lastUpdated?: string;
  fallbackReason?: string;
  topPrices: { id: number; commodity: string; market: string; modal_price: number; unit: string; source: string }[];
  priceTrend: { price_date: string; modal_price: number }[];
  activeRequests: { id: number; commodity_name: string; quantity_quintal: number; asking_price: number; status: string }[];
  fpoOpportunities: { id: number; name: string; district: string; total_contributed: number; target_quantity_quintal: number }[];
  recentTransactions: { id: number; commodity_name: string; amount: number; status: string; reference_number: string }[];
  notifications: { id: number; title: string; message: string; is_read: number }[];
  weather: WeatherData;
}

interface BuyerDashboardData {
  buyerProfile: { company_name: string; verification_status: string; gst_number: string; apmc_license: string } | null;
  openRequests: { id: number; commodity_name: string; farmer_name: string; district: string; quantity_quintal: number; asking_price: number; status: string }[];
  myOffers: { id: number; commodity_name: string; offer_price_per_quintal: number; quantity_quintal: number; status: string }[];
  notifications: { id: number; title: string; message: string }[];
}

export function FarmerDashboard() {
  const { user } = useAuth();
  const { lastEvent } = useRealtime();
  const [data, setData] = useState<DashboardData | null>(null);
  const [buyerData, setBuyerData] = useState<BuyerDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Crop Management state
  const [crops, setCrops] = useState('');
  const [acres, setAcres] = useState(0);
  const [preferredMandi, setPreferredMandi] = useState('');
  const [cropMsg, setCropMsg] = useState('');

  const load = () => {
    if (!user) return;
    if (user.role === 'buyer') {
      apiRequest<BuyerDashboardData>('/dashboard/buyer')
        .then(setBuyerData)
        .catch((err) => setError((err as Error).message))
        .finally(() => setLoading(false));
      return;
    }

    apiRequest<DashboardData>('/dashboard/farmer')
      .then((res) => {
        setData(res);
        setCrops(res.farmerProfile?.primary_crops || '');
        setAcres(res.farmerProfile?.land_area_acres || 0);
        setPreferredMandi(res.farmerProfile?.preferred_mandi || '');
      })
      .catch((err) => setError((err as Error).message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [user, lastEvent]);

  const handleSaveCrops = async (e: React.FormEvent) => {
    e.preventDefault();
    setCropMsg('');
    try {
      await apiRequest('/dashboard/crops', {
        method: 'PUT',
        body: JSON.stringify({
          primaryCrops: crops,
          landAreaAcres: acres,
          preferredMandi
        })
      });
      setCropMsg('Crop profile updated.');
      load();
    } catch (err) {
      setCropMsg((err as Error).message);
    }
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 text-center">
        <p className="text-[#657367]">Please sign in to view your dashboard.</p>
        <Link to="/auth" className="ms-btn-primary mt-4 inline-block">Sign In</Link>
      </div>
    );
  }

  if (loading) return <div className="p-10 text-center text-sm text-[#657367]">Loading dashboard...</div>;
  if (error) return <div className="p-10 text-center text-sm text-[#D64545]">{error}</div>;

  // Dedicated Buyer Dashboard
  if (user.role === 'buyer' && buyerData) {
    return (
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-heading text-2xl font-bold text-[#123D2B] sm:text-3xl">
              Buyer Dashboard — {buyerData.buyerProfile?.company_name || user.name}
            </h1>
            <p className="text-sm text-[#657367]">
              Verification Status:{' '}
              <span className="font-bold uppercase text-[#23834B]">
                {buyerData.buyerProfile?.verification_status || 'pending'}
              </span>
            </p>
          </div>
          <div className="flex gap-2">
            <Link to="/orders" className="ms-btn-primary text-sm">Browse Requests & Submit Offer</Link>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="ms-card p-5">
            <p className="text-xs font-semibold uppercase text-[#657367]">Open Selling Requests</p>
            <p className="font-heading mt-2 text-2xl font-bold text-[#123D2B]">{buyerData.openRequests.length}</p>
          </div>
          <div className="ms-card p-5">
            <p className="text-xs font-semibold uppercase text-[#657367]">My Submitted Offers</p>
            <p className="font-heading mt-2 text-2xl font-bold text-[#23834B]">{buyerData.myOffers.length}</p>
          </div>
          <div className="ms-card p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase text-[#657367]">APMC License</p>
              <ShieldCheck className="h-5 w-5 text-[#23834B]" aria-hidden="true" />
            </div>
            <p className="mt-2 font-mono text-sm font-bold text-[#123D2B]">
              {buyerData.buyerProfile?.apmc_license || 'Not Provided'}
            </p>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <div className="ms-card p-5">
            <h2 className="font-heading mb-3 text-lg font-bold text-[#123D2B]">Recent Farmer Selling Requests</h2>
            <div className="space-y-2.5">
              {buyerData.openRequests.map((r) => (
                <div key={r.id} className="flex items-center justify-between rounded-xl border border-[#E3E9DC] p-3 text-sm">
                  <div>
                    <p className="font-semibold text-[#123D2B]">{r.commodity_name} ({r.quantity_quintal} qtl)</p>
                    <p className="text-xs text-[#657367]">{r.farmer_name} • {r.district}</p>
                  </div>
                  <span className="font-bold text-[#23834B]">₹{r.asking_price}/qtl</span>
                </div>
              ))}
            </div>
          </div>
          <div className="ms-card p-5">
            <h2 className="font-heading mb-3 text-lg font-bold text-[#123D2B]">My Offers</h2>
            {buyerData.myOffers.length === 0 ? (
              <p className="text-sm text-[#657367]">No offers submitted yet.</p>
            ) : (
              <div className="space-y-2.5">
                {buyerData.myOffers.map((o) => (
                  <div key={o.id} className="flex items-center justify-between rounded-xl border border-[#E3E9DC] p-3 text-sm">
                    <div>
                      <p className="font-semibold text-[#123D2B]">{o.commodity_name} ({o.quantity_quintal} qtl)</p>
                      <p className="text-xs uppercase text-[#657367]">Status: {o.status}</p>
                    </div>
                    <span className="font-bold text-[#123D2B]">₹{o.offer_price_per_quintal}/qtl</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (!data) return <div className="p-10 text-center text-sm text-[#D64545]">Unable to load dashboard</div>;

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-bold text-[#123D2B] sm:text-3xl">
            Namaste, {data.user.name}
          </h1>
          <p className="text-sm text-[#657367]">
            {data.user.district}, {data.user.state} • Role: <span className="font-semibold uppercase">{user.role}</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/compare" className="ms-btn-secondary text-sm">Compare Net Realization</Link>
          <Link to="/orders" className="ms-btn-primary text-sm">+ New Selling Request</Link>
        </div>
      </div>

      <DataSourceBanner
        dataMode={data.dataMode}
        isLive={data.isLive}
        sourceLabel={data.sourceLabel}
        lastUpdated={data.lastUpdated}
        fallbackReason={data.fallbackReason}
      />

      {/* Visual Quick Highlights */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[
          { query: 'hero-farm', title: 'My Crops', desc: crops || 'Manage your seasonal crops & acreage', to: '#crops' },
          { query: 'mandi-market', title: 'Nearby Mandis & Market Prices', desc: 'Compare live AGMARKNET mandi rates', to: '/markets' },
          { query: 'govt-schemes', title: 'Government Schemes & eNAM', desc: 'MSP updates & transparent APMC trading', to: '/ai-assistant' }
        ].map((item) => (
          <div key={item.title} className="ms-card overflow-hidden">
            <SmartAgriImage query={item.query} alt={item.title} className="h-28 w-full" showSource />
            <div className="p-3.5">
              <h2 className="font-heading text-sm font-bold text-[#123D2B]">{item.title}</h2>
              <p className="mt-0.5 text-xs text-[#657367]">{item.desc}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Quick KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="ms-card p-5">
          <div className="flex items-center justify-between text-[#23834B]">
            <span className="text-xs font-semibold uppercase text-[#657367]">Top Tracked Commodity</span>
            <TrendingUp className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="font-heading mt-2 text-2xl font-bold text-[#123D2B]">
            {data.topPrices[0]?.commodity || 'Onion'} — ₹{data.topPrices[0]?.modal_price.toLocaleString('en-IN') || '—'}
          </p>
          <p className="text-xs text-[#657367]">{data.topPrices[0]?.market} ({data.topPrices[0]?.source})</p>
        </div>

        <div className="ms-card p-5">
          <div className="flex items-center justify-between text-[#23834B]">
            <span className="text-xs font-semibold uppercase text-[#657367]">Active Selling Requests</span>
            <FileText className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="font-heading mt-2 text-2xl font-bold text-[#123D2B]">{data.activeRequests.length}</p>
          <Link to="/orders" className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-[#23834B] hover:underline">
            Track orders <ArrowRight className="h-3 w-3" />
          </Link>
        </div>

        <div className="ms-card p-5">
          <div className="flex items-center justify-between text-[#23834B]">
            <span className="text-xs font-semibold uppercase text-[#657367]">FPO Collective Groups</span>
            <Users className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="font-heading mt-2 text-2xl font-bold text-[#123D2B]">{data.fpoOpportunities.length}</p>
          <Link to="/fpo" className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-[#23834B] hover:underline">
            Pool produce <ArrowRight className="h-3 w-3" />
          </Link>
        </div>

        <div className="ms-card p-5">
          <div className="flex items-center justify-between text-[#9A6B00]">
            <span className="text-xs font-semibold uppercase text-[#657367]">Weather ({data.weather.location})</span>
            <CloudSun className="h-5 w-5" aria-hidden="true" />
          </div>
          {data.weather.isLive ? (
            <div className="mt-2 space-y-1 text-xs">
              <p className="font-heading text-xl font-bold text-[#123D2B]">
                {data.weather.temperatureC}°C • {data.weather.humidity}% RH
              </p>
              <p className="text-[#657367]">
                Rain Prob: {data.weather.rainfallProbability}% ({data.weather.condition})
              </p>
              {data.weather.alerts?.map((al) => (
                <p key={al} className="font-semibold text-[#D64545]">{al}</p>
              ))}
            </div>
          ) : (
            <p className="mt-2 text-xs leading-relaxed text-[#657367]">{data.weather.message}</p>
          )}
        </div>
      </div>

      {/* Crop Management + Weather Recommendations */}
      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={handleSaveCrops} className="ms-card space-y-3 p-5">
          <div className="flex items-center gap-2 text-[#123D2B]">
            <Sprout className="h-5 w-5 text-[#23834B]" aria-hidden="true" />
            <h2 className="font-heading text-lg font-bold">Crop Management</h2>
          </div>
          {cropMsg && <p role="status" className="text-xs font-semibold text-[#218653]">{cropMsg}</p>}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label htmlFor="crop-list" className="mb-1 block text-xs font-semibold text-[#657367]">Primary Crops</label>
              <input id="crop-list" value={crops} onChange={(e) => setCrops(e.target.value)} placeholder="Onion, Soybean, Potato" className="ms-input" />
            </div>
            <div>
              <label htmlFor="crop-acres" className="mb-1 block text-xs font-semibold text-[#657367]">Land (Acres)</label>
              <input id="crop-acres" type="number" step="0.5" min={0} value={acres} onChange={(e) => setAcres(Number(e.target.value))} className="ms-input" />
            </div>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex-1">
              <label htmlFor="crop-mandi" className="mb-1 block text-xs font-semibold text-[#657367]">Preferred APMC Mandi</label>
              <input id="crop-mandi" value={preferredMandi} onChange={(e) => setPreferredMandi(e.target.value)} placeholder="Lasalgaon APMC" className="ms-input" />
            </div>
            <button type="submit" className="ms-btn-primary text-xs">Save Crop Profile</button>
          </div>
        </form>

        <div className="ms-card p-5">
          <h2 className="font-heading mb-3 text-lg font-bold text-[#123D2B]">Farming Weather Recommendations</h2>
          <ul className="space-y-2 text-sm text-[#18251C]">
            {(data.weather.recommendations || []).map((rec) => (
              <li key={rec} className="rounded-xl bg-[#F5F7F1] px-3 py-2 text-xs leading-relaxed">
                • {rec}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Price Trend + Notifications */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="ms-card p-5 lg:col-span-2">
          <h2 className="font-heading mb-3 text-lg font-bold text-[#123D2B]">14-Day Onion Price Trend</h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.priceTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E3E9DC" />
                <XAxis dataKey="price_date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Area type="monotone" dataKey="modal_price" stroke="#23834B" fill="#B9DBA5" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="ms-card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-heading text-lg font-bold text-[#123D2B]">Notifications</h2>
            <Bell className="h-4 w-4 text-[#23834B]" aria-hidden="true" />
          </div>
          <div className="space-y-2.5">
            {data.notifications.length === 0 ? (
              <p className="text-sm text-[#657367]">No notifications yet.</p>
            ) : (
              data.notifications.map((n) => (
                <div key={n.id} className="rounded-xl border border-[#E3E9DC] bg-[#F5F7F1] p-3 text-xs">
                  <p className="font-semibold text-[#123D2B]">{n.title}</p>
                  <p className="mt-0.5 text-[#657367]">{n.message}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Nearby Mandis & Recent Transactions */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="ms-card p-5">
          <h2 className="font-heading mb-3 text-lg font-bold text-[#123D2B]">Nearby Mandi Rates</h2>
          <div className="space-y-2">
            {data.topPrices.map((p) => (
              <div key={p.id} className="flex items-center justify-between rounded-lg border border-[#E3E9DC] px-3 py-2 text-sm">
                <div>
                  <span className="font-semibold text-[#123D2B]">{p.commodity}</span>
                  <span className="ml-2 text-xs text-[#657367]">{p.market}</span>
                </div>
                <span className="font-bold text-[#23834B]">₹{p.modal_price.toLocaleString('en-IN')}/{p.unit}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="ms-card p-5">
          <h2 className="font-heading mb-3 text-lg font-bold text-[#123D2B]">Recent Transactions</h2>
          {data.recentTransactions.length === 0 ? (
            <p className="text-sm text-[#657367]">No transactions recorded yet.</p>
          ) : (
            <div className="space-y-2">
              {data.recentTransactions.map((t) => (
                <div key={t.id} className="flex items-center justify-between rounded-lg border border-[#E3E9DC] px-3 py-2 text-sm">
                  <div>
                    <p className="font-semibold text-[#123D2B]">{t.commodity_name}</p>
                    <p className="text-xs text-[#657367]">Ref: {t.reference_number}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-[#123D2B]">₹{t.amount.toLocaleString('en-IN')}</p>
                    <span className="text-xs font-semibold uppercase text-[#218653]">{t.status}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
