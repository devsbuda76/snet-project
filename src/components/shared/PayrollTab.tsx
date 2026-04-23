import {
  Users, Plus, Pencil, Trash2, Search, X,
  DollarSign, CreditCard, FileText, Download,
  Play, CheckCircle2, Clock, Ban, Briefcase,
  Building2, CalendarDays, TrendingUp,
  BarChart3, Banknote, Receipt, ChevronDown,
  Settings2, RefreshCw, Eye, UserCheck, AlertTriangle,
  ArrowDownToLine, Tag, Layers, ChevronRight,
} from 'lucide-react';
import { usePayrollStaff, usePayrollRuns, usePayrollPayslips, usePayrollLineItems, useTeachers } from '@/hooks/useAdminData';
import { insertRow, updateRow, deleteRow } from '@/lib/crud';
import { useAuth } from '@/contexts/AuthContext';
import { DeleteDialog } from '@/components/shared/FormModal';
import { useState, useMemo, useEffect, useRef } from 'react';
import type { PayrollStaff, PayrollRun, PayrollPayslip, PayrollLineItem, Teacher, School } from '@/types';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

/* ─── Constants ─── */
const STAFF_TYPES = [
  { value: 'teacher',    label: 'Teacher',    color: 'text-blue-600 bg-blue-500/10' },
  { value: 'admin',      label: 'Admin',      color: 'text-purple-600 bg-purple-500/10' },
  { value: 'support',    label: 'Support',    color: 'text-teal-600 bg-teal-500/10' },
  { value: 'freelancer', label: 'Freelancer', color: 'text-amber-600 bg-amber-500/10' },
  { value: 'sales',      label: 'Sales',      color: 'text-green-600 bg-green-500/10' },
  { value: 'contractor', label: 'Contractor', color: 'text-orange-600 bg-orange-500/10' },
] as const;

const EMP_TYPES = [
  { value: 'permanent',  label: 'Permanent' },
  { value: 'contract',   label: 'Contract' },
  { value: 'part_time',  label: 'Part-time' },
  { value: 'freelancer', label: 'Freelancer' },
] as const;

const PAY_FREQS = [
  { value: 'monthly',    label: 'Monthly' },
  { value: 'bi_weekly',  label: 'Bi-weekly' },
  { value: 'weekly',     label: 'Weekly' },
  { value: 'hourly',     label: 'Hourly' },
  { value: 'commission', label: 'Commission Only' },
] as const;

const STAFF_STATUSES = [
  { value: 'active',     label: 'Active',     color: 'text-emerald-600 bg-emerald-500/10' },
  { value: 'on_leave',   label: 'On Leave',   color: 'text-amber-600 bg-amber-500/10' },
  { value: 'inactive',   label: 'Inactive',   color: 'text-gray-500 bg-gray-500/10' },
  { value: 'terminated', label: 'Terminated', color: 'text-red-600 bg-red-500/10' },
] as const;

const RUN_STATUSES = [
  { value: 'draft',       label: 'Draft',       color: 'text-gray-500 bg-gray-500/10',      icon: Clock },
  { value: 'processing',  label: 'Processing',  color: 'text-amber-600 bg-amber-500/10',    icon: RefreshCw },
  { value: 'completed',   label: 'Completed',   color: 'text-emerald-600 bg-emerald-500/10', icon: CheckCircle2 },
  { value: 'cancelled',   label: 'Cancelled',   color: 'text-red-600 bg-red-500/10',        icon: Ban },
] as const;

const PAYSLIP_STATUSES = [
  { value: 'draft',     label: 'Draft',     color: 'text-gray-500 bg-gray-500/10' },
  { value: 'approved',  label: 'Approved',  color: 'text-blue-600 bg-blue-500/10' },
  { value: 'paid',      label: 'Paid',      color: 'text-emerald-600 bg-emerald-500/10' },
  { value: 'disputed',  label: 'Disputed',  color: 'text-red-600 bg-red-500/10' },
] as const;

const ZAR = (n: number) => `R${(n ?? 0).toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const r2 = (n: number) => Math.round(n * 100) / 100;

/* ─── SA Tax 2025/2026 ─── */
function computeMonthlyPAYE(monthlyGross: number): number {
  const a = monthlyGross * 12;
  let tax = 0;
  if (a <= 237100)      tax = a * 0.18;
  else if (a <= 370500) tax = 42678  + (a - 237100) * 0.26;
  else if (a <= 512800) tax = 77362  + (a - 370500) * 0.31;
  else if (a <= 673000) tax = 121475 + (a - 512800) * 0.36;
  else if (a <= 857900) tax = 179147 + (a - 673000) * 0.39;
  else if (a <= 1817000) tax = 251258 + (a - 857900) * 0.41;
  else                  tax = 644489 + (a - 1817000) * 0.45;
  tax = Math.max(0, tax - 17235); // primary rebate
  return r2(tax / 12);
}

/* ─── Badge ─── */
function Bdg({ text, className }: { text: string; className: string }) {
  return <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${className}`}>{text}</span>;
}

/* ═══════════════════════════════════
   STAFF FORM MODAL
═══════════════════════════════════ */
/* Map teacher employee_type to payroll staff_type */
const employeeTypeToStaffType = (et: string): string => {
  if (et === 'teacher') return 'teacher';
  if (et === 'admin') return 'admin';
  if (et === 'support' || et === 'security' || et === 'maintenance' || et === 'librarian') return 'support';
  if (et === 'principal' || et === 'counselor') return 'admin';
  return 'teacher';
};

