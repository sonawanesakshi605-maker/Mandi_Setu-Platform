import { useEffect, useState } from 'react';
import { ShieldCheck, XCircle, Database } from 'lucide-react';
import { apiRequest } from '../services/api';
import { useAuth } from '../context/AuthContext';

interface AdminOverview {
  analytics: {
    totalUsers: number;
    totalFarmers: number;
    verifiedBuyers: number;
    pendingBuyers: number;
    totalFpos: number;
    totalTransactions: number;
  };
  buyers: {
    user_id: number;
    company_name: string;
    contact_name: string;
    gst_number: string;
    apmc_license: string;
    verification_status: string;
  }[];
  fpos: { id: number; name: string; district: string; member_count: number; total_quantity: number; status: string }[];
  transactions: { id: number; reference_number: string; commodity_name: string; amount: number; status: string; seller_name: string; buyer_name: string }[];
  issues: { id: number; subject: string; description: string; status: string; reporter_name: string }[];
  dataSources: { name: string; status: string; detail: string }[];
}

export function AdminDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState<AdminOverview | null>(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  const load = () => {
    apiRequest<AdminOverview>('/admin/overview')
      .then(setData)
      .catch((err) => setError((err as Error).message));
  };

  useEffect(() => {
    if (user?.role === 'admin') load();
  }, [user]);

  const verifyBuyer = async (userId: number, status: 'verified' | 'rejected') => {
    try {
      await apiRequest(`/admin/buyers/${userId}/verify`, {
        method: 'PATCH',
        body: JSON.stringify({ status, remarks: `Reviewed by ${user?.name}` })
      });
      setMsg(`Buyer #${userId} marked as ${status}.`);
      load();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const resolveIssue = async (id: number) => {
    try {
      await apiRequest(`/admin/issues/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'resolved' })
      });
      load();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  if (!user || user.role !== 'admin') {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 text-center text-[#D64545]">
        Admin authorization required to view this dashboard.
      </div>
    );
  }

  if (error) return <div className="p-8 text-center text-[#D64545]">{error}</div>;
  if (!data) return <div className="p-8 text-center text-[#657367]">Loading admin analytics...</div>;

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <div>
        <h1 className="font-heading text-2xl font-bold text-[#123D2B] sm:text-3xl">Admin Governance Dashboard</h1>
        <p className="text-sm text-[#657367]">Manage buyer verifications, FPO groups, transactions, reported issues, and data sources.</p>
      </div>

      {msg && <div role="status" className="rounded-xl bg-[#218653]/15 p-3 text-sm font-semibold text-[#123D2B]">{msg}</div>}

      {/* Analytics */}
      <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {[
          { label: 'Total Users', val: data.analytics.totalUsers },
          { label: 'Farmers', val: data.analytics.totalFarmers },
          { label: 'Verified Buyers', val: data.analytics.verifiedBuyers },
          { label: 'Pending Buyers', val: data.analytics.pendingBuyers },
          { label: 'FPO Groups', val: data.analytics.totalFpos },
          { label: 'Transactions', val: data.analytics.totalTransactions }
        ].map((k) => (
          <div key={k.label} className="ms-card p-4">
            <p className="text-xs font-semibold text-[#657367]">{k.label}</p>
            <p className="font-heading mt-1 text-2xl font-bold text-[#123D2B]">{k.val}</p>
          </div>
        ))}
      </div>

      {/* Buyer Verification Queue */}
      <div className="ms-card p-6">
        <h2 className="font-heading mb-4 text-lg font-bold text-[#123D2B]">Buyer Verification Management</h2>
        <div className="space-y-3">
          {data.buyers.map((b) => (
            <div key={b.user_id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E3E9DC] p-4 text-sm">
              <div>
                <p className="font-bold text-[#123D2B]">{b.company_name}</p>
                <p className="text-xs text-[#657367]">
                  Contact: {b.contact_name} • GST: {b.gst_number || 'N/A'} • APMC: {b.apmc_license || 'N/A'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-[#F5F7F1] px-3 py-1 text-xs font-bold uppercase">{b.verification_status}</span>
                {b.verification_status !== 'verified' && (
                  <button
                    type="button"
                    onClick={() => verifyBuyer(b.user_id, 'verified')}
                    className="ms-btn-primary inline-flex items-center gap-1 px-3 py-1.5 text-xs"
                  >
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" /> Verify
                  </button>
                )}
                {b.verification_status !== 'rejected' && (
                  <button
                    type="button"
                    onClick={() => verifyBuyer(b.user_id, 'rejected')}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#D64545] px-3 py-1.5 text-xs font-semibold text-[#D64545]"
                  >
                    <XCircle className="h-4 w-4" aria-hidden="true" /> Reject
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Data Source Status & Issues */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="ms-card p-6">
          <div className="mb-3 flex items-center gap-2">
            <Database className="h-5 w-5 text-[#23834B]" aria-hidden="true" />
            <h2 className="font-heading text-lg font-bold text-[#123D2B]">API & Data Source Status</h2>
          </div>
          <div className="space-y-2.5">
            {data.dataSources.map((ds) => (
              <div key={ds.name} className="flex items-center justify-between rounded-xl bg-[#F5F7F1] p-3 text-sm">
                <div>
                  <p className="font-semibold text-[#123D2B]">{ds.name}</p>
                  <p className="text-xs text-[#657367]">{ds.detail}</p>
                </div>
                <span className="rounded-full bg-white px-2.5 py-1 text-xs font-bold uppercase text-[#123D2B]">
                  {ds.status}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="ms-card p-6">
          <h2 className="font-heading mb-3 text-lg font-bold text-[#123D2B]">Reported Issues</h2>
          <div className="space-y-2.5">
            {data.issues.map((iss) => (
              <div key={iss.id} className="flex items-center justify-between gap-2 rounded-xl border border-[#E3E9DC] p-3 text-sm">
                <div>
                  <p className="font-semibold text-[#123D2B]">{iss.subject}</p>
                  <p className="text-xs text-[#657367]">{iss.description}</p>
                </div>
                {iss.status !== 'resolved' ? (
                  <button type="button" onClick={() => resolveIssue(iss.id)} className="ms-btn-secondary shrink-0 px-3 py-1 text-xs">
                    Mark Resolved
                  </button>
                ) : (
                  <span className="text-xs font-bold uppercase text-[#218653]">Resolved</span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
