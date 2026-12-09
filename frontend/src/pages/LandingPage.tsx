import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  TrendingUp,
  Calculator,
  Users,
  ShieldCheck,
  Bot,
  ArrowRight,
  Truck,
  CheckCircle2
} from 'lucide-react';
import { apiRequest } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import { DataSourceBanner } from '../components/DataSourceBanner';
import { SmartAgriImage } from '../components/SmartAgriImage';

interface MarketRecord {
  id: number | string;
  commodity: string;
  market: string;
  state: string;
  modal_price: number;
  min_price: number;
  max_price: number;
  unit: string;
  source: string;
  price_date: string;
}

export function LandingPage() {
  const { t } = useLanguage();
  const [prices, setPrices] = useState<MarketRecord[]>([]);
  const [dataMode, setDataMode] = useState<'live' | 'fallback'>('fallback');
  const [isLive, setIsLive] = useState(false);
  const [sourceLabel, setSourceLabel] = useState<string>('');
  const [lastUpdated, setLastUpdated] = useState<string>('');
  const [fallbackReason, setFallbackReason] = useState<string>('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<{
      dataMode: 'live' | 'fallback';
      isLive: boolean;
      sourceLabel: string;
      lastUpdated?: string;
      fallbackReason?: string;
      records: MarketRecord[];
    }>('/markets/prices')
      .then((res) => {
        setDataMode(res.dataMode);
        setIsLive(Boolean(res.isLive));
        setSourceLabel(res.sourceLabel);
        setLastUpdated(res.lastUpdated || '');
        setFallbackReason(res.fallbackReason || '');
        setPrices(res.records.slice(0, 4));
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-16 pb-8">
      {/* Hero Section */}
      <section className="bg-[#123D2B] text-white">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-2 lg:py-20">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-[#23834B]/40 px-3.5 py-1.5 text-xs font-semibold text-[#B9DBA5]">
              <ShieldCheck className="h-4 w-4 text-[#F4B942]" aria-hidden="true" />
              AgriTech Market Intelligence & Collective Selling
            </span>
            <h1 className="font-heading mt-4 text-3xl font-bold leading-tight sm:text-5xl">
              {t('heroTitle')}
            </h1>
            <p className="mt-4 text-base leading-relaxed text-[#E3E9DC] sm:text-lg">
              {t('heroSubtitle')}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/markets"
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#F4B942] px-6 py-3 font-semibold text-[#123D2B] transition hover:bg-[#eab035]"
              >
                {t('ctaExplorePrices')}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                to="/compare"
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[#B9DBA5] px-6 py-3 font-semibold text-white transition hover:bg-white/10"
              >
                <Calculator className="h-4 w-4" aria-hidden="true" />
                {t('ctaCompareNet')}
              </Link>
              <Link
                to="/auth"
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#23834B] px-6 py-3 font-semibold text-white transition hover:bg-[#2a9a58]"
              >
                {t('ctaGetStarted')}
              </Link>
            </div>
          </div>

          {/* Live Market Price Preview Card */}
          <div className="rounded-2xl bg-white p-5 text-[#18251C] shadow-xl sm:p-6">
            <div className="flex items-center justify-between gap-2 border-b border-[#E3E9DC] pb-3">
              <div>
                <h2 className="font-heading text-lg font-bold text-[#123D2B]">Mandi Price Preview</h2>
                <p className="text-xs text-[#657367]">
                  {dataMode === 'live' && isLive ? 'LIVE • Verified AGMARKNET' : 'Fallback Reference Dataset'}
                  {lastUpdated ? ` • Updated: ${new Date(lastUpdated).toLocaleDateString('en-IN')}` : ''}
                </p>
              </div>
              <Link to="/markets" className="text-sm font-semibold text-[#23834B] hover:underline">
                View all →
              </Link>
            </div>

            {loading ? (
              <p className="py-8 text-center text-sm text-[#657367]">Loading mandi prices...</p>
            ) : prices.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#657367]">No market records available.</p>
            ) : (
              <div className="mt-4 space-y-3">
                {prices.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#E3E9DC] bg-[#F5F7F1] px-3 py-2.5"
                  >
                    <div className="flex items-center gap-3">
                      <SmartAgriImage
                        query={item.commodity}
                        alt={`${item.commodity} crop`}
                        className="h-11 w-11 shrink-0 rounded-lg"
                      />
                      <div>
                        <p className="font-semibold text-[#123D2B]">{item.commodity}</p>
                        <p className="text-xs text-[#657367]">
                          {item.market}, {item.state} • {item.source}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-heading text-lg font-bold text-[#23834B]">
                        ₹{item.modal_price.toLocaleString('en-IN')}
                      </p>
                      <p className="text-[11px] text-[#657367]">per {item.unit}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-16 px-4 sm:px-6">
        <DataSourceBanner
          dataMode={dataMode}
          isLive={isLive}
          sourceLabel={sourceLabel}
          lastUpdated={lastUpdated}
          fallbackReason={fallbackReason}
        />

        {/* Visual Showcase: Indian Agriculture, Mandis & Smart Farming */}
        <section className="grid gap-5 md:grid-cols-3">
          {[
            {
              query: 'hero-farm',
              title: 'Indian Farmers & Green Fields',
              caption: 'Empowering growers with transparent market discovery across India.'
            },
            {
              query: 'mandi-market',
              title: 'Live Vegetable & Fruit Mandis',
              caption: 'Real-time APMC arrivals and daily modal price benchmarks.'
            },
            {
              query: 'smart-farming',
              title: 'Modern AgriTech & Collective Selling',
              caption: 'AI advisory, net realization math, and FPO bulk negotiation.'
            }
          ].map((card) => (
            <div key={card.query} className="ms-card overflow-hidden">
              <SmartAgriImage query={card.query} alt={card.title} className="h-44 w-full" showSource />
              <div className="p-4">
                <h3 className="font-heading text-base font-bold text-[#123D2B]">{card.title}</h3>
                <p className="mt-1 text-xs text-[#657367]">{card.caption}</p>
              </div>
            </div>
          ))}
        </section>

        {/* How MANDISETU Works */}
        <section>
          <div className="max-w-2xl">
            <h2 className="font-heading text-2xl font-bold text-[#123D2B] sm:text-3xl">
              How MANDISETU Empowers Farmers
            </h2>
            <p className="mt-2 text-[#657367]">
              Built like a transparent agricultural fintech platform—from price discovery to final settlement.
            </p>
          </div>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: TrendingUp,
                title: '1. Discover Prices',
                desc: 'Compare min, max, and modal prices across mandis with source & timestamp transparency.'
              },
              {
                icon: Calculator,
                title: '2. Net Realization',
                desc: 'Subtract transport, handling & mandi fees to see estimated net realization before dispatch.'
              },
              {
                icon: Users,
                title: '3. FPO Collective',
                desc: 'Pool produce with nearby farmers in an FPO to unlock bulk buyer rates & shared transport.'
              },
              {
                icon: Bot,
                title: '4. Gemini AI & Tracking',
                desc: 'Ask questions in Marathi, Hindi, or English and track orders across 8 transparent stages.'
              }
            ].map((step) => (
              <div key={step.title} className="ms-card p-6">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#B9DBA5]/40 text-[#123D2B]">
                  <step.icon className="h-6 w-6" aria-hidden="true" />
                </div>
                <h3 className="font-heading mt-4 text-lg font-bold text-[#123D2B]">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#657367]">{step.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Comparison & Collective Selling Split */}
        <section className="grid gap-6 lg:grid-cols-2">
          <div className="ms-card p-6 sm:p-8">
            <div className="flex items-center gap-2 text-[#23834B]">
              <Truck className="h-5 w-5" aria-hidden="true" />
              <span className="text-xs font-bold uppercase tracking-wider">Smart Price Comparison</span>
            </div>
            <h3 className="font-heading mt-2 text-2xl font-bold text-[#123D2B]">
              Higher Mandi Price Isn’t Always Higher Profit
            </h3>
            <p className="mt-2 text-sm text-[#657367]">
              A distant mandi may quote ₹300 more per quintal, but higher diesel and hamali charges can reduce take-home income. Our calculator computes:
            </p>
            <div className="mt-4 rounded-xl bg-[#F5F7F1] p-4 font-mono text-xs text-[#123D2B] sm:text-sm">
              Net Realization = Gross Selling Value − Transport − Handling − Other Costs
            </div>
            <Link to="/compare" className="ms-btn-primary mt-6 inline-flex items-center gap-2 text-sm">
              Open Net Realization Calculator
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="ms-card p-6 sm:p-8">
            <div className="flex items-center gap-2 text-[#23834B]">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              <span className="text-xs font-bold uppercase tracking-wider">Verified Buyer Connectivity</span>
            </div>
            <h3 className="font-heading mt-2 text-2xl font-bold text-[#123D2B]">
              Verified Buyers & Transparent FPO Deals
            </h3>
            <p className="mt-2 text-sm text-[#657367]">
              Every buyer profile clearly displays whether their GST & APMC license have been verified by platform admins—never mixing unverified accounts with verified buyers.
            </p>
            <ul className="mt-4 space-y-2 text-sm text-[#18251C]">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#218653]" aria-hidden="true" />
                8-stage order & dispatch tracking
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#218653]" aria-hidden="true" />
                Real-time buyer offer notifications
              </li>
            </ul>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/buyers" className="ms-btn-primary inline-flex items-center text-sm">
                Browse Verified Buyers
              </Link>
              <Link to="/fpo" className="ms-btn-secondary inline-flex items-center text-sm">
                Explore FPO Groups
              </Link>
            </div>
          </div>
        </section>

        {/* Platform Stats & Sample Testimonials */}
        <section className="grid gap-6 lg:grid-cols-3">
          <div className="ms-card bg-[#123D2B] p-6 text-white">
            <h3 className="font-heading text-lg font-bold text-[#F4B942]">Seeded Dataset Metrics</h3>
            <dl className="mt-4 grid grid-cols-2 gap-4">
              <div>
                <dt className="text-xs text-[#B9DBA5]">Tracked Commodities</dt>
                <dd className="font-heading text-2xl font-bold">6</dd>
              </div>
              <div>
                <dt className="text-xs text-[#B9DBA5]">APMC Mandis</dt>
                <dd className="font-heading text-2xl font-bold">6</dd>
              </div>
              <div>
                <dt className="text-xs text-[#B9DBA5]">Languages</dt>
                <dd className="font-heading text-2xl font-bold">EN / HI / MR</dd>
              </div>
              <div>
                <dt className="text-xs text-[#B9DBA5]">Order Workflow</dt>
                <dd className="font-heading text-2xl font-bold">8 Stages</dd>
              </div>
            </dl>
          </div>

          <div className="ms-card p-6 lg:col-span-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-heading text-lg font-bold text-[#123D2B]">Farmer Stories</h3>
              <span className="rounded-full bg-[#F4B942]/20 px-2.5 py-0.5 text-xs font-semibold text-[#9A6B00]">
                Sample / Illustrative
              </span>
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <blockquote className="rounded-xl border border-[#E3E9DC] bg-[#F5F7F1] p-4 text-sm">
                <p className="italic text-[#18251C]">
                  “Comparing Lasalgaon and Vashi net realization after truck freight helped our FPO avoid a loss-making trip.”
                </p>
                <footer className="mt-2 text-xs font-semibold text-[#657367]">
                  — Sample Farmer Story, Nashik (Illustrative)
                </footer>
              </blockquote>
              <blockquote className="rounded-xl border border-[#E3E9DC] bg-[#F5F7F1] p-4 text-sm">
                <p className="italic text-[#18251C]">
                  “Marathi AI explanations made it easy to understand grade differences and prepare questions for buyers.”
                </p>
                <footer className="mt-2 text-xs font-semibold text-[#657367]">
                  — Sample FPO Member, Pune (Illustrative)
                </footer>
              </blockquote>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