function StaffFormModal({ open, onClose, initial, onSubmit, employees }: {
  open: boolean; onClose: () => void;
  initial: Partial<PayrollStaff>;
  onSubmit: (data: Record<string, unknown>) => Promise<void>;
  employees: Teacher[];
}) {
  const [tab, setTab] = useState<'personal' | 'salary' | 'bank'>('personal');
  const [saving, setSaving] = useState(false);
  const [nameQuery, setNameQuery] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const nameRef = useRef<HTMLDivElement>(null);
  const [f, setF] = useState({
    name: '', email: '', phone: '', id_number: '', employee_number: '',
    staff_type: 'teacher', employment_type: 'permanent', department: '', job_title: '',
    pay_frequency: 'monthly', basic_salary: 0, hourly_rate: 0, commission_rate: 0,
    bank_name: '', bank_account: '', bank_branch_code: '', account_type: 'cheque',
    tax_number: '', tax_status: 'standard', fixed_tax_amount: 0,
    uif_exempt: false, pension_rate: 7.5, medical_aid_amount: 0,
    start_date: '', end_date: '', status: 'active', notes: '',
  });

  useEffect(() => {
    if (open) {
      setTab('personal');
      setNameQuery(initial.name ?? '');
      setShowSuggestions(false);
      setF({
        name: initial.name ?? '', email: initial.email ?? '', phone: initial.phone ?? '',
        id_number: initial.idNumber ?? '', employee_number: initial.employeeNumber ?? '',
        staff_type: initial.staffType ?? 'teacher',
        employment_type: initial.employmentType ?? 'permanent',
        department: initial.department ?? '', job_title: initial.jobTitle ?? '',
        pay_frequency: initial.payFrequency ?? 'monthly',
        basic_salary: initial.basicSalary ?? 0, hourly_rate: initial.hourlyRate ?? 0,
        commission_rate: initial.commissionRate ?? 0,
        bank_name: initial.bankName ?? '', bank_account: initial.bankAccount ?? '',
        bank_branch_code: initial.bankBranchCode ?? '',
        account_type: initial.accountType ?? 'cheque',
        tax_number: initial.taxNumber ?? '', tax_status: initial.taxStatus ?? 'standard',
        fixed_tax_amount: initial.fixedTaxAmount ?? 0,
        uif_exempt: initial.uifExempt ?? false, pension_rate: initial.pensionRate ?? 7.5,
        medical_aid_amount: initial.medicalAidAmount ?? 0,
        start_date: initial.startDate ?? '', end_date: initial.endDate ?? '',
        status: initial.status ?? 'active', notes: initial.notes ?? '',
      });
    }
  }, [open, initial]);

  const set = (k: string, v: unknown) => setF(p => ({ ...p, [k]: v }));

  /* ── Employee suggestions from Employee Management ── */
  const suggestions = nameQuery.trim().length >= 1
    ? employees.filter(e =>
        e.name.toLowerCase().includes(nameQuery.toLowerCase()) ||
        e.email.toLowerCase().includes(nameQuery.toLowerCase())
      ).slice(0, 8)
    : [];

  const applyEmployee = (emp: Teacher) => {
    const staffType = employeeTypeToStaffType(emp.employeeType ?? 'teacher');
    setNameQuery(emp.name);
    setShowSuggestions(false);
    setF(p => ({
      ...p,
      name: emp.name,
      email: emp.email,
      phone: emp.phone ?? '',
      id_number: emp.idNumber ?? '',
      department: emp.department ?? '',
      job_title: emp.employeeType ? emp.employeeType.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) : '',
      staff_type: staffType,
    }));
  };

  /* Close suggestion dropdown on outside click */
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (nameRef.current && !nameRef.current.contains(e.target as Node)) setShowSuggestions(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleSubmit = async () => {
    if (!f.name.trim()) return;
    setSaving(true);
    try { await onSubmit(f); onClose(); } finally { setSaving(false); }
  };

  if (!open) return null;

  const inputCls = 'lumina-input w-full text-xs py-1.5';
  const selectCls = 'lumina-input w-full text-xs py-1.5';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-background border border-border rounded-xl shadow-2xl w-full max-w-3xl max-h-[82vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-border shrink-0">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-md bg-primary/10"><Users size={15} className="text-primary" /></div>
            <h2 className="text-sm font-semibold text-foreground">{initial.id ? 'Edit Staff Member' : 'Add Staff Member'}</h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-md hover:bg-muted/70 text-muted-foreground"><X size={14} /></button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-border shrink-0 px-5">
          {(['personal', 'salary', 'bank'] as const).map(t => (
            <button key={t} onClick={() => setTab(t)}
              className={`px-3 py-2 text-xs font-medium border-b-2 transition-colors capitalize ${tab === t ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'}`}>
              {t === 'personal' ? 'Personal & Job' : t === 'salary' ? 'Pay & Tax' : 'Bank Details'}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="overflow-y-auto flex-1 p-5">
          {tab === 'personal' && (
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-3 grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-muted-foreground mb-1">Full Name *</label>
                  <div className="relative" ref={nameRef}>
                    <input
                      value={nameQuery}
                      onChange={e => { setNameQuery(e.target.value); set('name', e.target.value); setShowSuggestions(true); }}
                      onFocus={() => nameQuery.trim() && setShowSuggestions(true)}
                      className={inputCls}
                      placeholder="Type name or search employees…"
                    />
                    {showSuggestions && suggestions.length > 0 && (
                      <div className="absolute z-50 left-0 right-0 top-full mt-0.5 bg-popover border border-border rounded-lg shadow-xl max-h-52 overflow-y-auto">
                        <div className="px-3 py-1.5 border-b border-border">
                          <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">Employees from Employee Management</span>
                        </div>
                        {suggestions.map(emp => (
                          <button key={emp.id} type="button" onMouseDown={() => applyEmployee(emp)}
                            className="w-full text-left px-3 py-2 hover:bg-muted/60 transition-colors flex items-center gap-2.5">
                            <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                              <span className="text-[10px] font-bold text-primary">{emp.name.charAt(0).toUpperCase()}</span>
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-medium text-foreground truncate">{emp.name}</p>
                              <p className="text-[10px] text-muted-foreground truncate">{emp.email}{emp.department ? ` · ${emp.department}` : ''}</p>
                            </div>
                            <span className="ml-auto text-[10px] font-medium capitalize text-primary/70 shrink-0">{(emp.employeeType ?? 'teacher').replace(/_/g, ' ')}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                <div><label className="block text-[11px] font-medium text-muted-foreground mb-1">Employee No.</label><input value={f.employee_number} onChange={e => set('employee_number', e.target.value)} className={inputCls} placeholder="EMP001" /></div>
                <div><label className="block text-[11px] font-medium text-muted-foreground mb-1">ID Number</label><input value={f.id_number} onChange={e => set('id_number', e.target.value)} className={inputCls} placeholder="8001015009087" /></div>
                <div><label className="block text-[11px] font-medium text-muted-foreground mb-1">Email</label><input value={f.email} onChange={e => set('email', e.target.value)} className={inputCls} type="email" /></div>
                <div><label className="block text-[11px] font-medium text-muted-foreground mb-1">Phone</label><input value={f.phone} onChange={e => set('phone', e.target.value)} className={inputCls} /></div>
                <div><label className="block text-[11px] font-medium text-muted-foreground mb-1">Department</label><input value={f.department} onChange={e => set('department', e.target.value)} className={inputCls} placeholder="Science" /></div>
                <div><label className="block text-[11px] font-medium text-muted-foreground mb-1">Job Title</label><input value={f.job_title} onChange={e => set('job_title', e.target.value)} className={inputCls} placeholder="Senior Teacher" /></div>
                <div><label className="block text-[11px] font-medium text-muted-foreground mb-1">Staff Type</label>
                  <select value={f.staff_type} onChange={e => set('staff_type', e.target.value)} className={selectCls}>
                    {STAFF_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                  </select>
                </div>
                <div><label className="block text-[11px] font-medium text-muted-foreground mb-1">Employment Type</label>
                  <select value={f.employment_type} onChange={e => set('employment_type', e.target.value)} className={selectCls}>
                    {EMP_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                  </select>
                </div>
                <div><label className="block text-[11px] font-medium text-muted-foreground mb-1">Start Date</label><input type="date" value={f.start_date} onChange={e => set('start_date', e.target.value)} className={inputCls} /></div>
                <div><label className="block text-[11px] font-medium text-muted-foreground mb-1">End Date</label><input type="date" value={f.end_date} onChange={e => set('end_date', e.target.value)} className={inputCls} /></div>
                <div><label className="block text-[11px] font-medium text-muted-foreground mb-1">Status</label>
                  <select value={f.status} onChange={e => set('status', e.target.value)} className={selectCls}>
                    {STAFF_STATUSES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
                  </select>
                </div>
                <div className="col-span-3"><label className="block text-[11px] font-medium text-muted-foreground mb-1">Notes</label><textarea value={f.notes} onChange={e => set('notes', e.target.value)} rows={2} className={`${inputCls} resize-none`} /></div>
              </div>
            </div>
          )}

          {tab === 'salary' && (
            <div className="grid grid-cols-3 gap-3">
              <div><label className="block text-[11px] font-medium text-muted-foreground mb-1">Pay Frequency</label>
                <select value={f.pay_frequency} onChange={e => set('pay_frequency', e.target.value)} className={selectCls}>
                  {PAY_FREQS.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
              </div>
              <div><label className="block text-[11px] font-medium text-muted-foreground mb-1">Basic Salary (ZAR/month)</label><input type="number" value={f.basic_salary} onChange={e => set('basic_salary', Number(e.target.value))} className={inputCls} min={0} /></div>
              <div><label className="block text-[11px] font-medium text-muted-foreground mb-1">Hourly Rate (ZAR/hr)</label><input type="number" value={f.hourly_rate} onChange={e => set('hourly_rate', Number(e.target.value))} className={inputCls} min={0} /></div>
              <div><label className="block text-[11px] font-medium text-muted-foreground mb-1">Commission Rate (%)</label><input type="number" value={f.commission_rate} onChange={e => set('commission_rate', Number(e.target.value))} className={inputCls} min={0} max={100} /></div>
              <div><label className="block text-[11px] font-medium text-muted-foreground mb-1">Tax Status</label>
                <select value={f.tax_status} onChange={e => set('tax_status', e.target.value)} className={selectCls}>
                  <option value="standard">Standard (PAYE computed)</option>
                  <option value="fixed">Fixed Tax Amount</option>
                  <option value="exempt">Tax Exempt</option>
                </select>
              </div>
              {f.tax_status === 'fixed' && (
                <div><label className="block text-[11px] font-medium text-muted-foreground mb-1">Fixed PAYE Amount (ZAR/month)</label><input type="number" value={f.fixed_tax_amount} onChange={e => set('fixed_tax_amount', Number(e.target.value))} className={inputCls} min={0} /></div>
              )}
              <div><label className="block text-[11px] font-medium text-muted-foreground mb-1">Pension Fund Rate (employee %)</label><input type="number" value={f.pension_rate} onChange={e => set('pension_rate', Number(e.target.value))} className={inputCls} min={0} max={100} step={0.5} /></div>
              <div><label className="block text-[11px] font-medium text-muted-foreground mb-1">Medical Aid (ZAR/month)</label><input type="number" value={f.medical_aid_amount} onChange={e => set('medical_aid_amount', Number(e.target.value))} className={inputCls} min={0} /></div>
              <div><label className="block text-[11px] font-medium text-muted-foreground mb-1">Tax Number</label><input value={f.tax_number} onChange={e => set('tax_number', e.target.value)} className={inputCls} placeholder="1234567890" /></div>
              <div className="col-span-3 flex items-center gap-2 pt-1">
                <input type="checkbox" id="uif_exempt" checked={f.uif_exempt} onChange={e => set('uif_exempt', e.target.checked)} className="accent-primary" />
                <label htmlFor="uif_exempt" className="text-xs text-foreground cursor-pointer">UIF Exempt (e.g. foreign worker, owner/director)</label>
              </div>
              {/* Live salary preview */}
              <div className="col-span-3 mt-2 rounded-lg border border-border bg-muted/20 p-3 grid grid-cols-4 gap-3">
                <div className="text-center"><p className="text-[10px] text-muted-foreground">Gross Est.</p><p className="text-sm font-bold text-foreground">{ZAR(f.basic_salary)}</p></div>
                <div className="text-center"><p className="text-[10px] text-muted-foreground">Est. PAYE</p><p className="text-sm font-bold text-red-500">{f.tax_status === 'exempt' ? 'R0.00' : f.tax_status === 'fixed' ? ZAR(f.fixed_tax_amount) : ZAR(computeMonthlyPAYE(f.basic_salary))}</p></div>
                <div className="text-center"><p className="text-[10px] text-muted-foreground">UIF</p><p className="text-sm font-bold text-orange-500">{f.uif_exempt ? 'Exempt' : ZAR(Math.min(f.basic_salary * 0.01, 177.12))}</p></div>
                <div className="text-center"><p className="text-[10px] text-muted-foreground">Est. Net</p><p className="text-sm font-bold text-emerald-600">{ZAR(Math.max(0, f.basic_salary - (f.tax_status === 'exempt' ? 0 : f.tax_status === 'fixed' ? f.fixed_tax_amount : computeMonthlyPAYE(f.basic_salary)) - (f.uif_exempt ? 0 : Math.min(f.basic_salary * 0.01, 177.12)) - (f.basic_salary * f.pension_rate / 100) - f.medical_aid_amount))}</p></div>
              </div>
            </div>
          )}

          {tab === 'bank' && (
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2"><label className="block text-[11px] font-medium text-muted-foreground mb-1">Bank Name</label><input value={f.bank_name} onChange={e => set('bank_name', e.target.value)} className={inputCls} placeholder="e.g. FNB, Absa, Nedbank, Capitec" /></div>
              <div><label className="block text-[11px] font-medium text-muted-foreground mb-1">Account Type</label>
                <select value={f.account_type} onChange={e => set('account_type', e.target.value)} className={selectCls}>
                  <option value="cheque">Cheque</option>
                  <option value="savings">Savings</option>
                  <option value="transmission">Transmission</option>
                </select>
              </div>
              <div className="col-span-2"><label className="block text-[11px] font-medium text-muted-foreground mb-1">Account Number</label><input value={f.bank_account} onChange={e => set('bank_account', e.target.value)} className={inputCls} placeholder="12345678901" /></div>
              <div><label className="block text-[11px] font-medium text-muted-foreground mb-1">Branch Code</label><input value={f.bank_branch_code} onChange={e => set('bank_branch_code', e.target.value)} className={inputCls} placeholder="250655" /></div>
              <div className="col-span-3 rounded-lg border border-blue-500/20 bg-blue-500/5 p-3 mt-1">
                <p className="text-[11px] text-blue-600 dark:text-blue-400">Bank details are stored securely and used for payslip generation only. Account numbers are masked in PDFs.</p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2 px-5 py-3 border-t border-border shrink-0 bg-muted/10">
          <button onClick={onClose} className="lumina-btn-ghost text-xs px-3 py-1.5">Cancel</button>
          <button onClick={handleSubmit} disabled={!f.name.trim() || saving} className="lumina-btn-primary text-xs px-4 py-1.5 disabled:opacity-50">
            {saving ? 'Saving…' : initial.id ? 'Save Changes' : 'Add Staff Member'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════
   RUN FORM MODAL
═══════════════════════════════════ */
function RunFormModal({ open, onClose, initial, onSubmit }: {
  open: boolean; onClose: () => void;
  initial: Partial<PayrollRun>;
  onSubmit: (data: Record<string, unknown>) => Promise<void>;
}) {
  const [saving, setSaving] = useState(false);
  const [f, setF] = useState({ pay_period_label: '', period_start: '', period_end: '', pay_date: '', notes: '' });

  useEffect(() => {
    if (open) setF({
      pay_period_label: initial.payPeriodLabel ?? '',
      period_start: initial.periodStart ?? '',
      period_end: initial.periodEnd ?? '',
      pay_date: initial.payDate ?? '',
      notes: initial.notes ?? '',
    });
  }, [open, initial]);

  const set = (k: string, v: string) => setF(p => ({ ...p, [k]: v }));
  const handleSubmit = async () => {
    if (!f.pay_period_label.trim() || !f.period_start || !f.period_end || !f.pay_date) return;
    setSaving(true);
    try { await onSubmit(f); onClose(); } finally { setSaving(false); }
  };

  if (!open) return null;
  const inputCls = 'lumina-input w-full text-xs py-1.5';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-background border border-border rounded-xl shadow-2xl w-full max-w-lg">
        <div className="flex items-center justify-between px-5 py-3 border-b border-border">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-md bg-primary/10"><CalendarDays size={15} className="text-primary" /></div>
            <h2 className="text-sm font-semibold">{initial.id ? 'Edit Pay Run' : 'Create Pay Run'}</h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-md hover:bg-muted/70 text-muted-foreground"><X size={14} /></button>
        </div>
        <div className="p-5 grid grid-cols-2 gap-3">
          <div className="col-span-2"><label className="block text-[11px] font-medium text-muted-foreground mb-1">Pay Period Label *</label><input value={f.pay_period_label} onChange={e => set('pay_period_label', e.target.value)} className={inputCls} placeholder="e.g. March 2026" /></div>
          <div><label className="block text-[11px] font-medium text-muted-foreground mb-1">Period Start *</label><input type="date" value={f.period_start} onChange={e => set('period_start', e.target.value)} className={inputCls} /></div>
          <div><label className="block text-[11px] font-medium text-muted-foreground mb-1">Period End *</label><input type="date" value={f.period_end} onChange={e => set('period_end', e.target.value)} className={inputCls} /></div>
          <div><label className="block text-[11px] font-medium text-muted-foreground mb-1">Pay Date *</label><input type="date" value={f.pay_date} onChange={e => set('pay_date', e.target.value)} className={inputCls} /></div>
          <div><label className="block text-[11px] font-medium text-muted-foreground mb-1">Notes</label><input value={f.notes} onChange={e => set('notes', e.target.value)} className={inputCls} /></div>
        </div>
        <div className="flex justify-end gap-2 px-5 py-3 border-t border-border bg-muted/10">
          <button onClick={onClose} className="lumina-btn-ghost text-xs px-3 py-1.5">Cancel</button>
          <button onClick={handleSubmit} disabled={!f.pay_period_label || !f.period_start || !f.period_end || !f.pay_date || saving} className="lumina-btn-primary text-xs px-4 py-1.5 disabled:opacity-50">
            {saving ? 'Saving…' : initial.id ? 'Save' : 'Create Run'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════
   PAYSLIP EDIT MODAL
═══════════════════════════════════ */
function PayslipModal({ open, onClose, payslip, staff, run, onSubmit }: {
  open: boolean; onClose: () => void;
  payslip: PayrollPayslip | null;
  staff: PayrollStaff | null;
  run: PayrollRun | null;
  onSubmit: (id: string, data: Record<string, unknown>) => Promise<void>;
}) {
  const [saving, setSaving] = useState(false);
  const [autoTax, setAutoTax] = useState(true);
  const [basicSalary, setBasicSalary] = useState(0);
  const [overtimeHours, setOvertimeHours] = useState(0);
  const [overtimeRate, setOvertimeRate] = useState(0);
  const [commissionAmount, setCommissionAmount] = useState(0);
  const [bonus, setBonus] = useState(0);
  const [allowances, setAllowances] = useState<{ name: string; amount: number }[]>([]);
  const [manualPaye, setManualPaye] = useState(0);
  const [manualUif, setManualUif] = useState(0);
  const [pensionEmployee, setPensionEmployee] = useState(0);
  const [medicalAid, setMedicalAid] = useState(0);
  const [otherDeductions, setOtherDeductions] = useState<{ name: string; amount: number }[]>([]);
  const [leaveDaysTaken, setLeaveDaysTaken] = useState(0);
  const [leaveBalance, setLeaveBalance] = useState(0);
  const [paymentRef, setPaymentRef] = useState('');
  const [statusField, setStatusField] = useState<PayrollPayslip['status']>('draft');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (open && payslip) {
      setAutoTax(true);
      setBasicSalary(payslip.basicSalary);
      setOvertimeHours(payslip.overtimeHours);
      setOvertimeRate(payslip.overtimeRate);
      setCommissionAmount(payslip.commissionAmount);
      setBonus(payslip.bonus);
      setAllowances(payslip.allowances ?? []);
      setManualPaye(payslip.paye);
      setManualUif(payslip.uifEmployee);
      setPensionEmployee(payslip.pensionEmployee);
      setMedicalAid(payslip.medicalAid);
      setOtherDeductions(payslip.otherDeductions ?? []);
      setLeaveDaysTaken(payslip.leaveDaysTaken);
      setLeaveBalance(payslip.leaveDaysBalance);
      setPaymentRef(payslip.paymentReference);
      setStatusField(payslip.status);
      setNotes(payslip.notes);
    }
  }, [open, payslip]);

  const overtimeAmount = r2(overtimeHours * overtimeRate);
  const allowancesTotal = allowances.reduce((s, a) => s + (Number(a.amount) || 0), 0);
  const grossPay = r2(basicSalary + overtimeAmount + commissionAmount + bonus + allowancesTotal);
  const paye = autoTax
    ? (staff?.taxStatus === 'exempt' ? 0 : staff?.taxStatus === 'fixed' ? (staff?.fixedTaxAmount ?? 0) : computeMonthlyPAYE(grossPay))
    : manualPaye;
  const uifEmployee = autoTax ? (staff?.uifExempt ? 0 : Math.min(grossPay * 0.01, 177.12)) : manualUif;
  const uifEmployer = staff?.uifExempt ? 0 : Math.min(grossPay * 0.01, 177.12);
  const otherDedTotal = otherDeductions.reduce((s, d) => s + (Number(d.amount) || 0), 0);
  const totalDeductions = r2(paye + uifEmployee + pensionEmployee + medicalAid + otherDedTotal);
  const netPay = r2(grossPay - totalDeductions);

  const addAllowance = () => setAllowances(p => [...p, { name: '', amount: 0 }]);
  const removeAllowance = (i: number) => setAllowances(p => p.filter((_, idx) => idx !== i));
  const setAllowance = (i: number, k: 'name' | 'amount', v: string | number) =>
    setAllowances(p => p.map((a, idx) => idx === i ? { ...a, [k]: v } : a));

  const addDeduction = () => setOtherDeductions(p => [...p, { name: '', amount: 0 }]);
  const removeDeduction = (i: number) => setOtherDeductions(p => p.filter((_, idx) => idx !== i));
  const setDeduction = (i: number, k: 'name' | 'amount', v: string | number) =>
    setOtherDeductions(p => p.map((d, idx) => idx === i ? { ...d, [k]: v } : d));

  const handleSubmit = async () => {
    if (!payslip) return;
    setSaving(true);
    try {
      await onSubmit(payslip.id, {
        basic_salary: basicSalary, overtime_hours: overtimeHours, overtime_rate: overtimeRate,
        overtime_amount: overtimeAmount, commission_amount: commissionAmount, allowances, bonus,
        gross_pay: grossPay, paye: r2(paye), uif_employee: r2(uifEmployee), uif_employer: r2(uifEmployer),
        pension_employee: r2(pensionEmployee), pension_employer: r2(uifEmployer),
        medical_aid: medicalAid, other_deductions: otherDeductions,
        total_deductions: totalDeductions, net_pay: netPay,
        leave_days_taken: leaveDaysTaken, leave_days_balance: leaveBalance,
        payment_reference: paymentRef, status: statusField, notes,
      });
      onClose();
    } finally { setSaving(false); }
  };

  if (!open || !payslip) return null;
  const inputCls = 'lumina-input w-full text-xs py-1.5';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-background border border-border rounded-xl shadow-2xl w-full max-w-4xl max-h-[88vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-3 border-b border-border shrink-0">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Edit Payslip — {staff?.name}</h2>
            <p className="text-[11px] text-muted-foreground">{run?.payPeriodLabel} · Pay Date: {run?.payDate}</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-md hover:bg-muted/70 text-muted-foreground"><X size={14} /></button>
        </div>

        <div className="overflow-y-auto flex-1 p-5 grid grid-cols-2 gap-5">
          {/* Earnings */}
          <div className="space-y-3">
            <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Earnings</p>
            <div className="grid grid-cols-2 gap-2">
              <div className="col-span-2"><label className="block text-[11px] text-muted-foreground mb-1">Basic Salary (ZAR)</label><input type="number" value={basicSalary} onChange={e => setBasicSalary(Number(e.target.value))} className={inputCls} min={0} /></div>
              <div><label className="block text-[11px] text-muted-foreground mb-1">Overtime (hrs)</label><input type="number" value={overtimeHours} onChange={e => setOvertimeHours(Number(e.target.value))} className={inputCls} min={0} /></div>
              <div><label className="block text-[11px] text-muted-foreground mb-1">OT Rate (ZAR/hr)</label><input type="number" value={overtimeRate} onChange={e => setOvertimeRate(Number(e.target.value))} className={inputCls} min={0} /></div>
              <div><label className="block text-[11px] text-muted-foreground mb-1">Commission (ZAR)</label><input type="number" value={commissionAmount} onChange={e => setCommissionAmount(Number(e.target.value))} className={inputCls} min={0} /></div>
              <div><label className="block text-[11px] text-muted-foreground mb-1">Bonus (ZAR)</label><input type="number" value={bonus} onChange={e => setBonus(Number(e.target.value))} className={inputCls} min={0} /></div>
            </div>
            {/* Allowances */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <p className="text-[11px] font-medium text-muted-foreground">Allowances</p>
                <button onClick={addAllowance} className="text-[11px] text-primary hover:underline flex items-center gap-1"><Plus size={11} />Add</button>
              </div>
              {allowances.map((a, i) => (
                <div key={i} className="flex gap-1.5 mb-1">
                  <input value={a.name} onChange={e => setAllowance(i, 'name', e.target.value)} className={`${inputCls} flex-1`} placeholder="Name" />
                  <input type="number" value={a.amount} onChange={e => setAllowance(i, 'amount', Number(e.target.value))} className={`${inputCls} w-24`} min={0} />
                  <button onClick={() => removeAllowance(i)} className="p-1 text-muted-foreground hover:text-destructive"><X size={12} /></button>
                </div>
              ))}
            </div>
            {/* Leave */}
            <div className="grid grid-cols-2 gap-2">
              <div><label className="block text-[11px] text-muted-foreground mb-1">Leave Days Taken</label><input type="number" value={leaveDaysTaken} onChange={e => setLeaveDaysTaken(Number(e.target.value))} className={inputCls} min={0} /></div>
              <div><label className="block text-[11px] text-muted-foreground mb-1">Leave Balance</label><input type="number" value={leaveBalance} onChange={e => setLeaveBalance(Number(e.target.value))} className={inputCls} min={0} /></div>
            </div>
          </div>

          {/* Deductions + Summary */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">Deductions</p>
              <label className="flex items-center gap-1.5 text-[11px] text-muted-foreground cursor-pointer">
                <input type="checkbox" checked={autoTax} onChange={e => setAutoTax(e.target.checked)} className="accent-primary" />
                Auto-compute PAYE & UIF
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div><label className="block text-[11px] text-muted-foreground mb-1">PAYE (ZAR)</label><input type="number" value={autoTax ? r2(paye) : manualPaye} onChange={e => setManualPaye(Number(e.target.value))} disabled={autoTax} className={`${inputCls} disabled:opacity-60`} min={0} /></div>
              <div><label className="block text-[11px] text-muted-foreground mb-1">UIF Employee (ZAR)</label><input type="number" value={autoTax ? r2(uifEmployee) : manualUif} onChange={e => setManualUif(Number(e.target.value))} disabled={autoTax} className={`${inputCls} disabled:opacity-60`} min={0} /></div>
              <div><label className="block text-[11px] text-muted-foreground mb-1">Pension Employee (ZAR)</label><input type="number" value={pensionEmployee} onChange={e => setPensionEmployee(Number(e.target.value))} className={inputCls} min={0} /></div>
              <div><label className="block text-[11px] text-muted-foreground mb-1">Medical Aid (ZAR)</label><input type="number" value={medicalAid} onChange={e => setMedicalAid(Number(e.target.value))} className={inputCls} min={0} /></div>
            </div>
            {/* Other deductions */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <p className="text-[11px] font-medium text-muted-foreground">Other Deductions</p>
                <button onClick={addDeduction} className="text-[11px] text-primary hover:underline flex items-center gap-1"><Plus size={11} />Add</button>
              </div>
              {otherDeductions.map((d, i) => (
                <div key={i} className="flex gap-1.5 mb-1">
                  <input value={d.name} onChange={e => setDeduction(i, 'name', e.target.value)} className={`${inputCls} flex-1`} placeholder="Description" />
                  <input type="number" value={d.amount} onChange={e => setDeduction(i, 'amount', Number(e.target.value))} className={`${inputCls} w-24`} min={0} />
                  <button onClick={() => removeDeduction(i)} className="p-1 text-muted-foreground hover:text-destructive"><X size={12} /></button>
                </div>
              ))}
            </div>

            {/* Live Summary */}
            <div className="rounded-lg border border-border bg-muted/20 p-3 space-y-1.5 mt-2">
              <div className="flex justify-between text-xs"><span className="text-muted-foreground">Gross Pay</span><span className="font-semibold text-foreground">{ZAR(grossPay)}</span></div>
              <div className="flex justify-between text-xs"><span className="text-muted-foreground">Total Deductions</span><span className="font-semibold text-red-500">{ZAR(totalDeductions)}</span></div>
              <div className="flex justify-between text-xs border-t border-border pt-1.5"><span className="text-sm font-bold text-foreground">NET PAY</span><span className="text-sm font-bold text-emerald-600">{ZAR(netPay)}</span></div>
            </div>
            {/* Status + ref */}
            <div className="grid grid-cols-2 gap-2">
              <div><label className="block text-[11px] text-muted-foreground mb-1">Status</label>
                <select value={statusField} onChange={e => setStatusField(e.target.value as PayrollPayslip['status'])} className={inputCls}>
                  {PAYSLIP_STATUSES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
                </select>
              </div>
              <div><label className="block text-[11px] text-muted-foreground mb-1">Payment Reference</label><input value={paymentRef} onChange={e => setPaymentRef(e.target.value)} className={inputCls} placeholder="PAY-001" /></div>
            </div>
            <div><label className="block text-[11px] text-muted-foreground mb-1">Notes</label><textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2} className={`${inputCls} resize-none`} /></div>
          </div>
        </div>

        <div className="flex justify-end gap-2 px-5 py-3 border-t border-border shrink-0 bg-muted/10">
          <button onClick={onClose} className="lumina-btn-ghost text-xs px-3 py-1.5">Cancel</button>
          <button onClick={handleSubmit} disabled={saving} className="lumina-btn-primary text-xs px-4 py-1.5 disabled:opacity-50">{saving ? 'Saving…' : 'Save Payslip'}</button>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════
   LINE ITEM MODAL
═══════════════════════════════════ */
function LineItemModal({ open, onClose, initial, staffList, onSubmit }: {
  open: boolean; onClose: () => void;
  initial: Partial<PayrollLineItem>;
  staffList: PayrollStaff[];
  onSubmit: (data: Record<string, unknown>) => Promise<void>;
}) {
  const [saving, setSaving] = useState(false);
  const [f, setF] = useState({ staff_id: '', item_type: 'allowance', name: '', amount: 0, is_percentage: false, recurring: true, active: true });
  useEffect(() => {
    if (open) setF({
      staff_id: initial.staffId ?? '', item_type: initial.itemType ?? 'allowance', name: initial.name ?? '',
      amount: initial.amount ?? 0, is_percentage: initial.isPercentage ?? false,
      recurring: initial.recurring ?? true, active: initial.active ?? true,
    });
  }, [open, initial]);
  const set = (k: string, v: unknown) => setF(p => ({ ...p, [k]: v }));
  const handleSubmit = async () => {
    if (!f.staff_id || !f.name.trim()) return;
    setSaving(true);
    try { await onSubmit(f); onClose(); } finally { setSaving(false); }
  };
  if (!open) return null;
  const inputCls = 'lumina-input w-full text-xs py-1.5';
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-background border border-border rounded-xl shadow-2xl w-full max-w-md">
        <div className="flex items-center justify-between px-5 py-3 border-b border-border">
          <h2 className="text-sm font-semibold">{initial.id ? 'Edit' : 'Add'} Recurring {f.item_type === 'allowance' ? 'Allowance' : 'Deduction'}</h2>
          <button onClick={onClose} className="p-1.5 rounded-md hover:bg-muted/70 text-muted-foreground"><X size={14} /></button>
        </div>
        <div className="p-5 space-y-3">
          <div><label className="block text-[11px] text-muted-foreground mb-1">Staff Member *</label>
            <select value={f.staff_id} onChange={e => set('staff_id', e.target.value)} className={inputCls}>
              <option value="">— Select staff —</option>
              {staffList.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="block text-[11px] text-muted-foreground mb-1">Type</label>
              <select value={f.item_type} onChange={e => set('item_type', e.target.value)} className={inputCls}>
                <option value="allowance">Allowance</option>
                <option value="deduction">Deduction</option>
              </select>
            </div>
            <div><label className="block text-[11px] text-muted-foreground mb-1">Name *</label><input value={f.name} onChange={e => set('name', e.target.value)} className={inputCls} placeholder="e.g. Housing Allowance" /></div>
            <div><label className="block text-[11px] text-muted-foreground mb-1">Amount {f.is_percentage ? '(% of basic)' : '(ZAR/period)'}</label><input type="number" value={f.amount} onChange={e => set('amount', Number(e.target.value))} className={inputCls} min={0} /></div>
          </div>
          <div className="flex gap-4">
            <label className="flex items-center gap-2 text-xs cursor-pointer"><input type="checkbox" checked={f.is_percentage} onChange={e => set('is_percentage', e.target.checked)} className="accent-primary" />Percentage of basic</label>
            <label className="flex items-center gap-2 text-xs cursor-pointer"><input type="checkbox" checked={f.recurring} onChange={e => set('recurring', e.target.checked)} className="accent-primary" />Recurring every period</label>
            <label className="flex items-center gap-2 text-xs cursor-pointer"><input type="checkbox" checked={f.active} onChange={e => set('active', e.target.checked)} className="accent-primary" />Active</label>
          </div>
        </div>
        <div className="flex justify-end gap-2 px-5 py-3 border-t border-border bg-muted/10">
          <button onClick={onClose} className="lumina-btn-ghost text-xs px-3 py-1.5">Cancel</button>
          <button onClick={handleSubmit} disabled={!f.staff_id || !f.name.trim() || saving} className="lumina-btn-primary text-xs px-4 py-1.5 disabled:opacity-50">{saving ? 'Saving…' : 'Save'}</button>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════
   PDF GENERATION  (Landscape A4 • Corporate B&W)
═══════════════════════════════════ */
async function generatePayslipPDF(
  payslip: PayrollPayslip, staff: PayrollStaff, run: PayrollRun, school: School | null
) {
  // ── Page constants ──  (297 × 210 mm landscape)
  const PW = 297, PH = 210;
  const ML = 12, MR = PW - 12;       // left/right margins
  const CW = MR - ML;                // usable width = 273mm
  const col2X = ML + CW / 2 + 2.5;  // right column x start
  const colW  = CW / 2 - 2.5;       // each column width ~134mm

  const sName = school?.name ?? 'School';

  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });

  // ── Try loading school logo ──
  const logoSrc = school?.logoUrl || school?.logo;
  let logoData: string | null = null;
  if (logoSrc) {
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      await new Promise<void>((res, rej) => { img.onload = () => res(); img.onerror = rej; img.src = logoSrc; });
      const cvs = document.createElement('canvas');
      cvs.width = img.naturalWidth; cvs.height = img.naturalHeight;
      cvs.getContext('2d')!.drawImage(img, 0, 0);
      logoData = cvs.toDataURL('image/png');
    } catch { /* skip logo if it fails */ }
  }

  // ───────────────────────
  //  LETTERHEAD
  // ───────────────────────
  const logoSize = 22;
  const textX = logoData ? ML + logoSize + 4 : ML;
  if (logoData) doc.addImage(logoData, 'PNG', ML, 6, logoSize, logoSize);

  // School name (left side)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(0, 0, 0);
  doc.text(sName.toUpperCase(), textX, 14);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(50, 50, 50);
  const addrParts = [school?.address, school?.city, school?.province, school?.postalCode].filter(Boolean);
  if (addrParts.length) doc.text(addrParts.join(', '), textX, 20);
  const contactParts = [
    school?.phone && `Tel: ${school.phone}`,
    school?.email && `Email: ${school.email}`,
    school?.registrationNumber && `Reg No: ${school.registrationNumber}`,
    school?.principalName && `Principal: ${school.principalName}`,
  ].filter(Boolean);
  if (contactParts.length) doc.text(contactParts.join('     '), textX, 25.5);

  // Right side — document title block
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(0, 0, 0);
  doc.text('PAYSLIP', MR, 13, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 100, 100);
  doc.text('CONFIDENTIAL DOCUMENT', MR, 19, { align: 'right' });

  doc.setTextColor(40, 40, 40);
  doc.setFontSize(8);
  doc.text(`Pay Period:  ${run.payPeriodLabel}`, MR, 25, { align: 'right' });
  doc.text(`Pay Date:    ${run.payDate}`, MR, 30, { align: 'right' });

  // ── Double rule separator ──
  doc.setTextColor(0, 0, 0);
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.8);
  doc.line(ML, 33, MR, 33);
  doc.setLineWidth(0.2);
  doc.line(ML, 34.5, MR, 34.5);

  // ───────────────────────
  //  EMPLOYEE + PAYMENT BOXES
  // ───────────────────────
  const boxY = 37.5;
  const boxH = 31;

  // Box outlines
  doc.setDrawColor(160, 160, 160);
  doc.setLineWidth(0.25);
  doc.rect(ML, boxY, colW, boxH);
  doc.rect(col2X, boxY, colW, boxH);

  // Header fills
  doc.setFillColor(30, 30, 30);
  doc.rect(ML, boxY, colW, 6.5, 'F');
  doc.rect(col2X, boxY, colW, 6.5, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(255, 255, 255);
  doc.text('EMPLOYEE DETAILS', ML + 2.5, boxY + 4.5);
  doc.text('EMPLOYER DETAILS', col2X + 2.5, boxY + 4.5);

  // Row content — employee (left box)
  const empRows = [
    ['Name',        staff.name],
    ['Employee No', staff.employeeNumber || '—'],
    ['Department',  staff.department || '—'],
    ['Position',    staff.jobTitle || '—'],
    ['ID Number',   staff.idNumber || '—'],
  ];

  // Row content — employer / school (right box)
  const addrLine = [school?.address, school?.city, school?.province].filter(Boolean).join(', ') || '—';
  const employerRows = [
    ['Name',       sName],
    ['Address',    addrLine],
    ['Tel',        school?.phone || '—'],
    ['Email',      school?.email || '—'],
    ['Reg No',     school?.registrationNumber || '—'],
  ];

  doc.setFontSize(8);
  empRows.forEach(([label, value], i) => {
    const ry = boxY + 10.5 + i * 5;
    doc.setFont('helvetica', 'bold');   doc.setTextColor(0, 0, 0);   doc.text(label + ':', ML + 2.5, ry);
    doc.setFont('helvetica', 'normal'); doc.setTextColor(40, 40, 40); doc.text(value, ML + 32, ry);
  });
  employerRows.forEach(([label, value], i) => {
    const ry = boxY + 10.5 + i * 5;
    doc.setFont('helvetica', 'bold');   doc.setTextColor(0, 0, 0);   doc.text(label + ':', col2X + 2.5, ry);
    doc.setFont('helvetica', 'normal'); doc.setTextColor(40, 40, 40);
    // Truncate long values so they don't overflow the column
    const maxW = colW - 40;
    doc.text(doc.splitTextToSize(value, maxW)[0] ?? value, col2X + 28, ry);
  });

  // ───────────────────────
  //  EARNINGS & DEDUCTIONS TABLES
  // ───────────────────────
  const tableStartY = boxY + boxH + 4;

  const earningsRows: (string | { content: string; styles: object })[][] = [
    ['Basic Salary', ZAR(payslip.basicSalary)],
    ...(payslip.allowances ?? []).map(a => [a.name, ZAR(a.amount)]),
    ...(payslip.overtimeAmount > 0
      ? [[`Overtime (${payslip.overtimeHours}h × R${payslip.overtimeRate}/hr)`, ZAR(payslip.overtimeAmount)]]
      : []),
    ...(payslip.commissionAmount > 0 ? [['Commission', ZAR(payslip.commissionAmount)]] : []),
    ...(payslip.bonus > 0            ? [['Bonus / Incentive', ZAR(payslip.bonus)]] : []),
    [{ content: 'GROSS PAY', styles: { fontStyle: 'bold', fillColor: [230, 230, 230], textColor: [0, 0, 0] } },
     { content: ZAR(payslip.grossPay), styles: { fontStyle: 'bold', fillColor: [230, 230, 230], textColor: [0, 0, 0] } }],
  ];

  const deducRows: (string | { content: string; styles: object })[][] = [
    ['PAYE (Income Tax)', ZAR(payslip.paye)],
    ['UIF (Employee 1%)', ZAR(payslip.uifEmployee)],
    ...(payslip.pensionEmployee > 0 ? [[`Pension Fund (${staff.pensionRate}%)`, ZAR(payslip.pensionEmployee)]] : []),
    ...(payslip.medicalAid > 0      ? [['Medical Aid', ZAR(payslip.medicalAid)]] : []),
    ...(payslip.otherDeductions ?? []).map(d => [d.name, ZAR(d.amount)]),
    [{ content: 'TOTAL DEDUCTIONS', styles: { fontStyle: 'bold', fillColor: [230, 230, 230], textColor: [0, 0, 0] } },
     { content: ZAR(payslip.totalDeductions), styles: { fontStyle: 'bold', fillColor: [230, 230, 230], textColor: [0, 0, 0] } }],
  ];

  const tableOpts = {
    theme: 'striped' as const,
    headStyles: { fillColor: [20, 20, 20] as [number,number,number], textColor: 255 as number, fontSize: 8, fontStyle: 'bold' as const },
    bodyStyles: { fontSize: 8, textColor: [0, 0, 0] as [number,number,number] },
    alternateRowStyles: { fillColor: [245, 245, 245] as [number,number,number] },
    styles: { lineColor: [200, 200, 200] as [number,number,number], lineWidth: 0.15 },
  };

  autoTable(doc, {
    ...tableOpts,
    startY: tableStartY,
    head: [['Earnings', 'Amount']],
    body: earningsRows,
    columnStyles: { 1: { halign: 'right', cellWidth: 30 } },
    margin: { left: ML },
    tableWidth: colW,
  });

  const afterEarnings = (doc as any).lastAutoTable?.finalY ?? tableStartY + 50;

  autoTable(doc, {
    ...tableOpts,
    startY: tableStartY,
    head: [['Deductions', 'Amount']],
    body: deducRows,
    columnStyles: { 1: { halign: 'right', cellWidth: 30 } },
    margin: { left: col2X },
    tableWidth: colW,
  });

  const afterDeductions = (doc as any).lastAutoTable?.finalY ?? tableStartY + 50;
  const finalY = Math.max(afterEarnings, afterDeductions);

  // ───────────────────────
  //  NET PAY BANNER
  // ───────────────────────
  const netY = finalY + 5;
  doc.setFillColor(0, 0, 0);
  doc.rect(ML, netY, CW, 12, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('NET PAY', ML + 4, netY + 8);
  doc.setFontSize(13);
  doc.text(ZAR(payslip.netPay), MR, netY + 8, { align: 'right' });

  // ── Employer contributions + leave + reference ──
  const infoY = netY + 17;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(60, 60, 60);
  const infoParts: string[] = [
    `Employer Contributions:  UIF ${ZAR(payslip.uifEmployer)}   Pension ${ZAR(payslip.pensionEmployer)}`,
  ];
  if (payslip.leaveDaysTaken > 0 || payslip.leaveDaysBalance > 0)
    infoParts.push(`Leave:  ${payslip.leaveDaysTaken} day(s) taken   Balance: ${payslip.leaveDaysBalance} days`);
  if (payslip.paymentReference)
    infoParts.push(`Payment Ref: ${payslip.paymentReference}`);
  doc.text(infoParts.join('          '), ML, infoY);

  // ── Signature block ──
  const sigY = infoY + 10;
  const sigLineW = 65;

  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.4);

  // Left signature — Employee
  doc.line(ML, sigY, ML + sigLineW, sigY);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(0, 0, 0);
  doc.text('Employee Signature', ML, sigY + 4.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(80, 80, 80);
  doc.text(staff.name, ML, sigY + 9);
  doc.text('Date: ___________________', ML, sigY + 14);

  // Right signature — Authorised (Employer)
  const sig2X = MR - sigLineW;
  doc.setDrawColor(0, 0, 0);
  doc.line(sig2X, sigY, MR, sigY);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(0, 0, 0);
  doc.text('Authorised Signatory', sig2X, sigY + 4.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(80, 80, 80);
  doc.text(school?.principalName ? `Principal: ${school.principalName}` : sName, sig2X, sigY + 9);
  doc.text('Date: ___________________', sig2X, sigY + 14);

  // ── Footer ──
  doc.setDrawColor(180, 180, 180);
  doc.setLineWidth(0.25);
  doc.line(ML, PH - 10, MR, PH - 10);
  doc.setFontSize(7);
  doc.setTextColor(140, 140, 140);
  doc.text(`${sName}  ·  ${run.payPeriodLabel}  ·  Generated ${new Date().toLocaleDateString('en-ZA')}`, PW / 2, PH - 6, { align: 'center' });

  doc.save(`Payslip_${staff.name.replace(/\s+/g, '_')}_${run.payPeriodLabel.replace(/\s+/g, '_')}.pdf`);
}

/* ═══════════════════════════════════════════════════════
   MAIN PAYROLL TAB
═══════════════════════════════════════════════════════ */
type PaySubView = 'overview' | 'staff' | 'runs' | 'payslips' | 'lines';

export default function PayrollTab() {
  const { school, user } = useAuth();
  const { data: payrollStaff, refetch: refetchStaff } = usePayrollStaff();
  const { data: runs, refetch: refetchRuns } = usePayrollRuns();
  const { data: payslips, refetch: refetchPayslips } = usePayrollPayslips();
  const { data: lineItems, refetch: refetchLines } = usePayrollLineItems();
  const { data: teachers } = useTeachers();

  const [subView, setSubView] = useState<PaySubView>('overview');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [runFilter, setRunFilter] = useState('');
  const [slipStatusFilter, setSlipStatusFilter] = useState('');
  const [expandedRun, setExpandedRun] = useState<string | null>(null);

  // Modals
  const [staffModalOpen, setStaffModalOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<PayrollStaff | null>(null);
  const [runModalOpen, setRunModalOpen] = useState(false);
  const [editingRun, setEditingRun] = useState<PayrollRun | null>(null);
  const [payslipModalOpen, setPayslipModalOpen] = useState(false);
  const [editingPayslip, setEditingPayslip] = useState<PayrollPayslip | null>(null);
  const [lineModalOpen, setLineModalOpen] = useState(false);
  const [editingLine, setEditingLine] = useState<PayrollLineItem | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteTable, setDeleteTable] = useState('payroll_staff');
  const [processingRunId, setProcessingRunId] = useState<string | null>(null);

  /* ── Enriched types for display ── */
  const enrichedPayslips = useMemo(() =>
    payslips.map(p => ({
      ...p,
      staffName: payrollStaff.find(s => s.id === p.staffId)?.name ?? '—',
      runLabel: runs.find(r => r.id === p.runId)?.payPeriodLabel ?? '—',
    })), [payslips, payrollStaff, runs]);

  const enrichedLines = useMemo(() =>
    lineItems.map(l => ({
      ...l,
      staffName: payrollStaff.find(s => s.id === l.staffId)?.name ?? '—',
    })), [lineItems, payrollStaff]);

  /* ── Stats ── */
  const activeStaff = useMemo(() => payrollStaff.filter(s => s.status === 'active'), [payrollStaff]);
  const totalMonthly = useMemo(() => activeStaff.reduce((s, st) => s + st.basicSalary, 0), [activeStaff]);
  const avgSalary = useMemo(() => activeStaff.length ? totalMonthly / activeStaff.length : 0, [totalMonthly, activeStaff]);
  const completedRuns = useMemo(() => runs.filter(r => r.status === 'completed'), [runs]);
  const ytdTotal = useMemo(() => completedRuns.reduce((s, r) => s + r.totalNet, 0), [completedRuns]);
  const pendingPayslips = useMemo(() => payslips.filter(p => p.status === 'draft').length, [payslips]);

  /* ── Filtered data ── */
  const filteredStaff = useMemo(() => payrollStaff.filter(s => {
    const q = search.toLowerCase();
    const matchQ = !q || s.name.toLowerCase().includes(q) || s.email.toLowerCase().includes(q) || s.employeeNumber.toLowerCase().includes(q) || s.department.toLowerCase().includes(q);
    const matchType = !typeFilter || s.staffType === typeFilter;
    const matchStatus = !statusFilter || s.status === statusFilter;
    return matchQ && matchType && matchStatus;
  }), [payrollStaff, search, typeFilter, statusFilter]);

  const filteredPayslips = useMemo(() => enrichedPayslips.filter(p => {
    const q = search.toLowerCase();
    const matchQ = !q || (p.staffName ?? '').toLowerCase().includes(q) || (p.runLabel ?? '').toLowerCase().includes(q);
    const matchRun = !runFilter || p.runId === runFilter;
    const matchStatus = !slipStatusFilter || p.status === slipStatusFilter;
    return matchQ && matchRun && matchStatus;
  }), [enrichedPayslips, search, runFilter, slipStatusFilter]);

  const filteredLines = useMemo(() => enrichedLines.filter(l => {
    const q = search.toLowerCase();
    const matchQ = !q || (l.staffName ?? '').toLowerCase().includes(q) || l.name.toLowerCase().includes(q);
    const matchType = !typeFilter || l.itemType === typeFilter;
    return matchQ && matchType;
  }), [enrichedLines, search, typeFilter]);

  /* ── Handlers ── */
  const handleSaveStaff = async (data: Record<string, unknown>) => {
    if (editingStaff) await updateRow('payroll_staff', editingStaff.id, data);
    else await insertRow('payroll_staff', data, school?.id);
    await refetchStaff();
  };

  const handleSaveRun = async (data: Record<string, unknown>) => {
    if (editingRun) await updateRow('payroll_runs', editingRun.id, data);
    else await insertRow('payroll_runs', { ...data, created_by: user?.id }, school?.id);
    await refetchRuns();
  };

  const handleSavePayslip = async (id: string, data: Record<string, unknown>) => {
    await updateRow('payroll_payslips', id, data);
    await refetchPayslips();
    // Update run totals
    const runId = payslips.find(p => p.id === id)?.runId;
    if (runId) await updateRunTotals(runId);
  };

  const handleSaveLine = async (data: Record<string, unknown>) => {
    if (editingLine) await updateRow('payroll_line_items', editingLine.id, data);
    else await insertRow('payroll_line_items', data, school?.id);
    await refetchLines();
  };

  const handleDelete = async () => {
    if (deletingId) await deleteRow(deleteTable, deletingId);
    await refetchStaff(); await refetchRuns(); await refetchPayslips(); await refetchLines();
  };

  const updateRunTotals = async (runId: string) => {
    const runPayslips = payslips.filter(p => p.runId === runId);
    const totalGross = r2(runPayslips.reduce((s, p) => s + p.grossPay, 0));
    const totalDeductions = r2(runPayslips.reduce((s, p) => s + p.totalDeductions, 0));
    const totalNet = r2(runPayslips.reduce((s, p) => s + p.netPay, 0));
    await updateRow('payroll_runs', runId, { total_gross: totalGross, total_deductions: totalDeductions, total_net: totalNet, employee_count: runPayslips.length });
    await refetchRuns();
  };

  /* ── Process run (auto-generate payslips) ── */
  const handleProcessRun = async (run: PayrollRun) => {
    setProcessingRunId(run.id);
    try {
      // Delete existing draft payslips for this run
      const existing = payslips.filter(p => p.runId === run.id && p.status === 'draft');
      for (const p of existing) await deleteRow('payroll_payslips', p.id);

      let totalGross = 0, totalDed = 0, totalNet = 0;
      for (const staff of activeStaff) {
        const staffLines = lineItems.filter(l => l.staffId === staff.id && l.active);
        const allowances = staffLines.filter(l => l.itemType === 'allowance').map(l => ({
          name: l.name,
          amount: r2(l.isPercentage ? staff.basicSalary * l.amount / 100 : l.amount),
        }));
        const otherDeductions = staffLines.filter(l => l.itemType === 'deduction').map(l => ({
          name: l.name,
          amount: r2(l.isPercentage ? staff.basicSalary * l.amount / 100 : l.amount),
        }));
        const allowancesTotal = allowances.reduce((s, a) => s + a.amount, 0);
        const grossPay = r2(staff.basicSalary + allowancesTotal);
        const paye = staff.taxStatus === 'exempt' ? 0
          : staff.taxStatus === 'fixed' ? staff.fixedTaxAmount
          : computeMonthlyPAYE(grossPay);
        const uifEmp = staff.uifExempt ? 0 : Math.min(grossPay * 0.01, 177.12);
        const uifEmpl = uifEmp;
        const pensionEmp = r2(grossPay * (staff.pensionRate / 100));
        const pensionEmpl = pensionEmp;
        const otherDedTotal = otherDeductions.reduce((s, d) => s + d.amount, 0);
        const totalDeductions = r2(paye + uifEmp + pensionEmp + staff.medicalAidAmount + otherDedTotal);
        const netPay = r2(grossPay - totalDeductions);
        totalGross += grossPay; totalDed += totalDeductions; totalNet += netPay;
        await insertRow('payroll_payslips', {
          run_id: run.id, staff_id: staff.id, basic_salary: staff.basicSalary,
          allowances, gross_pay: grossPay, paye: r2(paye),
          uif_employee: r2(uifEmp), uif_employer: r2(uifEmpl),
          pension_employee: pensionEmp, pension_employer: pensionEmpl,
          medical_aid: staff.medicalAidAmount, other_deductions: otherDeductions,
          total_deductions: totalDeductions, net_pay: netPay, status: 'draft',
        }, school?.id);
      }
      await updateRow('payroll_runs', run.id, {
        status: 'processing', employee_count: activeStaff.length,
        total_gross: r2(totalGross), total_deductions: r2(totalDed), total_net: r2(totalNet),
        processed_at: new Date().toISOString(),
      });
      await refetchRuns(); await refetchPayslips();
      setSubView('payslips');
      setRunFilter(run.id);
    } finally { setProcessingRunId(null); }
  };

  const handleCompleteRun = async (run: PayrollRun) => {
    await updateRow('payroll_runs', run.id, { status: 'completed' });
    await refetchRuns();
  };

  const openDeleteStaff = (id: string) => { setDeletingId(id); setDeleteTable('payroll_staff'); setDeleteOpen(true); };
  const openDeleteRun = (id: string) => { setDeletingId(id); setDeleteTable('payroll_runs'); setDeleteOpen(true); };
  const openDeletePayslip = (id: string) => { setDeletingId(id); setDeleteTable('payroll_payslips'); setDeleteOpen(true); };
  const openDeleteLine = (id: string) => { setDeletingId(id); setDeleteTable('payroll_line_items'); setDeleteOpen(true); };

  const tabs: { key: PaySubView; label: string; icon: React.ElementType; count?: number }[] = [
    { key: 'overview', label: 'Overview',    icon: BarChart3 },
    { key: 'staff',    label: 'Staff',       icon: Users,        count: payrollStaff.length },
    { key: 'runs',     label: 'Pay Runs',    icon: CalendarDays, count: runs.length },
    { key: 'payslips', label: 'Payslips',    icon: Receipt,      count: pendingPayslips || undefined },
    { key: 'lines',    label: 'Allowances & Deductions', icon: Layers, count: lineItems.length },
  ];

  /* ─────────────────────────── RENDER ─────────────────────────── */
  return (
    <div className="space-y-4">
      {/* Sub-nav */}
      <div className="flex items-center gap-1 flex-wrap">
        {tabs.map(t => (
          <button key={t.key} onClick={() => { setSubView(t.key); setSearch(''); setTypeFilter(''); setStatusFilter(''); }}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${subView === t.key ? 'bg-primary text-primary-foreground' : 'bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground'}`}>
            <t.icon size={13} />
            {t.label}
            {t.count != null && t.count > 0 && (
              <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${subView === t.key ? 'bg-white/20 text-white' : 'bg-primary/15 text-primary'}`}>{t.count}</span>
            )}
          </button>
        ))}
      </div>

      {/* ══════════ OVERVIEW ══════════ */}
      {subView === 'overview' && (
        <div className="space-y-4">
          {/* Stat cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: 'Active Staff',     value: activeStaff.length, icon: UserCheck,   color: 'text-blue-600',    bg: 'bg-blue-500/10' },
              { label: 'Monthly Payroll',  value: ZAR(totalMonthly),  icon: Banknote,    color: 'text-emerald-600', bg: 'bg-emerald-500/10' },
              { label: 'Avg Basic Salary', value: ZAR(avgSalary),     icon: TrendingUp,  color: 'text-purple-600',  bg: 'bg-purple-500/10' },
              { label: 'Pay Runs',         value: runs.length,        icon: CalendarDays,color: 'text-amber-600',   bg: 'bg-amber-500/10' },
              { label: 'YTD Paid (Net)',   value: ZAR(ytdTotal),      icon: CreditCard,  color: 'text-teal-600',    bg: 'bg-teal-500/10' },
              { label: 'Pending Payslips', value: pendingPayslips,    icon: Clock,       color: 'text-orange-600',  bg: 'bg-orange-500/10' },
            ].map(c => (
              <div key={c.label} className="lumina-card p-4 flex items-center gap-3">
                <div className={`p-2.5 rounded-xl shrink-0 ${c.bg}`}><c.icon size={18} className={c.color} /></div>
                <div className="min-w-0"><p className="text-[10px] text-muted-foreground truncate">{c.label}</p><p className="text-sm font-bold text-foreground truncate">{c.value}</p></div>
              </div>
            ))}
          </div>

          {/* Staff type breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="lumina-card p-4">
              <h3 className="text-sm font-semibold text-foreground mb-3">Staff by Type</h3>
              <div className="space-y-2">
                {STAFF_TYPES.map(t => {
                  const cnt = payrollStaff.filter(s => s.staffType === t.value).length;
                  if (cnt === 0) return null;
                  const pct = payrollStaff.length ? Math.round((cnt / payrollStaff.length) * 100) : 0;
                  return (
                    <div key={t.value} className="flex items-center gap-3">
                      <div className="w-20 shrink-0"><Bdg text={t.label} className={t.color} /></div>
                      <div className="flex-1 bg-muted rounded-full h-2"><div className="h-2 rounded-full bg-primary/70" style={{ width: `${pct}%` }} /></div>
                      <span className="text-xs text-muted-foreground w-6 text-right">{cnt}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="lumina-card p-4">
              <h3 className="text-sm font-semibold text-foreground mb-3">Recent Pay Runs</h3>
              {runs.length === 0 && <p className="text-sm text-muted-foreground text-center py-4">No pay runs yet</p>}
              <div className="space-y-2">
                {[...runs].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 5).map(r => {
                  const si = RUN_STATUSES.find(s => s.value === r.status);
                  return (
                    <div key={r.id} className="flex items-center justify-between py-1.5 border-b border-border last:border-0">
                      <div>
                        <p className="text-xs font-semibold text-foreground">{r.payPeriodLabel}</p>
                        <p className="text-[10px] text-muted-foreground">{r.employeeCount} staff · Pay: {r.payDate}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs font-bold text-foreground">{ZAR(r.totalNet)}</p>
                        {si && <Bdg text={si.label} className={si.color} />}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Salary range breakdown */}
          <div className="lumina-card p-4">
            <h3 className="text-sm font-semibold text-foreground mb-3">Salary Distribution</h3>
            <div className="grid grid-cols-4 gap-3">
              {[
                { label: '< R10k',             range: [0, 10000] },
                { label: 'R10k – R25k',        range: [10000, 25000] },
                { label: 'R25k – R50k',        range: [25000, 50000] },
                { label: '> R50k',             range: [50000, Infinity] },
              ].map(b => {
                const cnt = activeStaff.filter(s => s.basicSalary >= b.range[0] && s.basicSalary < b.range[1]).length;
                return (
                  <div key={b.label} className="rounded-lg border border-border p-3 text-center">
                    <p className="text-lg font-bold text-foreground">{cnt}</p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">{b.label}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ══════════ STAFF ══════════ */}
      {subView === 'staff' && (
        <div className="space-y-3">
          {/* Filters */}
          <div className="flex flex-wrap gap-2">
            <div className="flex items-center gap-1.5 flex-1 min-w-40 bg-muted/40 border border-border rounded-lg px-2.5 py-1.5">
              <Search size={13} className="text-muted-foreground shrink-0" />
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search staff…" className="bg-transparent text-xs outline-none flex-1 placeholder:text-muted-foreground" />
              {search && <button onClick={() => setSearch('')}><X size={12} className="text-muted-foreground" /></button>}
            </div>
            <select value={typeFilter} onChange={e => setTypeFilter(e.target.value)} className="lumina-input text-xs py-1.5 min-w-32">
              <option value="">All Types</option>
              {STAFF_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
            <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="lumina-input text-xs py-1.5 min-w-32">
              <option value="">All Statuses</option>
              {STAFF_STATUSES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
            <button onClick={() => { setEditingStaff(null); setStaffModalOpen(true); }} className="lumina-btn-primary text-xs px-3 py-1.5 flex items-center gap-1.5 shrink-0">
              <Plus size={13} /> Add Staff
            </button>
          </div>

          {/* Table */}
          <div className="lumina-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-muted/40 border-b border-border">
                  <tr>
                    {['Emp No.','Name','Type','Department','Pay Freq.','Basic Salary','Status','Actions'].map(h => (
                      <th key={h} className="px-3 py-2.5 text-left text-[11px] font-semibold text-muted-foreground">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredStaff.length === 0 && (
                    <tr><td colSpan={8} className="px-3 py-8 text-center text-muted-foreground">No staff found</td></tr>
                  )}
                  {filteredStaff.map(s => {
                    const typeInfo = STAFF_TYPES.find(t => t.value === s.staffType);
                    const statusInfo = STAFF_STATUSES.find(st => st.value === s.status);
                    const freqInfo = PAY_FREQS.find(f => f.value === s.payFrequency);
                    return (
                      <tr key={s.id} className="hover:bg-muted/20 transition-colors">
                        <td className="px-3 py-2.5 text-muted-foreground">{s.employeeNumber || '—'}</td>
                        <td className="px-3 py-2.5">
                          <p className="font-semibold text-foreground">{s.name}</p>
                          <p className="text-[10px] text-muted-foreground">{s.jobTitle || s.email}</p>
                        </td>
                        <td className="px-3 py-2.5">{typeInfo && <Bdg text={typeInfo.label} className={typeInfo.color} />}</td>
                        <td className="px-3 py-2.5 text-muted-foreground">{s.department || '—'}</td>
                        <td className="px-3 py-2.5 text-muted-foreground">{freqInfo?.label}</td>
                        <td className="px-3 py-2.5 font-semibold text-foreground">{ZAR(s.basicSalary)}</td>
                        <td className="px-3 py-2.5">{statusInfo && <Bdg text={statusInfo.label} className={statusInfo.color} />}</td>
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-0.5">
                            <button onClick={() => { setEditingStaff(s); setStaffModalOpen(true); }} className="p-1.5 rounded hover:bg-muted/70 text-muted-foreground hover:text-foreground" title="Edit"><Pencil size={13} /></button>
                            <button onClick={() => openDeleteStaff(s.id)} className="p-1.5 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive" title="Delete"><Trash2 size={13} /></button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ══════════ PAY RUNS ══════════ */}
      {subView === 'runs' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">{runs.length} pay run{runs.length !== 1 ? 's' : ''} total</p>
            <button onClick={() => { setEditingRun(null); setRunModalOpen(true); }} className="lumina-btn-primary text-xs px-3 py-1.5 flex items-center gap-1.5">
              <Plus size={13} /> Create Pay Run
            </button>
          </div>

          {runs.length === 0 && (
            <div className="lumina-card p-10 text-center">
              <CalendarDays size={32} className="text-muted-foreground mx-auto mb-2 opacity-40" />
              <p className="text-sm text-muted-foreground">No pay runs yet. Create your first pay run to get started.</p>
            </div>
          )}

          <div className="space-y-3">
            {[...runs].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).map(run => {
              const si = RUN_STATUSES.find(s => s.value === run.status);
              const isExpanded = expandedRun === run.id;
              const runPayslips = payslips.filter(p => p.runId === run.id);
              const isProcessing = processingRunId === run.id;
              return (
                <div key={run.id} className="lumina-card overflow-hidden">
                  <div className="flex items-center justify-between p-4">
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <button onClick={() => setExpandedRun(isExpanded ? null : run.id)} className="p-1 text-muted-foreground hover:text-foreground">
                        {isExpanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                      </button>
                      <div>
                        <p className="text-sm font-bold text-foreground">{run.payPeriodLabel}</p>
                        <p className="text-[11px] text-muted-foreground">{run.periodStart} – {run.periodEnd} · Pay Date: <span className="font-medium">{run.payDate}</span></p>
                      </div>
                    </div>
                    <div className="hidden sm:flex items-center gap-6 text-center">
                      <div><p className="text-[10px] text-muted-foreground">Staff</p><p className="text-sm font-bold">{run.employeeCount}</p></div>
                      <div><p className="text-[10px] text-muted-foreground">Gross</p><p className="text-sm font-bold">{ZAR(run.totalGross)}</p></div>
                      <div><p className="text-[10px] text-muted-foreground">Net Pay</p><p className="text-sm font-bold text-emerald-600">{ZAR(run.totalNet)}</p></div>
                    </div>
                    <div className="flex items-center gap-2 ml-4">
                      {si && <Bdg text={si.label} className={si.color} />}
                      <div className="flex items-center gap-0.5">
                        {run.status === 'draft' && (
                          <button onClick={() => handleProcessRun(run)} disabled={isProcessing} className="p-1.5 rounded hover:bg-emerald-500/10 text-muted-foreground hover:text-emerald-600 disabled:opacity-50" title="Process Run">
                            {isProcessing ? <RefreshCw size={13} className="animate-spin" /> : <Play size={13} />}
                          </button>
                        )}
                        {run.status === 'processing' && (
                          <button onClick={() => handleCompleteRun(run)} className="p-1.5 rounded hover:bg-emerald-500/10 text-muted-foreground hover:text-emerald-600" title="Mark Completed">
                            <CheckCircle2 size={13} />
                          </button>
                        )}
                        <button onClick={() => { setRunFilter(run.id); setSubView('payslips'); }} className="p-1.5 rounded hover:bg-muted/70 text-muted-foreground hover:text-foreground" title="View Payslips"><Eye size={13} /></button>
                        <button onClick={() => { setEditingRun(run); setRunModalOpen(true); }} className="p-1.5 rounded hover:bg-muted/70 text-muted-foreground hover:text-foreground" title="Edit"><Pencil size={13} /></button>
                        <button onClick={() => openDeleteRun(run.id)} className="p-1.5 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive" title="Delete"><Trash2 size={13} /></button>
                      </div>
                    </div>
                  </div>
                  {isExpanded && runPayslips.length > 0 && (
                    <div className="border-t border-border bg-muted/10 px-4 py-3">
                      <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-2">Payslips in this Run</p>
                      <div className="space-y-1">
                        {runPayslips.slice(0, 8).map(p => {
                          const st = payrollStaff.find(s => s.id === p.staffId);
                          const psi = PAYSLIP_STATUSES.find(s => s.value === p.status);
                          return (
                            <div key={p.id} className="flex items-center justify-between text-xs py-1">
                              <span className="text-foreground">{st?.name ?? '—'}</span>
                              <div className="flex items-center gap-3">
                                <span className="text-muted-foreground">Gross: {ZAR(p.grossPay)}</span>
                                <span className="font-semibold text-emerald-600">Net: {ZAR(p.netPay)}</span>
                                {psi && <Bdg text={psi.label} className={psi.color} />}
                              </div>
                            </div>
                          );
                        })}
                        {runPayslips.length > 8 && <p className="text-[10px] text-muted-foreground">+{runPayslips.length - 8} more</p>}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ══════════ PAYSLIPS ══════════ */}
      {subView === 'payslips' && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <div className="flex items-center gap-1.5 flex-1 min-w-40 bg-muted/40 border border-border rounded-lg px-2.5 py-1.5">
              <Search size={13} className="text-muted-foreground shrink-0" />
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search staff or period…" className="bg-transparent text-xs outline-none flex-1 placeholder:text-muted-foreground" />
              {search && <button onClick={() => setSearch('')}><X size={12} className="text-muted-foreground" /></button>}
            </div>
            <select value={runFilter} onChange={e => setRunFilter(e.target.value)} className="lumina-input text-xs py-1.5 min-w-40">
              <option value="">All Pay Runs</option>
              {runs.map(r => <option key={r.id} value={r.id}>{r.payPeriodLabel}</option>)}
            </select>
            <select value={slipStatusFilter} onChange={e => setSlipStatusFilter(e.target.value)} className="lumina-input text-xs py-1.5 min-w-32">
              <option value="">All Statuses</option>
              {PAYSLIP_STATUSES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </div>

          <div className="lumina-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-muted/40 border-b border-border">
                  <tr>
                    {['Staff Member','Pay Period','Basic','Gross Pay','Deductions','Net Pay','Status','Actions'].map(h => (
                      <th key={h} className="px-3 py-2.5 text-left text-[11px] font-semibold text-muted-foreground">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredPayslips.length === 0 && (
                    <tr><td colSpan={8} className="px-3 py-8 text-center text-muted-foreground">No payslips found</td></tr>
                  )}
                  {filteredPayslips.map(p => {
                    const staff = payrollStaff.find(s => s.id === p.staffId);
                    const run = runs.find(r => r.id === p.runId);
                    const psi = PAYSLIP_STATUSES.find(s => s.value === p.status);
                    return (
                      <tr key={p.id} className="hover:bg-muted/20 transition-colors">
                        <td className="px-3 py-2.5">
                          <p className="font-semibold text-foreground">{p.staffName}</p>
                          <p className="text-[10px] text-muted-foreground">{staff?.jobTitle || staff?.staffType}</p>
                        </td>
                        <td className="px-3 py-2.5 text-muted-foreground">{p.runLabel}</td>
                        <td className="px-3 py-2.5">{ZAR(p.basicSalary)}</td>
                        <td className="px-3 py-2.5 font-semibold">{ZAR(p.grossPay)}</td>
                        <td className="px-3 py-2.5 text-red-500">{ZAR(p.totalDeductions)}</td>
                        <td className="px-3 py-2.5 font-bold text-emerald-600">{ZAR(p.netPay)}</td>
                        <td className="px-3 py-2.5">{psi && <Bdg text={psi.label} className={psi.color} />}</td>
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-0.5">
                            <button
                              onClick={() => { setEditingPayslip(p); setPayslipModalOpen(true); }}
                              className="p-1.5 rounded hover:bg-muted/70 text-muted-foreground hover:text-foreground" title="Edit Payslip"><Pencil size={13} /></button>
                            <button
                              onClick={() => { if (staff && run) generatePayslipPDF(p, staff, run, school ?? null); }}
                              className="p-1.5 rounded hover:bg-blue-500/10 text-muted-foreground hover:text-blue-600" title="Download PDF"><Download size={13} /></button>
                            {p.status === 'approved' && (
                              <button onClick={async () => { await updateRow('payroll_payslips', p.id, { status: 'paid' }); await refetchPayslips(); }}
                                className="p-1.5 rounded hover:bg-emerald-500/10 text-muted-foreground hover:text-emerald-600" title="Mark Paid"><CheckCircle2 size={13} /></button>
                            )}
                            <button onClick={() => openDeletePayslip(p.id)} className="p-1.5 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive" title="Delete"><Trash2 size={13} /></button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ══════════ ALLOWANCES & DEDUCTIONS ══════════ */}
      {subView === 'lines' && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <div className="flex items-center gap-1.5 flex-1 min-w-40 bg-muted/40 border border-border rounded-lg px-2.5 py-1.5">
              <Search size={13} className="text-muted-foreground shrink-0" />
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search staff or item…" className="bg-transparent text-xs outline-none flex-1 placeholder:text-muted-foreground" />
              {search && <button onClick={() => setSearch('')}><X size={12} className="text-muted-foreground" /></button>}
            </div>
            <select value={typeFilter} onChange={e => setTypeFilter(e.target.value)} className="lumina-input text-xs py-1.5 min-w-36">
              <option value="">All Types</option>
              <option value="allowance">Allowances</option>
              <option value="deduction">Deductions</option>
            </select>
            <button onClick={() => { setEditingLine(null); setLineModalOpen(true); }} className="lumina-btn-primary text-xs px-3 py-1.5 flex items-center gap-1.5 shrink-0">
              <Plus size={13} /> Add Item
            </button>
          </div>

          <div className="lumina-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-muted/40 border-b border-border">
                  <tr>
                    {['Staff Member','Type','Name','Amount','Recurring','Active','Actions'].map(h => (
                      <th key={h} className="px-3 py-2.5 text-left text-[11px] font-semibold text-muted-foreground">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredLines.length === 0 && (
                    <tr><td colSpan={7} className="px-3 py-8 text-center text-muted-foreground">No allowances or deductions configured. Add recurring items to auto-populate payslips.</td></tr>
                  )}
                  {filteredLines.map(l => (
                    <tr key={l.id} className="hover:bg-muted/20 transition-colors">
                      <td className="px-3 py-2.5 font-semibold text-foreground">{l.staffName}</td>
                      <td className="px-3 py-2.5">
                        <Bdg text={l.itemType === 'allowance' ? 'Allowance' : 'Deduction'} className={l.itemType === 'allowance' ? 'text-emerald-600 bg-emerald-500/10' : 'text-red-600 bg-red-500/10'} />
                      </td>
                      <td className="px-3 py-2.5 text-foreground">{l.name}</td>
                      <td className="px-3 py-2.5 font-semibold">{l.isPercentage ? `${l.amount}%` : ZAR(l.amount)}</td>
                      <td className="px-3 py-2.5">{l.recurring ? <span className="text-emerald-600">✓</span> : <span className="text-muted-foreground">—</span>}</td>
                      <td className="px-3 py-2.5">{l.active ? <span className="text-emerald-600">Active</span> : <span className="text-muted-foreground">Inactive</span>}</td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-0.5">
                          <button onClick={() => { setEditingLine(l); setLineModalOpen(true); }} className="p-1.5 rounded hover:bg-muted/70 text-muted-foreground hover:text-foreground"><Pencil size={13} /></button>
                          <button onClick={() => openDeleteLine(l.id)} className="p-1.5 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive"><Trash2 size={13} /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ══════════ MODALS ══════════ */}
      <StaffFormModal
        open={staffModalOpen}
        onClose={() => setStaffModalOpen(false)}
        initial={editingStaff ?? {}}
        onSubmit={handleSaveStaff}
        employees={teachers}
      />
      <RunFormModal
        open={runModalOpen}
        onClose={() => setRunModalOpen(false)}
        initial={editingRun ?? {}}
        onSubmit={handleSaveRun}
      />
      <PayslipModal
        open={payslipModalOpen}
        onClose={() => setPayslipModalOpen(false)}
        payslip={editingPayslip}
        staff={editingPayslip ? (payrollStaff.find(s => s.id === editingPayslip.staffId) ?? null) : null}
        run={editingPayslip ? (runs.find(r => r.id === editingPayslip.runId) ?? null) : null}
        onSubmit={handleSavePayslip}
      />
      <LineItemModal
        open={lineModalOpen}
        onClose={() => setLineModalOpen(false)}
        initial={editingLine ?? {}}
        staffList={payrollStaff}
        onSubmit={handleSaveLine}
      />
      <DeleteDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        title="Delete record?"
        description="This action cannot be undone."
      />
    </div>
  );
}
