import React, { useState } from 'react';
import { Calculator, AlertTriangle, Award } from 'lucide-react';
import { apiRequest } from '../services/api';

interface ComparisonResult {
  market: string;
  state: string;
  district: string;
  modalPrice: number;
  quantityQuintal: number;
  grossSellingValue: number;
  totalExpenses: number;
  netRealization: number;
  netPerQuintal: number;
  differenceFromLowest: number;
  isHighestEstimatedNet: boolean;
  source: string;
  priceDate: string;
  lastUpdated: string;
}

export function PriceComparisonPage() {
  const [commodity, setCommodity] = useState('Onion');
  const [quantity, setQuantity] = useState(25);
  const [grade, setGrade] = useState('A');
  const [origin, setOrigin] = useState('Lasalgaon, Nashik');

  const [mandis, setMandis] = useState([
    { market: 'Lasalgaon APMC', transportationCost: 1200, handlingCost: 750, otherCosts: 200 },
    { market: 'Pune Market Yard', transportationCost: 3400, handlingCost: 900, otherCosts: 300 },
    { market: 'Mumbai Vashi APMC', transportationCost: 4800, handlingCost: 1100, otherCosts: 400 }
  ]);

  const [results, setResults] = useState<ComparisonResult[]>([]);
  const [disclaimer, setDisclaimer] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleCalculate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<{ results: ComparisonResult[]; disclaimer: string }>('/markets/compare', {
        method: 'POST',
        body: JSON.stringify({
          commodity,
          quantityQuintal: quantity,
          grade,
          originLocation: origin,
          destinationMandis: mandis
        })
      });
      setResults(res.results);
      setDisclaimer(res.disclaimer);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const updateMandiCost = (idx: number, field: 'transportationCost' | 'handlingCost' | 'otherCosts', val: number) => {
    setMandis((prev) => prev.map((m, i) => (i === idx ? { ...m, [field]: val } : m)));
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <div>
        <h1 className="font-heading text-2xl font-bold text-[#123D2B] sm:text-3xl">
          Smart Mandi Net Realization Comparison
        </h1>
        <p className="text-sm text-[#657367]">
          Net Realization = Gross Selling Value − Transportation Cost − Handling Cost − Other Expenses.
        </p>
      </div>

      <form onSubmit={handleCalculate} className="ms-card space-y-6 p-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="cmp-comm" className="mb-1 block text-sm font-semibold">Commodity</label>
            <select id="cmp-comm" value={commodity} onChange={(e) => setCommodity(e.target.value)} className="ms-input">
              <option value="Onion">Onion</option>
              <option value="Tomato">Tomato</option>
              <option value="Potato">Potato</option>
              <option value="Soybean">Soybean</option>
              <option value="Wheat">Wheat</option>
              <option value="Tur Dal (Arhar)">Tur Dal (Arhar)</option>
              <option value="Cotton">Cotton</option>
            </select>
          </div>
          <div>
            <label htmlFor="cmp-qty" className="mb-1 block text-sm font-semibold">Quantity (Quintals)</label>
            <input
              id="cmp-qty"
              type="number"
              min={1}
              value={quantity}
              onChange={(e) => setQuantity(Number(e.target.value))}
              className="ms-input"
              required
            />
          </div>
          <div>
            <label htmlFor="cmp-grade" className="mb-1 block text-sm font-semibold">Grade</label>
            <select id="cmp-grade" value={grade} onChange={(e) => setGrade(e.target.value)} className="ms-input">
              <option value="A">Grade A</option>
              <option value="B">Grade B</option>
            </select>
          </div>
          <div>
            <label htmlFor="cmp-origin" className="mb-1 block text-sm font-semibold">Current Location</label>
            <input id="cmp-origin" value={origin} onChange={(e) => setOrigin(e.target.value)} className="ms-input" />
          </div>
        </div>

        <div className="space-y-3">
          <h2 className="font-heading text-base font-bold text-[#123D2B]">Destination Mandis & Estimated Costs (₹)</h2>
          <div className="grid gap-4 lg:grid-cols-3">
            {mandis.map((m, idx) => (
              <div key={m.market} className="rounded-xl border border-[#E3E9DC] bg-[#F5F7F1] p-4 space-y-2.5">
                <p className="font-semibold text-[#123D2B]">{m.market}</p>
                <div>
                  <label className="text-xs text-[#657367]">Transportation Cost (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={m.transportationCost}
                    onChange={(e) => updateMandiCost(idx, 'transportationCost', Number(e.target.value))}
                    className="ms-input mt-0.5"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs text-[#657367]">Handling (₹)</label>
                    <input
                      type="number"
                      min={0}
                      value={m.handlingCost}
                      onChange={(e) => updateMandiCost(idx, 'handlingCost', Number(e.target.value))}
                      className="ms-input mt-0.5"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-[#657367]">Other (₹)</label>
                    <input
                      type="number"
                      min={0}
                      value={m.otherCosts}
                      onChange={(e) => updateMandiCost(idx, 'otherCosts', Number(e.target.value))}
                      className="ms-input mt-0.5"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <button type="submit" disabled={loading} className="ms-btn-primary inline-flex items-center gap-2">
          <Calculator className="h-4 w-4" aria-hidden="true" />
          {loading ? 'Calculating...' : 'Compare Net Realization'}
        </button>
      </form>

      {error && (
        <div role="alert" className="rounded-xl border border-[#D64545]/40 bg-[#D64545]/10 p-4 text-sm text-[#D64545]">
          {error}
        </div>
      )}

      {results.length > 0 && (
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            {results.map((r) => (
              <div
                key={r.market}
                className={`ms-card p-5 ${
                  r.isHighestEstimatedNet ? 'border-2 border-[#23834B] ring-2 ring-[#B9DBA5]/50' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-heading text-lg font-bold text-[#123D2B]">{r.market}</h3>
                    <p className="text-xs text-[#657367]">{r.district}, {r.state}</p>
                  </div>
                  {r.isHighestEstimatedNet && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#218653] px-2.5 py-1 text-[11px] font-bold text-white">
                      <Award className="h-3.5 w-3.5" aria-hidden="true" /> Highest Est. Net
                    </span>
                  )}
                </div>
                <dl className="mt-4 space-y-2 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-[#657367]">Modal Price</dt>
                    <dd className="font-semibold">₹{r.modalPrice.toLocaleString('en-IN')}/qtl</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#657367]">Gross Value</dt>
                    <dd className="font-semibold">₹{r.grossSellingValue.toLocaleString('en-IN')}</dd>
                  </div>
                  <div className="flex justify-between text-[#D64545]">
                    <dt>Estimated Expenses</dt>
                    <dd>- ₹{r.totalExpenses.toLocaleString('en-IN')}</dd>
                  </div>
                  <div className="flex justify-between border-t border-[#E3E9DC] pt-2 text-base font-bold text-[#123D2B]">
                    <dt>Est. Net Realization</dt>
                    <dd className="text-[#23834B]">₹{r.netRealization.toLocaleString('en-IN')}</dd>
                  </div>
                  <div className="flex justify-between text-xs text-[#657367]">
                    <dt>Diff. vs lowest option</dt>
                    <dd>+₹{r.differenceFromLowest.toLocaleString('en-IN')}</dd>
                  </div>
                </dl>
                <p className="mt-3 text-[11px] text-[#657367]">
                  Source: {r.source} • Date: {r.priceDate} • Updated: {new Date(r.lastUpdated).toLocaleString('en-IN')}
                </p>
              </div>
            ))}
          </div>

          <div className="flex items-start gap-2.5 rounded-xl border border-[#F4B942]/60 bg-[#F4B942]/15 p-4 text-xs text-[#18251C]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#9A6B00]" aria-hidden="true" />
            <p>{disclaimer}</p>
          </div>
        </div>
      )}
    </div>
  );
}
