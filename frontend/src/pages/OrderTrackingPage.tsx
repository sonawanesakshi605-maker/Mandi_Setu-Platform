import React, { useEffect, useState } from 'react';
import { CheckCircle2, Circle, Plus, Handshake } from 'lucide-react';
import { apiRequest } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useRealtime } from '../context/RealtimeContext';

const STAGES = [
  'selling_request_created',
  'buyer_interest_received',
  'negotiation_started',
  'offer_accepted',
  'order_confirmed',
  'produce_dispatch',
  'delivery_confirmation',
  'transaction_completed'
];

interface Offer {
  id: number;
  buyer_name: string;
  company_name: string;
  verification_status: string;
  offer_price_per_quintal: number;
  quantity_quintal: number;
  message: string;
  status: string;
}

interface SellingRequest {
  id: number;
  commodity_name: string;
  farmer_name: string;
  market_name: string;
  quantity_quintal: number;
  grade: string;
  asking_price: number;
  status: string;
  offers: Offer[];
}

interface Order {
  id: number;
  commodity_name: string;
  quantity_quintal: number;
  agreed_price_per_quintal: number;
  total_amount: number;
  seller_name: string;
  buyer_name: string;
  current_stage: string;
  reference_number: string;
  payment_status: string;
  stage_history: { stage: string; timestamp: string; note: string }[];
}

