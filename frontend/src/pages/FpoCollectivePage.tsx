import React, { useEffect, useState } from 'react';
import { Users, PlusCircle, PackageCheck } from 'lucide-react';
import { apiRequest } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useRealtime } from '../context/RealtimeContext';

interface FpoMember {
  id: number;
  member_name: string;
  role_in_fpo: string;
  contributed_commodity: string;
  contributed_quantity_quintal: number;
  quality_grade: string;
}

interface FpoGroup {
  id: number;
  name: string;
  registration_number: string;
  state: string;
  district: string;
  lead_name: string;
  focus_commodities: string;
  description: string;
  target_quantity_quintal: number;
  total_quantity_quintal: number;
  member_count: number;
  status: string;
  members: FpoMember[];
}

export function FpoCollectivePage() {
  const { user } = useAuth();
  const { lastEvent } = useRealtime();
  const [groups, setGroups] = useState<FpoGroup[]>([]);
  const [marketBenchmarks, setMarketBenchmarks] = useState<{ id: number; commodity: string; market: string; modal_price: number; unit: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  // Create FPO form
  const [newName, setNewName] = useState('');
  const [newDistrict, setNewDistrict] = useState('Nashik');
  const [newCommodities] = useState('Onion, Soybean');
  const [newTarget, setNewTarget] = useState(200);

  // Join / Contribute state
  const [contribQty, setContribQty] = useState<Record<number, number>>({});
  const [contribGrade, setContribGrade] = useState<Record<number, string>>({});

  const loadGroups = () => {
    apiRequest<{ groups: FpoGroup[] }>('/fpo')
      .then((res) => setGroups(res.groups))
      .catch((err) => setError((err as Error).message))
      .finally(() => setLoading(false));

    apiRequest<{ records: { id: number; commodity: string; market: string; modal_price: number; unit: string }[] }>('/markets/prices?limit=4')
      .then((res) => setMarketBenchmarks(res.records))
      .catch(() => {});
  };

  useEffect(() => {
    loadGroups();
  }, [lastEvent]);

  const handleCreateFpo = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      await apiRequest('/fpo', {
        method: 'POST',
        body: JSON.stringify({
          name: newName,
          state: 'Maharashtra',
          district: newDistrict,
          focusCommodities: newCommodities,
          targetQuantityQuintal: newTarget
        })
      });
      setNewName('');
      setMessage('FPO group created successfully.');
      loadGroups();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleJoinContribute = async (fpoId: number) => {
    setError('');
    setMessage('');
    try {
      const res = await apiRequest<{ message: string }>(`/fpo/${fpoId}/join`, {
        method: 'POST',
        body: JSON.stringify({
          quantityQuintal: contribQty[fpoId] || 15,
          qualityGrade: contribGrade[fpoId] || 'Grade A'
        })
      });
      setMessage(res.message);
      loadGroups();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleBulkSell = async (fpoId: number, commodityName: string) => {
    setError('');
    setMessage('');
    try {
      const res = await apiRequest<{ message: string; totalQuantityQuintal: number }>(`/fpo/${fpoId}/bulk-sell`, {
        method: 'POST',
        body: JSON.stringify({
          commodityName: commodityName.split(',')[0].trim(),
          askingPrice: 2680
        })
      });
      setMessage(`${res.message} (${res.totalQuantityQuintal} Quintals)`);
      loadGroups();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <div>
        <h1 className="font-heading text-2xl font-bold text-[#123D2B] sm:text-3xl">
          Collective Selling & FPO Groups
        </h1>
        <p className="text-sm text-[#657367]">
          Pool produce with nearby farmers, track member contributions transparently, and create bulk selling requests for better buyer rates.
        </p>
      </div>

      {message && <div role="status" className="rounded-xl bg-[#218653]/15 p-3 text-sm font-semibold text-[#123D2B]">{message}</div>}
      {error && <div role="alert" className="rounded-xl bg-[#D64545]/10 p-3 text-sm text-[#D64545]">{error}</div>}

      {marketBenchmarks.length > 0 && (
        <div className="ms-card p-4">
          <p className="mb-2 text-xs font-bold uppercase tracking-wider text-[#657367]">
            Current Commodity Price Benchmarks for Collective Negotiation
          </p>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {marketBenchmarks.map((b) => (
              <div key={b.id} className="flex items-center justify-between rounded-lg bg-[#F5F7F1] px-3 py-2 text-xs">
                <span className="font-semibold text-[#123D2B]">{b.commodity} ({b.market})</span>
                <span className="font-bold text-[#23834B]">₹{b.modal_price}/{b.unit}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Create FPO */}
      {user && (
        <form onSubmit={handleCreateFpo} className="ms-card grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <label htmlFor="fpo-name" className="mb-1 block text-xs font-semibold text-[#657367]">New FPO Group Name</label>
            <input
              id="fpo-name"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g., Sinnar Onion Growers FPO"
              className="ms-input"
            />
          </div>
          <div>
            <label htmlFor="fpo-dist" className="mb-1 block text-xs font-semibold text-[#657367]">District</label>
            <input id="fpo-dist" required value={newDistrict} onChange={(e) => setNewDistrict(e.target.value)} className="ms-input" />
          </div>
          <div>
            <label htmlFor="fpo-target" className="mb-1 block text-xs font-semibold text-[#657367]">Target (Quintal)</label>
            <input id="fpo-target" type="number" min={10} value={newTarget} onChange={(e) => setNewTarget(Number(e.target.value))} className="ms-input" />
          </div>
          <div className="flex items-end">
            <button type="submit" className="ms-btn-primary inline-flex w-full items-center justify-center gap-1.5 text-sm">
              <PlusCircle className="h-4 w-4" aria-hidden="true" /> Create FPO
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <p className="text-center text-sm text-[#657367]">Loading FPO groups...</p>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          {groups.map((g) => {
            const pct = Math.min(100, Math.round((g.total_quantity_quintal / Math.max(1, g.target_quantity_quintal)) * 100));
            return (
              <div key={g.id} className="ms-card flex flex-col justify-between p-6">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="font-heading text-xl font-bold text-[#123D2B]">{g.name}</h2>
                      <p className="text-xs text-[#657367]">
                        Reg: {g.registration_number} • {g.district}, {g.state} • Lead: {g.lead_name}
                      </p>
                    </div>
                    <span className="rounded-full bg-[#B9DBA5]/50 px-3 py-1 text-xs font-bold uppercase text-[#123D2B]">
                      {g.status}
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-[#657367]">{g.description || `Focus: ${g.focus_commodities}`}</p>

                  {/* Progress bar */}
                  <div className="mt-4">
                    <div className="flex justify-between text-xs font-semibold">
                      <span className="text-[#123D2B]">Pooled: {g.total_quantity_quintal} / {g.target_quantity_quintal} Quintal</span>
                      <span className="text-[#23834B]">{pct}%</span>
                    </div>
                    <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-[#E3E9DC]">
                      <div className="h-full rounded-full bg-[#23834B]" style={{ width: `${pct}%` }} />
                    </div>
                  </div>

                  {/* Member Contributions */}
                  <div className="mt-4 space-y-1.5">
                    <p className="flex items-center gap-1.5 text-xs font-bold uppercase text-[#657367]">
                      <Users className="h-3.5 w-3.5" aria-hidden="true" /> Member Contributions ({g.member_count})
                    </p>
                    {g.members.map((m) => (
                      <div key={m.id} className="flex justify-between rounded-lg bg-[#F5F7F1] px-3 py-1.5 text-xs">
                        <span>{m.member_name} ({m.role_in_fpo})</span>
                        <span className="font-semibold text-[#123D2B]">
                          {m.contributed_commodity}: {m.contributed_quantity_quintal} qtl ({m.quality_grade})
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {user && (
                  <div className="mt-5 space-y-3 border-t border-[#E3E9DC] pt-4">
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        min={1}
                        aria-label={`Quantity in quintals for ${g.name}`}
                        placeholder="Qty (Quintal)"
                        value={contribQty[g.id] ?? 15}
                        onChange={(e) => setContribQty({ ...contribQty, [g.id]: Number(e.target.value) })}
                        className="ms-input"
                      />
                      <select
                        aria-label={`Grade for ${g.name}`}
                        value={contribGrade[g.id] ?? 'Grade A'}
                        onChange={(e) => setContribGrade({ ...contribGrade, [g.id]: e.target.value })}
                        className="ms-input"
                      >
                        <option value="Grade A">Grade A</option>
                        <option value="Grade B">Grade B</option>
                      </select>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleJoinContribute(g.id)}
                        className="ms-btn-secondary flex-1 text-xs"
                      >
                        Join / Add Produce
                      </button>
                      <button
                        type="button"
                        onClick={() => handleBulkSell(g.id, g.focus_commodities)}
                        className="ms-btn-primary inline-flex flex-1 items-center justify-center gap-1 text-xs"
                      >
                        <PackageCheck className="h-4 w-4" aria-hidden="true" /> Create Bulk Sell Request
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
