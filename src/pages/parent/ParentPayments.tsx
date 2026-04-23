import { useState, useEffect, useCallback, useMemo } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import { CreditCard, Loader2, Users, CheckCircle, Clock, AlertTriangle, TrendingUp, ChevronDown, ChevronUp, Receipt, Target } from 'lucide-react';
import type { Student, Payment, StudentFee } from '@/types';

function mapStudent(r: Record<string, unknown>): Student {
  return {
    id: String(r.id), name: String(r.name), email: String(r.email),
    grade: String(r.grade ?? ''), status: r.status as Student['status'],
    attendance: Number(r.attendance ?? 0), averageGrade: Number(r.average_grade ?? 0),
    lastLogin: String(r.last_login ?? 'Never'), dateOfBirth: String(r.date_of_birth ?? ''),
    gender: String(r.gender ?? ''), idNumber: String(r.id_number ?? ''), phone: String(r.phone ?? ''),
    subjects: Array.isArray(r.subjects) ? (r.subjects as string[]) : [],
    homeLanguage: String(r.home_language ?? ''), parentId: r.parent_id ? String(r.parent_id) : undefined,
    parentName: String(r.parent_name ?? ''), parentEmail: String(r.parent_email ?? ''),
    parentPhone: String(r.parent_phone ?? ''), parentRelationship: String(r.parent_relationship ?? ''),
    address: String(r.address ?? ''),
    city: String(r.city ?? ''), province: String(r.province ?? ''),
    postalCode: String(r.postal_code ?? ''), medicalAid: String(r.medical_aid ?? ''),
    allergies: String(r.allergies ?? ''),
    photoUrl: r.photo_url ? String(r.photo_url) : undefined,
    cardColor: r.card_color ? String(r.card_color) : undefined,
  };
}

function mapPayment(r: Record<string, unknown>): Payment {
  return {
    id: String(r.id), amount: Number(r.amount ?? 0),
    status: r.status as Payment['status'], date: String(r.date ?? r.created_at ?? ''),
    description: String(r.description ?? ''), studentId: String(r.student_id ?? ''),
    studentName: String(r.student_name ?? ''),
    billingPeriod: r.billing_period ? String(r.billing_period) : undefined,
    paymentMethod: r.payment_method ? String(r.payment_method) : undefined,
    referenceNumber: r.reference_number ? String(r.reference_number) : undefined,
    notes: r.notes ? String(r.notes) : undefined,
    discount: r.discount ? Number(r.discount) : 0,
  };
}

const PERIOD_LABELS: Record<string, string> = {
  term_1: 'Term 1', term_2: 'Term 2', term_3: 'Term 3', term_4: 'Term 4',
  semester_1: 'Semester 1', semester_2: 'Semester 2',
  trimester_1: 'Trimester 1', trimester_2: 'Trimester 2', trimester_3: 'Trimester 3',
  annual: 'Annual',
};
const periodLabel = (val?: string) => (val && PERIOD_LABELS[val]) || val || '';

const METHOD_LABELS: Record<string, string> = {
  cash: 'Cash', eft: 'EFT', card: 'Card', debit_order: 'Debit Order', bank_deposit: 'Bank Deposit', other: 'Other',
};
const methodLabel = (val?: string) => (val && METHOD_LABELS[val]) || val || '';

function mapStudentFee(r: Record<string, unknown>): StudentFee {
  return {
    id: String(r.id), schoolId: r.school_id ? String(r.school_id) : undefined,
    studentId: String(r.student_id ?? ''), studentName: r.student_name ? String(r.student_name) : undefined,
    description: String(r.description ?? ''), totalAmount: Number(r.total_amount ?? 0),
    billingPeriod: r.billing_period ? String(r.billing_period) : undefined,
    dueDate: r.due_date ? String(r.due_date) : undefined,
    notes: r.notes ? String(r.notes) : undefined,
    createdAt: r.created_at ? String(r.created_at) : undefined,
    updatedAt: r.updated_at ? String(r.updated_at) : undefined,
  };
}

