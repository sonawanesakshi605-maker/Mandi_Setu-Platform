import React, { useEffect, useState } from 'react';
import { ShieldCheck, ShieldAlert, Star, Send } from 'lucide-react';
import { apiRequest } from '../services/api';
import { useAuth } from '../context/AuthContext';

interface Buyer {
  id: number;
  user_id: number;
  company_name: string;
  business_type: string;
  gst_number: string;
  apmc_license: string;
  commodities_interested: string;
  operating_districts: string;
  verification_status: 'verified' | 'pending' | 'unverified' | 'rejected';
  rating: number;
  contact_name: string;
  state: string;
  district: string;
}

interface Listing {
  id: number;
  commodity_name: string;
  variety: string;
  grade: string;
  quantity_quintal: number;
  expected_price_per_quintal: number;
  location: string;
  seller_name: string;
  fpo_name: string | null;
  status: string;
}

export function BuyerMarketplacePage() {
  const { user } = useAuth();
  const [buyers, setBuyers] = useState<Buyer[]>([]);
  const [listings, setListings] = useState<Listing[]>([]);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [commodityFilter, setCommodityFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  // Publish produce listing form
  const [listComm, setListComm] = useState('Onion');
  const [listQty, setListQty] = useState(20);
  const [listPrice, setListPrice] = useState(2600);
  const [listLoc, setListLoc] = useState('Lasalgaon, Nashik');

  const loadData = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (verifiedOnly) params.set('verifiedOnly', 'true');
      if (commodityFilter) params.set('commodity', commodityFilter);

      const [bRes, lRes] = await Promise.all([
        apiRequest<{ buyers: Buyer[] }>(`/buyers?${params.toString()}`),
        apiRequest<{ listings: Listing[] }>('/buyers/listings')
      ]);
      setBuyers(bRes.buyers);
      setListings(lRes.listings);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [verifiedOnly, commodityFilter]);

  const handlePublishListing = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      await apiRequest('/buyers/listings', {
        method: 'POST',
        body: JSON.stringify({
          commodityName: listComm,
          quantityQuintal: listQty,
          expectedPricePerQuintal: listPrice,
          location: listLoc
        })
      });
      setMessage('Produce listing published to marketplace.');
      loadData();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6">
      <div>
        <h1 className="font-heading text-2xl font-bold text-[#123D2B] sm:text-3xl">
          Verified Buyer Marketplace & Produce Listings
        </h1>
        <p className="text-sm text-[#657367]">
          Verified buyers carry admin-checked GST & APMC license badges. Unverified accounts are clearly separated.
        </p>
      </div>

      {/* Filters */}
      <div className="ms-card flex flex-wrap items-center gap-4 p-4">
        <div className="min-w-[200px] flex-1">
          <label htmlFor="buyer-comm" className="mb-1 block text-xs font-semibold text-[#657367]">Filter by Commodity</label>
          <input
            id="buyer-comm"
            value={commodityFilter}
            onChange={(e) => setCommodityFilter(e.target.value)}
            placeholder="e.g., Onion, Soybean"
            className="ms-input"
          />
        </div>
        <label className="mt-4 flex cursor-pointer items-center gap-2 text-sm font-semibold text-[#123D2B]">
          <input
            type="checkbox"
            checked={verifiedOnly}
            onChange={(e) => setVerifiedOnly(e.target.checked)}
            className="h-5 w-5 accent-[#123D2B]"
          />
          Show Verified Buyers Only
        </label>
      </div>

      {message && <div role="status" className="rounded-xl bg-[#218653]/15 p-3 text-sm font-semibold text-[#123D2B]">{message}</div>}
      {error && <div role="alert" className="rounded-xl bg-[#D64545]/10 p-3 text-sm text-[#D64545]">{error}</div>}

      {/* Buyers Grid */}
      {loading ? (
        <p className="text-center text-sm text-[#657367]">Loading buyers...</p>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {buyers.map((b) => {
            const isVerified = b.verification_status === 'verified';
            return (
              <div
                key={b.id}
                className={`ms-card p-6 ${isVerified ? 'border-l-4 border-l-[#218653]' : 'border-l-4 border-l-[#F4B942]'}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-heading text-lg font-bold text-[#123D2B]">{b.company_name}</h2>
                    <p className="text-xs text-[#657367]">{b.business_type} • {b.district}, {b.state}</p>
                  </div>
                  {isVerified ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#218653]/15 px-3 py-1 text-xs font-bold text-[#218653]">
                      <ShieldCheck className="h-4 w-4" aria-hidden="true" /> Verified Buyer
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#F4B942]/25 px-3 py-1 text-xs font-bold text-[#9A6B00]">
                      <ShieldAlert className="h-4 w-4" aria-hidden="true" /> Unverified ({b.verification_status})
                    </span>
                  )}
                </div>

                <dl className="mt-4 grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <dt className="text-[#657367]">Commodities</dt>
                    <dd className="font-semibold text-[#18251C]">{b.commodities_interested || 'General'}</dd>
                  </div>
                  <div>
                    <dt className="text-[#657367]">Operating Districts</dt>
                    <dd className="font-semibold text-[#18251C]">{b.operating_districts || b.district}</dd>
                  </div>
                  <div>
                    <dt className="text-[#657367]">APMC License</dt>
                    <dd className="font-mono text-[#18251C]">{b.apmc_license || 'Not Provided'}</dd>
                  </div>
                  <div className="flex items-center gap-1">
                    <Star className="h-3.5 w-3.5 text-[#F4B942]" aria-hidden="true" />
                    <span className="font-semibold">{b.rating.toFixed(1)}</span>
                  </div>
                </dl>
              </div>
            );
          })}
        </div>
      )}

      {/* Produce Listings */}
      <section className="space-y-4">
        <h2 className="font-heading text-xl font-bold text-[#123D2B]">Available Farmer & FPO Produce Listings</h2>

        {user && (
          <form onSubmit={handlePublishListing} className="ms-card grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label htmlFor="list-comm" className="mb-1 block text-xs font-semibold text-[#657367]">Commodity</label>
              <select id="list-comm" value={listComm} onChange={(e) => setListComm(e.target.value)} className="ms-input">
                <option value="Onion">Onion</option>
                <option value="Tomato">Tomato</option>
                <option value="Soybean">Soybean</option>
                <option value="Wheat">Wheat</option>
              </select>
            </div>
            <div>
              <label htmlFor="list-qty" className="mb-1 block text-xs font-semibold text-[#657367]">Quantity (qtl)</label>
              <input id="list-qty" type="number" min={1} value={listQty} onChange={(e) => setListQty(Number(e.target.value))} className="ms-input" />
            </div>
            <div>
              <label htmlFor="list-price" className="mb-1 block text-xs font-semibold text-[#657367]">Expected Price (₹/qtl)</label>
              <input id="list-price" type="number" min={100} value={listPrice} onChange={(e) => setListPrice(Number(e.target.value))} className="ms-input" />
            </div>
            <div>
              <label htmlFor="list-loc" className="mb-1 block text-xs font-semibold text-[#657367]">Location</label>
              <input id="list-loc" value={listLoc} onChange={(e) => setListLoc(e.target.value)} className="ms-input" required />
            </div>
            <div className="flex items-end">
              <button type="submit" className="ms-btn-primary inline-flex w-full items-center justify-center gap-1.5 text-xs">
                <Send className="h-4 w-4" aria-hidden="true" /> Publish Lot
              </button>
            </div>
          </form>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {listings.map((l) => (
            <div key={l.id} className="ms-card p-5">
              <div className="flex justify-between">
                <h3 className="font-heading font-bold text-[#123D2B]">{l.commodity_name} ({l.variety})</h3>
                <span className="rounded bg-[#B9DBA5]/50 px-2 py-0.5 text-xs font-bold text-[#123D2B]">Grade {l.grade}</span>
              </div>
              <p className="mt-1 text-xs text-[#657367]">
                Seller: {l.fpo_name ? `${l.fpo_name} (FPO)` : l.seller_name} • {l.location}
              </p>
              <div className="mt-3 flex items-baseline justify-between border-t border-[#E3E9DC] pt-3">
                <span className="text-sm font-semibold">{l.quantity_quintal} Quintal</span>
                <span className="font-heading text-lg font-bold text-[#23834B]">
                  ₹{l.expected_price_per_quintal.toLocaleString('en-IN')}/qtl
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