export function OrderTrackingPage() {
  const { user } = useAuth();
  const { lastEvent } = useRealtime();
  const [requests, setRequests] = useState<SellingRequest[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  // New selling request
  const [commodity, setCommodity] = useState('Onion');
  const [qty, setQty] = useState(25);
  const [askingPrice, setAskingPrice] = useState(2650);
  const [notes, setNotes] = useState('');

  // Buyer offer price
  const [offerPrice, setOfferPrice] = useState<Record<number, number>>({});

  const loadAll = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [srRes, ordRes] = await Promise.all([
        apiRequest<{ requests: SellingRequest[] }>('/orders/selling-requests'),
        apiRequest<{ orders: Order[] }>('/orders')
      ]);
      setRequests(srRes.requests);
      setOrders(ordRes.orders);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [user, lastEvent]);

  const handleCreateRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      await apiRequest('/orders/selling-requests', {
        method: 'POST',
        body: JSON.stringify({
          commodityName: commodity,
          targetMarketName: 'Lasalgaon APMC',
          quantityQuintal: qty,
          askingPrice,
          notes
        })
      });
      setNotes('');
      setMessage('Selling request created and broadcast.');
      loadAll();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleSubmitOffer = async (sr: SellingRequest) => {
    try {
      await apiRequest('/buyers/offers', {
        method: 'POST',
        body: JSON.stringify({
          sellingRequestId: sr.id,
          offerPricePerQuintal: offerPrice[sr.id] || sr.asking_price,
          quantityQuintal: sr.quantity_quintal,
          message: 'Direct offer from Buyer Marketplace'
        })
      });
      setMessage('Offer submitted to farmer.');
      loadAll();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleAcceptOffer = async (offerId: number) => {
    try {
      await apiRequest(`/orders/accept-offer/${offerId}`, { method: 'POST' });
      setMessage('Offer accepted! Order created.');
      loadAll();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const advanceOrder = async (order: Order) => {
    const idx = STAGES.indexOf(order.current_stage);
    if (idx < 0 || idx >= STAGES.length - 1) return;
    const nextStage = STAGES[idx + 1];
    try {
      await apiRequest(`/orders/${order.id}/stage`, {
        method: 'PATCH',
        body: JSON.stringify({ nextStage })
      });
      setMessage(`Order #${order.id} moved to ${nextStage.replace(/_/g, ' ')}.`);
      loadAll();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 text-center text-[#657367]">
        Please sign in to create selling requests and track orders.
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6">
      <div>
        <h1 className="font-heading text-2xl font-bold text-[#123D2B] sm:text-3xl">
          Selling Requests & 8-Stage Order Tracking
        </h1>
        <p className="text-sm text-[#657367]">
          End-to-end transparent workflow from selling request creation to delivery confirmation and settlement.
        </p>
      </div>

      {message && <div role="status" className="rounded-xl bg-[#218653]/15 p-3 text-sm font-semibold text-[#123D2B]">{message}</div>}
      {error && <div role="alert" className="rounded-xl bg-[#D64545]/10 p-3 text-sm text-[#D64545]">{error}</div>}

      {/* Create Selling Request */}
      {(user.role === 'farmer' || user.role === 'fpo') && (
        <form onSubmit={handleCreateRequest} className="ms-card grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label htmlFor="sr-comm" className="mb-1 block text-xs font-semibold text-[#657367]">Commodity</label>
            <select id="sr-comm" value={commodity} onChange={(e) => setCommodity(e.target.value)} className="ms-input">
              <option value="Onion">Onion</option>
              <option value="Tomato">Tomato</option>
              <option value="Soybean">Soybean</option>
              <option value="Wheat">Wheat</option>
              <option value="Tur Dal (Arhar)">Tur Dal (Arhar)</option>
            </select>
          </div>
          <div>
            <label htmlFor="sr-qty" className="mb-1 block text-xs font-semibold text-[#657367]">Quantity (qtl)</label>
            <input id="sr-qty" type="number" min={1} value={qty} onChange={(e) => setQty(Number(e.target.value))} className="ms-input" />
          </div>
          <div>
            <label htmlFor="sr-ask" className="mb-1 block text-xs font-semibold text-[#657367]">Asking Price (₹/qtl)</label>
            <input id="sr-ask" type="number" min={100} value={askingPrice} onChange={(e) => setAskingPrice(Number(e.target.value))} className="ms-input" />
          </div>
          <div>
            <label htmlFor="sr-notes" className="mb-1 block text-xs font-semibold text-[#657367]">Notes</label>
            <input id="sr-notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Grade / pickup info" className="ms-input" />
          </div>
          <div className="flex items-end">
            <button type="submit" className="ms-btn-primary inline-flex w-full items-center justify-center gap-1.5 text-xs">
              <Plus className="h-4 w-4" aria-hidden="true" /> Create Request
            </button>
          </div>
        </form>
      )}

      {/* Orders Timeline */}
      <section className="space-y-4">
        <h2 className="font-heading text-xl font-bold text-[#123D2B]">Active Orders & 8-Stage Timeline</h2>
        {loading ? (
          <p className="text-sm text-[#657367]">Loading orders...</p>
        ) : orders.length === 0 ? (
          <p className="ms-card p-6 text-sm text-[#657367]">No active orders yet. Accept a buyer offer below to create an order.</p>
        ) : (
          <div className="space-y-4">
            {orders.map((ord) => {
              const currentIdx = STAGES.indexOf(ord.current_stage);
              return (
                <div key={ord.id} className="ms-card p-6">
                  <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E3E9DC] pb-4">
                    <div>
                      <h3 className="font-heading text-lg font-bold text-[#123D2B]">
                        Order #{ord.id} — {ord.commodity_name} ({ord.quantity_quintal} qtl)
                      </h3>
                      <p className="text-xs text-[#657367]">
                        Seller: {ord.seller_name} • Buyer: {ord.buyer_name} • Ref: {ord.reference_number}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-heading text-xl font-bold text-[#23834B]">
                        ₹{ord.total_amount.toLocaleString('en-IN')}
                      </p>
                      <p className="text-xs font-semibold uppercase text-[#657367]">
                        Payment: {ord.payment_status}
                      </p>
                    </div>
                  </div>

                  {/* 8-stage stepper */}
                  <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
                    {STAGES.map((st, idx) => {
                      const done = idx <= currentIdx;
                      return (
                        <div
                          key={st}
                          className={`rounded-xl border p-2.5 text-center text-[11px] font-semibold ${
                            done
                              ? 'border-[#218653] bg-[#218653]/10 text-[#123D2B]'
                              : 'border-[#E3E9DC] bg-[#F5F7F1] text-[#657367]'
                          }`}
                        >
                          <div className="mb-1 flex justify-center">
                            {done ? (
                              <CheckCircle2 className="h-4 w-4 text-[#218653]" aria-hidden="true" />
                            ) : (
                              <Circle className="h-4 w-4 text-[#CED8C5]" aria-hidden="true" />
                            )}
                          </div>
                          <span className="capitalize">{st.replace(/_/g, ' ')}</span>
                        </div>
                      );
                    })}
                  </div>

                  {currentIdx < STAGES.length - 1 && (
                    <div className="mt-4 flex justify-end">
                      <button type="button" onClick={() => advanceOrder(ord)} className="ms-btn-primary text-xs">
                        Advance to: {STAGES[currentIdx + 1].replace(/_/g, ' ')} →
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Open Selling Requests & Offers */}
      <section className="space-y-4">
        <h2 className="font-heading text-xl font-bold text-[#123D2B]">Selling Requests & Buyer Offers</h2>
        <div className="grid gap-4 md:grid-cols-2">
          {requests.map((sr) => (
            <div key={sr.id} className="ms-card p-5">
              <div className="flex justify-between">
                <div>
                  <h3 className="font-heading font-bold text-[#123D2B]">
                    {sr.commodity_name} — {sr.quantity_quintal} qtl (Grade {sr.grade})
                  </h3>
                  <p className="text-xs text-[#657367]">
                    Farmer: {sr.farmer_name} • Target: {sr.market_name || 'Open Mandi'}
                  </p>
                </div>
                <span className="font-heading font-bold text-[#23834B]">Ask: ₹{sr.asking_price}/qtl</span>
              </div>

              {/* Offers list */}
              <div className="mt-4 space-y-2">
                {sr.offers.map((o) => (
                  <div key={o.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F5F7F1] p-3 text-xs">
                    <div>
                      <p className="font-semibold text-[#123D2B]">
                        {o.company_name || o.buyer_name} ({o.verification_status})
                      </p>
                      <p className="text-[#657367]">Offer: ₹{o.offer_price_per_quintal}/qtl • Status: {o.status}</p>
                    </div>
                    {o.status !== 'accepted' && (user.role === 'farmer' || user.role === 'fpo' || user.role === 'admin') && (
                      <button
                        type="button"
                        onClick={() => handleAcceptOffer(o.id)}
                        className="ms-btn-primary inline-flex items-center gap-1 px-3 py-1.5 text-xs"
                      >
                        <Handshake className="h-3.5 w-3.5" aria-hidden="true" /> Accept Offer
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {user.role === 'buyer' && (
                <div className="mt-4 flex gap-2 border-t border-[#E3E9DC] pt-3">
                  <input
                    type="number"
                    aria-label={`Offer price for request ${sr.id}`}
                    value={offerPrice[sr.id] ?? sr.asking_price}
                    onChange={(e) => setOfferPrice({ ...offerPrice, [sr.id]: Number(e.target.value) })}
                    className="ms-input"
                  />
                  <button type="button" onClick={() => handleSubmitOffer(sr)} className="ms-btn-secondary shrink-0 text-xs">
                    Submit Offer
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