const ParentPayments = () => {
  const { user } = useAuth();
  const [children, setChildren] = useState<Student[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [studentFees, setStudentFees] = useState<StudentFee[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedChild, setSelectedChild] = useState<string>('');

  const fetchData = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    const { data: kids } = await supabase.from('students').select('*').eq('parent_id', user.id);
    const mapped = kids ? kids.map(r => mapStudent(r as Record<string, unknown>)) : [];
    setChildren(mapped);
    if (mapped.length > 0) {
      const ids = mapped.map(c => c.id);
      const [{ data: pays }, { data: fees }] = await Promise.all([
        supabase.from('payments').select('*').in('student_id', ids).order('date', { ascending: false }),
        supabase.from('student_fees').select('*').in('student_id', ids).order('created_at', { ascending: false }),
      ]);
      if (pays) setPayments(pays.map(r => mapPayment(r as Record<string, unknown>)));
      if (fees) setStudentFees(fees.map(r => mapStudentFee(r as Record<string, unknown>)));
    }
    setLoading(false);
  }, [user?.id]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const filtered = selectedChild ? payments.filter(p => p.studentId === selectedChild) : payments;
  const totalPaid = filtered.filter(p => p.status === 'paid').reduce((s, p) => s + p.amount, 0);
  const totalPending = filtered.filter(p => p.status === 'pending' || p.status === 'overdue').reduce((s, p) => s + p.amount, 0);
  const totalBilled = filtered.reduce((s, p) => s + p.amount, 0);
  const collectionPct = totalBilled > 0 ? Math.round((totalPaid / totalBilled) * 100) : 0;
  const overduePayments = filtered.filter(p => p.status === 'overdue');
  const pendingPayments = filtered.filter(p => p.status === 'pending');
  const paidPayments = filtered.filter(p => p.status === 'paid');

  // Group payments by month
  const monthlyGroups = useMemo(() => {
    const groups: Record<string, Payment[]> = {};
    filtered.forEach(p => {
      const d = new Date(p.date);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (!groups[key]) groups[key] = [];
      groups[key].push(p);
    });
    return Object.entries(groups).sort(([a], [b]) => b.localeCompare(a));
  }, [filtered]);

  // Per-child breakdown
  const childBreakdown = useMemo(() => {
    if (children.length <= 1) return [];
    return children.map(c => {
      const childPayments = payments.filter(p => p.studentId === c.id);
      const paid = childPayments.filter(p => p.status === 'paid').reduce((s, p) => s + p.amount, 0);
      const due = childPayments.filter(p => p.status !== 'paid').reduce((s, p) => s + p.amount, 0);
      return { child: c, paid, due, count: childPayments.length };
    });
  }, [children, payments]);

  const getDaysOverdue = (dateStr: string) => {
    const d = new Date(dateStr);
    const now = new Date();
    const diff = Math.floor((now.getTime() - d.getTime()) / (1000 * 60 * 60 * 24));
    return diff > 0 ? diff : 0;
  };

  const [expandedMonth, setExpandedMonth] = useState<string | null>(null);

  // Account balance computed from student fees
  const accountStatements = useMemo(() => {
    const filteredFees = selectedChild ? studentFees.filter(f => f.studentId === selectedChild) : studentFees;
    return filteredFees.map(fee => {
      const matchingPayments = payments.filter(p =>
        p.studentId === fee.studentId && p.status === 'paid' &&
        (!fee.billingPeriod || p.billingPeriod === fee.billingPeriod)
      );
      const totalPaidForFee = matchingPayments.reduce((s, p) => s + (p.amount - (p.discount ?? 0)), 0);
      const balance = fee.totalAmount - totalPaidForFee;
      const paidPercent = fee.totalAmount > 0 ? Math.min(100, Math.round((totalPaidForFee / fee.totalAmount) * 100)) : 0;
      const child = children.find(c => c.id === fee.studentId);
      return { fee, totalPaid: totalPaidForFee, balance, paidPercent, child, payments: matchingPayments };
    });
  }, [studentFees, payments, children, selectedChild]);

  // Per-period balance breakdown
  const periodBalances = useMemo(() => {
    const periods: Record<string, { billed: number; paid: number; payments: Payment[] }> = {};
    filtered.forEach(p => {
      if (!p.billingPeriod) return;
      if (!periods[p.billingPeriod]) periods[p.billingPeriod] = { billed: 0, paid: 0, payments: [] };
      periods[p.billingPeriod].billed += p.amount;
      if (p.status === 'paid') periods[p.billingPeriod].paid += p.amount;
      periods[p.billingPeriod].payments.push(p);
    });
    return Object.entries(periods).sort(([a], [b]) => a.localeCompare(b));
  }, [filtered]);

  if (loading) {
    return <DashboardLayout><div className="flex items-center justify-center h-64"><Loader2 className="animate-spin text-primary" size={32} /></div></DashboardLayout>;
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-foreground">Tuition & Payments</h1>
            <p className="text-[13px] text-muted-foreground mt-0.5">Track your children's school fees and payment status</p>
          </div>
          {children.length > 1 && (
            <select value={selectedChild} onChange={e => setSelectedChild(e.target.value)} className="lumina-input text-sm py-1.5 max-w-[180px]">
              <option value="">All children</option>
              {children.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          )}
        </div>

        {children.length > 0 ? (
          <>
            {/* Financial Overview */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="lumina-card p-4">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-8 h-8 rounded-lg bg-emerald-100 flex items-center justify-center">
                    <CheckCircle size={16} className="text-emerald-600" />
                  </div>
                  <span className="text-xs text-muted-foreground font-medium">Total Paid</span>
                </div>
                <p className="text-2xl font-bold text-emerald-600">R{totalPaid.toLocaleString('en-ZA')}</p>
              </div>
              <div className="lumina-card p-4">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-8 h-8 rounded-lg bg-amber-100 flex items-center justify-center">
                    <Clock size={16} className="text-amber-600" />
                  </div>
                  <span className="text-xs text-muted-foreground font-medium">Outstanding</span>
                </div>
                <p className="text-2xl font-bold text-amber-600">R{totalPending.toLocaleString('en-ZA')}</p>
              </div>
              <div className="lumina-card p-4">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-8 h-8 rounded-lg bg-red-100 flex items-center justify-center">
                    <AlertTriangle size={16} className="text-red-600" />
                  </div>
                  <span className="text-xs text-muted-foreground font-medium">Overdue</span>
                </div>
                <p className="text-2xl font-bold text-red-600">{overduePayments.length}</p>
              </div>
              <div className="lumina-card p-4">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center">
                    <TrendingUp size={16} className="text-blue-600" />
                  </div>
                  <span className="text-xs text-muted-foreground font-medium">Paid Progress</span>
                </div>
                <p className="text-2xl font-bold text-blue-600">{collectionPct}%</p>
              </div>
            </div>

            {/* Account Balance - Fee Statements */}
            {accountStatements.length > 0 && (
              <div className="lumina-card p-5 border-l-4 border-l-primary">
                <h2 className="text-sm font-semibold text-foreground flex items-center gap-2 mb-4">
                  <Target size={16} className="text-primary" /> Account Balance
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {accountStatements.map(({ fee, totalPaid: feePaid, balance, paidPercent, child }) => (
                    <div key={fee.id} className="p-4 rounded-xl border border-border/50 bg-card/30 space-y-3">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                          <span className="text-sm font-bold text-primary">{(child?.name ?? fee.studentName ?? '?').charAt(0)}</span>
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-foreground truncate">{child?.name ?? fee.studentName}</p>
                          <p className="text-xs text-muted-foreground">{fee.description}{fee.billingPeriod ? ` · ${periodLabel(fee.billingPeriod)}` : ''}</p>
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-center">
                        <div>
                          <p className="text-[10px] text-muted-foreground uppercase font-medium">Total Fee</p>
                          <p className="text-sm font-bold text-foreground">R{fee.totalAmount.toLocaleString('en-ZA')}</p>
                        </div>
                        <div>
                          <p className="text-[10px] text-muted-foreground uppercase font-medium">Paid</p>
                          <p className="text-sm font-bold text-emerald-600">R{feePaid.toLocaleString('en-ZA')}</p>
                        </div>
                        <div>
                          <p className="text-[10px] text-muted-foreground uppercase font-medium">Balance</p>
                          <p className={`text-sm font-bold ${balance <= 0 ? 'text-emerald-600' : 'text-amber-600'}`}>
                            R{Math.abs(balance).toLocaleString('en-ZA')}
                            {balance <= 0 && balance !== 0 ? ' (credit)' : ''}
                          </p>
                        </div>
                      </div>
                      <div>
                        <div className="flex justify-between text-[10px] text-muted-foreground mb-1">
                          <span>{paidPercent}% paid</span>
                          {fee.dueDate && <span>Due: {new Date(fee.dueDate).toLocaleDateString('en-ZA')}</span>}
                        </div>
                        <div className="h-2.5 rounded-full bg-muted/50 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${paidPercent >= 100 ? 'bg-emerald-500' : paidPercent >= 50 ? 'bg-amber-400' : 'bg-red-400'}`}
                            style={{ width: `${paidPercent}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                {/* Account summary totals */}
                {accountStatements.length > 1 && (
                  <div className="mt-4 pt-3 border-t border-border/40 flex flex-wrap gap-4 text-xs">
                    <span className="text-muted-foreground">Total Fees: <strong className="text-foreground">R{accountStatements.reduce((s, a) => s + a.fee.totalAmount, 0).toLocaleString('en-ZA')}</strong></span>
                    <span className="text-muted-foreground">Total Paid: <strong className="text-emerald-600">R{accountStatements.reduce((s, a) => s + a.totalPaid, 0).toLocaleString('en-ZA')}</strong></span>
                    <span className="text-muted-foreground">Total Balance: <strong className="text-amber-600">R{accountStatements.reduce((s, a) => s + Math.max(0, a.balance), 0).toLocaleString('en-ZA')}</strong></span>
                  </div>
                )}
              </div>
            )}

            {/* Progress Bar */}
            <div className="lumina-card p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-semibold text-foreground">Payment Progress</h2>
                <span className="text-xs text-muted-foreground">R{totalPaid.toLocaleString('en-ZA')} of R{totalBilled.toLocaleString('en-ZA')}</span>
              </div>
              <div className="h-4 rounded-full bg-muted/50 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-emerald-400 transition-all duration-700"
                  style={{ width: `${collectionPct}%` }}
                />
              </div>
              <div className="flex justify-between mt-2 text-xs text-muted-foreground">
                <div className="flex items-center gap-4">
                  <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Paid ({paidPayments.length})</span>
                  <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Pending ({pendingPayments.length})</span>
                  <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-red-500" /> Overdue ({overduePayments.length})</span>
                </div>
              </div>
            </div>

            {/* Fee Balance by Period */}
            {periodBalances.length > 0 && (
              <div className="lumina-card p-5">
                <h2 className="text-sm font-semibold text-foreground flex items-center gap-2 mb-4">
                  <CreditCard size={16} className="text-primary" /> Fee Balance by Period
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {periodBalances.map(([period, data]) => {
                    const remaining = data.billed - data.paid;
                    const pct = data.billed > 0 ? Math.round((data.paid / data.billed) * 100) : 0;
                    return (
                      <div key={period} className="p-4 rounded-lg border border-border/50 bg-card/30">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-sm font-semibold text-foreground">{periodLabel(period)}</span>
                          <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${pct === 100 ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                            {pct === 100 ? 'Settled' : `${pct}% paid`}
                          </span>
                        </div>
                        <div className="space-y-2">
                          <div className="flex justify-between text-xs">
                            <span className="text-muted-foreground">Expected</span>
                            <span className="font-medium text-foreground">R{data.billed.toLocaleString('en-ZA')}</span>
                          </div>
                          <div className="flex justify-between text-xs">
                            <span className="text-muted-foreground">Paid</span>
                            <span className="font-medium text-emerald-600">R{data.paid.toLocaleString('en-ZA')}</span>
                          </div>
                          <div className="h-2 rounded-full bg-muted/50 overflow-hidden">
                            <div className={`h-full rounded-full transition-all ${pct === 100 ? 'bg-emerald-500' : pct >= 50 ? 'bg-amber-400' : 'bg-red-400'}`} style={{ width: `${pct}%` }} />
                          </div>
                          {remaining > 0 && (
                            <div className="flex justify-between text-xs">
                              <span className="text-muted-foreground">Balance</span>
                              <span className="font-bold text-amber-600">R{remaining.toLocaleString('en-ZA')}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Per-child breakdown (multi-child only) */}
            {childBreakdown.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {childBreakdown.map(({ child, paid, due, count }) => {
                  const total = paid + due;
                  const pct = total > 0 ? Math.round((paid / total) * 100) : 0;
                  return (
                    <div
                      key={child.id}
                      onClick={() => setSelectedChild(selectedChild === child.id ? '' : child.id)}
                      className={`lumina-card p-4 cursor-pointer transition-all hover:shadow-md ${selectedChild === child.id ? 'ring-2 ring-primary' : ''}`}
                    >
                      <div className="flex items-center gap-3 mb-3">
                        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                          <span className="text-sm font-bold text-primary">{child.name.charAt(0)}</span>
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-foreground truncate">{child.name}</p>
                          <p className="text-xs text-muted-foreground">Grade {child.grade} &middot; {count} payments</p>
                        </div>
                      </div>
                      <div className="h-2 rounded-full bg-muted/50 overflow-hidden mb-2">
                        <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${pct}%` }} />
                      </div>
                      <div className="flex justify-between text-xs">
                        <span className="text-emerald-600">R{paid.toLocaleString('en-ZA')} paid</span>
                        {due > 0 && <span className="text-amber-600">R{due.toLocaleString('en-ZA')} due</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Overdue Urgency Alerts */}
            {overduePayments.length > 0 && (
              <div className="lumina-card p-5 border-l-4 border-l-destructive">
                <h2 className="text-sm font-semibold text-destructive flex items-center gap-2 mb-3">
                  <AlertTriangle size={16} /> Attention Required
                </h2>
                <div className="space-y-2">
                  {overduePayments.map(p => {
                    const days = getDaysOverdue(p.date);
                    return (
                      <div key={p.id} className="flex items-center justify-between p-3 rounded-lg bg-destructive/[0.04] border border-destructive/10">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-foreground truncate">{p.description}</p>
                          <div className="flex items-center gap-2 mt-0.5">
                            {children.length > 1 && p.studentName && (
                              <span className="text-xs text-primary font-medium">{p.studentName}</span>
                            )}
                            <span className="text-xs text-muted-foreground">Due: {new Date(p.date).toLocaleDateString('en-ZA')}</span>
                            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${days > 60 ? 'bg-red-100 text-red-700' : days > 30 ? 'bg-amber-100 text-amber-700' : 'bg-orange-100 text-orange-700'}`}>
                              {days} day{days !== 1 ? 's' : ''} overdue
                            </span>
                          </div>
                        </div>
                        <span className="text-sm font-bold text-destructive ml-3">R{p.amount.toLocaleString('en-ZA')}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Payment History by Month */}
            <div className="lumina-card p-5">
              <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
                <Receipt size={18} className="text-primary" /> Payment History
              </h2>
              {monthlyGroups.length > 0 ? (
                <div className="space-y-2">
                  {monthlyGroups.map(([month, items]) => {
                    const label = new Date(month + '-01').toLocaleDateString('en-ZA', { month: 'long', year: 'numeric' });
                    const monthTotal = items.reduce((s, p) => s + p.amount, 0);
                    const monthPaid = items.filter(p => p.status === 'paid').reduce((s, p) => s + p.amount, 0);
                    const isExpanded = expandedMonth === month || monthlyGroups.length <= 3;
                    return (
                      <div key={month} className="border border-border/40 rounded-lg overflow-hidden">
                        <button
                          onClick={() => setExpandedMonth(expandedMonth === month ? null : month)}
                          className="w-full flex items-center justify-between p-3 hover:bg-muted/30 transition-colors"
                        >
                          <div className="flex items-center gap-3">
                            <span className="text-sm font-semibold text-foreground">{label}</span>
                            <span className="text-xs text-muted-foreground">{items.length} payment{items.length !== 1 ? 's' : ''}</span>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-xs text-emerald-600">R{monthPaid.toLocaleString('en-ZA')} paid</span>
                            {monthTotal - monthPaid > 0 && <span className="text-xs text-amber-600">R{(monthTotal - monthPaid).toLocaleString('en-ZA')} due</span>}
                            {monthlyGroups.length > 3 && (isExpanded ? <ChevronUp size={14} className="text-muted-foreground" /> : <ChevronDown size={14} className="text-muted-foreground" />)}
                          </div>
                        </button>
                        {isExpanded && (
                          <div className="border-t border-border/30 divide-y divide-border/20">
                            {items.map(p => (
                              <div key={p.id} className="flex items-center justify-between px-4 py-3 hover:bg-muted/20 transition-colors">
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm font-medium text-foreground truncate">{p.description || 'School Fee'}</p>
                                  <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                                    {children.length > 1 && p.studentName && (
                                      <span className="text-xs text-primary font-medium">{p.studentName}</span>
                                    )}
                                    <span className="text-xs text-muted-foreground">{new Date(p.date).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                                    {p.billingPeriod && (
                                      <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-primary/10 text-primary">{periodLabel(p.billingPeriod)}</span>
                                    )}
                                    {p.paymentMethod && (
                                      <span className="text-[10px] text-muted-foreground">{methodLabel(p.paymentMethod)}</span>
                                    )}
                                    {p.referenceNumber && (
                                      <span className="text-[10px] text-muted-foreground font-mono">#{p.referenceNumber}</span>
                                    )}
                                  </div>
                                </div>
                                <div className="flex items-center gap-3 ml-3">
                                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                    p.status === 'paid' ? 'bg-emerald-100 text-emerald-700' : p.status === 'pending' ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700'
                                  }`}>
                                    {p.status.toUpperCase()}
                                  </span>
                                  <div className="text-right">
                                    <span className="text-sm font-bold tabular-nums w-24 block text-right">R{p.amount.toLocaleString('en-ZA')}</span>
                                    {(p.discount ?? 0) > 0 && (
                                      <span className="text-[10px] text-emerald-600">-R{(p.discount ?? 0).toLocaleString('en-ZA')} disc.</span>
                                    )}
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-8">
                  <CreditCard size={28} className="mx-auto text-muted-foreground/30 mb-2" />
                  <p className="text-sm text-muted-foreground">No payment records found.</p>
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="lumina-card p-12 text-center">
            <Users size={32} className="mx-auto text-muted-foreground/40 mb-2" />
            <p className="text-sm text-muted-foreground">No linked learners found. Contact administration to link your child.</p>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default ParentPayments;
