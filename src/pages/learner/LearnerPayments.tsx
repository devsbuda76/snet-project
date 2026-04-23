import { useState, useEffect, useCallback } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import { CreditCard, Loader2, CheckCircle, AlertTriangle, Clock, XCircle } from 'lucide-react';
import type { Payment } from '@/types';

const STATUS_CFG: Record<Payment['status'], { label: string; icon: typeof CreditCard; color: string; bg: string }> = {
  paid:    { label: 'Paid',    icon: CheckCircle,   color: 'text-emerald-600', bg: 'bg-emerald-100 dark:bg-emerald-500/20' },
  pending: { label: 'Pending', icon: Clock,          color: 'text-amber-600',  bg: 'bg-amber-100 dark:bg-amber-500/20' },
  overdue: { label: 'Overdue', icon: AlertTriangle,  color: 'text-red-600',    bg: 'bg-red-100 dark:bg-red-500/20' },
};

const LearnerPayments = () => {
  const { user } = useAuth();
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchPayments = useCallback(async () => {
    if (!user?.email) return;
    setLoading(true);
    const { data: students } = await supabase.from('students').select('id').ilike('email', user.email);
    if (students && students.length > 0) {
      const studentId = students[0].id;
      const { data } = await supabase
        .from('payments')
        .select('*')
        .eq('student_id', studentId)
        .order('date', { ascending: false });
      if (data) {
        setPayments(data.map((r: Record<string, unknown>) => ({
          id: String(r.id),
          studentId: String(r.student_id ?? ''),
          description: String(r.description ?? ''),
          amount: Number(r.amount ?? 0),
          date: String(r.date ?? ''),
          status: r.status as Payment['status'],
          billingPeriod: r.billing_period ? String(r.billing_period) : undefined,
        })));
      }
    }
    setLoading(false);
  }, [user?.email]);

  useEffect(() => { fetchPayments(); }, [fetchPayments]);

  const outstanding = payments.filter(p => p.status !== 'paid');
  const paid = payments.filter(p => p.status === 'paid');
  const totalOwed = outstanding.reduce((s, p) => s + p.amount, 0);
  const totalPaid = paid.reduce((s, p) => s + p.amount, 0);

  if (loading) {
    return <DashboardLayout><div className="flex items-center justify-center h-64"><Loader2 className="animate-spin text-primary" size={32} /></div></DashboardLayout>;
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-lg font-bold text-foreground">My Fees</h1>
          <p className="text-[13px] text-muted-foreground mt-0.5">Your tuition invoices and payment status</p>
        </div>

        {/* Summary cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className={`lumina-card p-5 border-l-4 ${totalOwed > 0 ? 'border-l-amber-500' : 'border-l-emerald-500'}`}>
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Outstanding Balance</p>
            <p className={`text-3xl font-black mt-1 ${totalOwed > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
              R {totalOwed.toLocaleString('en-ZA')}
            </p>
            <p className="text-xs text-muted-foreground mt-1">{outstanding.length} invoice{outstanding.length !== 1 ? 's' : ''} unpaid</p>
          </div>
          <div className="lumina-card p-5 border-l-4 border-l-emerald-500">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Total Paid</p>
            <p className="text-3xl font-black mt-1 text-emerald-600">R {totalPaid.toLocaleString('en-ZA')}</p>
            <p className="text-xs text-muted-foreground mt-1">{paid.length} payment{paid.length !== 1 ? 's' : ''} made</p>
          </div>
          <div className="lumina-card p-5 border-l-4 border-l-primary">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Total Invoiced</p>
            <p className="text-3xl font-black mt-1 text-foreground">R {(totalOwed + totalPaid).toLocaleString('en-ZA')}</p>
            <p className="text-xs text-muted-foreground mt-1">{payments.length} invoice{payments.length !== 1 ? 's' : ''} total</p>
          </div>
        </div>

        {/* Outstanding invoices */}
        {outstanding.length > 0 && (
          <div className="lumina-card overflow-hidden">
            <div className="lumina-card-header flex items-center gap-2">
              <AlertTriangle size={14} className="text-amber-500" />
              <h2 className="text-sm font-semibold text-foreground">Outstanding Invoices</h2>
            </div>
            <div className="divide-y divide-border/30">
              {outstanding.map(p => {
                const cfg = STATUS_CFG[p.status];
                return (
                  <div key={p.id} className="px-4 py-3 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${cfg.bg}`}>
                        <cfg.icon size={15} className={cfg.color} />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-foreground">{p.description}</p>
                        <p className="text-xs text-muted-foreground">{p.date}{p.billingPeriod ? ` · ${p.billingPeriod}` : ''}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold tabular-nums text-foreground">R {p.amount.toLocaleString('en-ZA')}</p>
                      <span className={`text-[10px] font-bold uppercase tracking-wider ${cfg.color}`}>{cfg.label}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* All payments */}
        <div className="lumina-card overflow-hidden">
          <div className="lumina-card-header flex items-center gap-2">
            <CreditCard size={14} className="text-primary" />
            <h2 className="text-sm font-semibold text-foreground">Payment History</h2>
          </div>
          {payments.length > 0 ? (
            <div className="divide-y divide-border/30">
              {payments.map(p => {
                const cfg = STATUS_CFG[p.status];
                return (
                  <div key={p.id} className="px-4 py-3 flex items-center justify-between hover:bg-muted/10 transition-colors">
                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${cfg.bg}`}>
                        <cfg.icon size={15} className={cfg.color} />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-foreground">{p.description}</p>
                        <p className="text-xs text-muted-foreground">{p.date}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold tabular-nums text-foreground">R {p.amount.toLocaleString('en-ZA')}</p>
                      <span className={`text-[10px] font-bold uppercase tracking-wider ${cfg.color}`}>{cfg.label}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-10 text-center">
              <XCircle size={28} className="mx-auto text-muted-foreground/40 mb-2" />
              <p className="text-sm text-muted-foreground">No payment records found.</p>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
};

export default LearnerPayments;
