import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { DataTable } from '@/components/shared/DataTable';
import { StatCard } from '@/components/shared/StatCard';
import { DeleteDialog } from '@/components/shared/FormModal';
import { usePayments, useStudents, useStudentFees } from '@/hooks/useAdminData';
import { insertRow, updateRow, deleteRow } from '@/lib/crud';
import { useAuth } from '@/contexts/AuthContext';
import { useI18n } from '@/contexts/I18nContext';
import { sendEmail } from '@/lib/email';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { CreditCard, CheckCircle, Clock, AlertTriangle, Plus, Pencil, Trash2, Loader2, Search, TrendingUp, Users, Receipt, Send, BarChart3, ChevronDown, ChevronUp, Wallet, Download, FileText, Mail, CalendarRange, Percent, Hash, StickyNote, Printer, Eye, DollarSign, Target } from 'lucide-react';
import { useState, useEffect, useMemo, useRef } from 'react';
import type { Payment, Student, StudentFee } from '@/types';

const BILLING_PERIODS = [
  { value: '', label: 'No Period' },
  { value: 'term_1', label: 'Term 1' },
  { value: 'term_2', label: 'Term 2' },
  { value: 'term_3', label: 'Term 3' },
  { value: 'term_4', label: 'Term 4' },
  { value: 'semester_1', label: 'Semester 1' },
  { value: 'semester_2', label: 'Semester 2' },
  { value: 'trimester_1', label: 'Trimester 1' },
  { value: 'trimester_2', label: 'Trimester 2' },
  { value: 'trimester_3', label: 'Trimester 3' },
  { value: 'annual', label: 'Annual' },
] as const;

const PAYMENT_METHODS = [
  { value: 'cash', label: 'Cash' },
  { value: 'eft', label: 'EFT / Bank Transfer' },
  { value: 'card', label: 'Card Payment' },
  { value: 'debit_order', label: 'Debit Order' },
  { value: 'bank_deposit', label: 'Bank Deposit' },
  { value: 'other', label: 'Other' },
] as const;

const methodLabel = (val?: string) => PAYMENT_METHODS.find(m => m.value === val)?.label ?? val ?? 'Cash';

const periodLabel = (val?: string) => BILLING_PERIODS.find(p => p.value === val)?.label ?? val ?? '';

/* ─── Fee Statement PDF Generator ─────────────────── */

function generateFeeStatementPdf(
  fee: StudentFee,
  student: Student | undefined,
  totalPaid: number,
  balance: number,
  paidPercent: number,
  paidPayments: Payment[],
  schoolName?: string,
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const now = new Date().toLocaleDateString('en-ZA', { year: 'numeric', month: 'long', day: 'numeric' });
  let y = 20;

  // Header
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text(schoolName || 'Snet Learning Hub', pageW / 2, y, { align: 'center' });
  y += 8;
  doc.setFontSize(12);
  doc.setFont('helvetica', 'normal');
  doc.text('Fee Statement / Invoice', pageW / 2, y, { align: 'center' });
  y += 6;
  doc.setFontSize(9);
  doc.setTextColor(100);
  doc.text(`Generated: ${now}`, pageW / 2, y, { align: 'center' });
  doc.setTextColor(0);
  y += 10;

  // Divider
  doc.setDrawColor(200);
  doc.line(15, y, pageW - 15, y);
  y += 8;

  // Student info
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('Student Details', 15, y);
  y += 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  const info = [
    ['Name:', fee.studentName ?? 'Unknown'],
    ['Grade:', student?.grade ? `Grade ${student.grade}` : 'N/A'],
    ['Fee Description:', fee.description],
    ['Billing Period:', fee.billingPeriod ? periodLabel(fee.billingPeriod) : 'N/A'],
    ['Due Date:', fee.dueDate ? new Date(fee.dueDate).toLocaleDateString('en-ZA', { day: 'numeric', month: 'long', year: 'numeric' }) : 'N/A'],
  ];
  info.forEach(([label, val]) => {
    doc.setFont('helvetica', 'bold');
    doc.text(label, 15, y);
    doc.setFont('helvetica', 'normal');
    doc.text(val, 55, y);
    y += 5;
  });
  y += 6;

  // Summary box
  doc.setFillColor(245, 245, 245);
  doc.roundedRect(15, y, pageW - 30, 22, 3, 3, 'F');
  y += 7;
  doc.setFontSize(10);
  const colW = (pageW - 30) / 3;
  // Total Fee
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100);
  doc.text('Total Fee', 15 + colW * 0.5, y, { align: 'center' });
  doc.setTextColor(0);
  doc.setFont('helvetica', 'bold');
  doc.text(`R ${fee.totalAmount.toLocaleString('en-ZA')}`, 15 + colW * 0.5, y + 7, { align: 'center' });
  // Paid
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100);
  doc.text('Total Paid', 15 + colW * 1.5, y, { align: 'center' });
  doc.setTextColor(34, 139, 34);
  doc.setFont('helvetica', 'bold');
  doc.text(`R ${totalPaid.toLocaleString('en-ZA')}`, 15 + colW * 1.5, y + 7, { align: 'center' });
  // Balance
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100);
  doc.text('Balance Due', 15 + colW * 2.5, y, { align: 'center' });
  doc.setTextColor(balance > 0 ? 200 : 34, balance > 0 ? 100 : 139, balance > 0 ? 0 : 34);
  doc.setFont('helvetica', 'bold');
  doc.text(balance === 0 ? 'Settled' : `R ${balance.toLocaleString('en-ZA')}`, 15 + colW * 2.5, y + 7, { align: 'center' });
  doc.setTextColor(0);
  y += 20;

  // Payment history table
  if (paidPayments.length > 0) {
    y += 4;
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.text('Payment History', 15, y);
    y += 2;

    autoTable(doc, {
      startY: y,
      margin: { left: 15, right: 15 },
      head: [['#', 'Date', 'Description', 'Method', 'Reference', 'Amount']],
      body: paidPayments.map((p, i) => [
        String(i + 1),
        new Date(p.date).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' }),
        p.description,
        methodLabel(p.paymentMethod),
        p.referenceNumber || '—',
        `R ${(p.amount - (p.discount ?? 0)).toLocaleString('en-ZA')}`,
      ]),
      styles: { fontSize: 8, cellPadding: 3 },
      headStyles: { fillColor: [99, 102, 241], textColor: 255, fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [248, 248, 255] },
      columnStyles: {
        0: { cellWidth: 10 },
        5: { halign: 'right', fontStyle: 'bold' },
      },
    });
  }

  // Footer
  const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 10;
  doc.setFontSize(8);
  doc.setTextColor(150);
  doc.text('This is a computer-generated statement. No signature required.', pageW / 2, finalY + 15, { align: 'center' });
  doc.text(`${paidPercent}% of total fees paid`, pageW / 2, finalY + 20, { align: 'center' });

  doc.save(`fee-statement-${(fee.studentName ?? 'student').replace(/\s+/g, '-').toLowerCase()}-${fee.billingPeriod || 'all'}.pdf`);
}

import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';

/* ─── Payment Form Modal with Student Lookup ─────────────────── */

interface PaymentFormProps {
  open: boolean;
  onClose: () => void;
  editingId: string | null;
  initial: { studentId: string; description: string; amount: number; date: string; status: string; billingPeriod: string; paymentMethod: string; referenceNumber: string; discount: number; notes: string };
  students: Student[];
  onSubmit: (data: { studentId: string; studentName: string; description: string; amount: number; date: string; status: string; billingPeriod: string; paymentMethod: string; referenceNumber: string; discount: number; notes: string }) => Promise<void>;
}

function PaymentFormModal({ open, onClose, editingId, initial, students, onSubmit }: PaymentFormProps) {
  const [studentId, setStudentId] = useState(initial.studentId);
  const [studentSearch, setStudentSearch] = useState('');
  const [description, setDescription] = useState(initial.description);
  const [amount, setAmount] = useState(initial.amount);
  const [date, setDate] = useState(initial.date);
  const [status, setStatus] = useState(initial.status);
  const [billingPeriod, setBillingPeriod] = useState(initial.billingPeriod);
  const [paymentMethod, setPaymentMethod] = useState(initial.paymentMethod);
  const [referenceNumber, setReferenceNumber] = useState(initial.referenceNumber);
  const [discount, setDiscount] = useState(initial.discount);
  const [notes, setNotes] = useState(initial.notes);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Reset form when modal opens/initial changes
  useEffect(() => {
    if (open) {
      setStudentId(initial.studentId);
      setDescription(initial.description);
      setAmount(initial.amount);
      setDate(initial.date);
      setStatus(initial.status);
      setBillingPeriod(initial.billingPeriod);
      setPaymentMethod(initial.paymentMethod);
      setReferenceNumber(initial.referenceNumber);
      setDiscount(initial.discount);
      setNotes(initial.notes);
      setStudentSearch('');
      setError('');
    }
  }, [open, initial]);

  const filteredStudents = useMemo(() => {
    if (!studentSearch.trim()) return [];
    const q = studentSearch.toLowerCase();
    return students.filter(s =>
      s.name.toLowerCase().includes(q) ||
      s.email.toLowerCase().includes(q) ||
      s.grade.toLowerCase().includes(q)
    ).slice(0, 6);
  }, [students, studentSearch]);

  const selectedStudent = students.find(s => s.id === studentId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentId) { setError('Please select a student'); return; }
    setSaving(true);
    setError('');
    try {
      const student = students.find(s => s.id === studentId);
      await onSubmit({
        studentId,
        studentName: student?.name ?? '',
        description,
        amount: Number(amount),
        date,
        status,
        billingPeriod,
        paymentMethod,
        referenceNumber,
        discount: Number(discount),
        notes,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={v => { if (!v) onClose(); }}>
      <DialogContent className="max-w-4xl w-[95vw]">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>{editingId ? 'Edit Payment' : 'Add Payment'}</DialogTitle>
            <DialogDescription>{editingId ? 'Update payment record.' : 'Record a new payment for a student.'}</DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 py-4">
            {/* Student Selector */}
            <div className="md:col-span-2">
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Student *</label>
              {selectedStudent ? (
                <div className="mt-1 flex items-center justify-between lumina-input py-2">
                  <div>
                    <span className="text-sm font-medium text-foreground">{selectedStudent.name}</span>
                    <span className="text-xs text-muted-foreground ml-2">Grade {selectedStudent.grade} · {selectedStudent.email}</span>
                  </div>
                  <button type="button" onClick={() => setStudentId('')} className="text-xs text-primary hover:underline">Change</button>
                </div>
              ) : (
                <div className="mt-1 relative">
                  <div className="relative">
                    <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <input
                      type="text"
                      value={studentSearch}
                      onChange={e => setStudentSearch(e.target.value)}
                      placeholder="Type a name, email, or grade..."
                      className="lumina-input pl-8 text-sm"
                      autoComplete="off"
                    />
                  </div>
                  {studentSearch.trim() && (
                    <div className="absolute z-10 left-0 right-0 mt-1 max-h-48 overflow-y-auto rounded-md border border-border/50 bg-background shadow-lg divide-y divide-border/30">
                      {filteredStudents.length === 0 ? (
                        <p className="p-3 text-xs text-muted-foreground text-center">No students found</p>
                      ) : (
                        filteredStudents.map(s => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => { setStudentId(s.id); setStudentSearch(''); }}
                            className="w-full text-left px-3 py-2 hover:bg-muted/50 transition-colors"
                          >
                            <div className="text-sm font-medium text-foreground">{s.name}</div>
                            <div className="text-xs text-muted-foreground">Grade {s.grade} · {s.email}</div>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Description */}
            <div className="md:col-span-2">
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Description *</label>
              <input
                type="text"
                value={description}
                onChange={e => setDescription(e.target.value)}
                placeholder="e.g. Term 1 Fees – Grade 10"
                required
                className="lumina-input mt-1 text-sm"
              />
            </div>

            {/* Amount */}
            <div>
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Amount (Rand) *</label>
              <input
                type="number"
                value={amount}
                onChange={e => setAmount(Number(e.target.value))}
                min={0}
                required
                className="lumina-input mt-1 text-sm"
              />
            </div>

            {/* Date */}
            <div>
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Date *</label>
              <input
                type="date"
                value={date}
                onChange={e => setDate(e.target.value)}
                required
                className="lumina-input mt-1 text-sm"
              />
            </div>

            {/* Status */}
            <div>
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Status *</label>
              <select
                value={status}
                onChange={e => setStatus(e.target.value)}
                required
                className="lumina-input mt-1 text-sm"
              >
                <option value="pending">Pending</option>
                <option value="paid">Paid</option>
                <option value="overdue">Overdue</option>
              </select>
            </div>

            {/* Billing Period */}
            <div>
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Billing Period</label>
              <select
                value={billingPeriod}
                onChange={e => setBillingPeriod(e.target.value)}
                className="lumina-input mt-1 text-sm"
              >
                {BILLING_PERIODS.map(p => (
                  <option key={p.value} value={p.value}>{p.label}</option>
                ))}
              </select>
            </div>

            {/* Payment Method */}
            <div>
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Payment Method</label>
              <select
                value={paymentMethod}
                onChange={e => setPaymentMethod(e.target.value)}
                className="lumina-input mt-1 text-sm"
              >
                {PAYMENT_METHODS.map(m => (
                  <option key={m.value} value={m.value}>{m.label}</option>
                ))}
              </select>
            </div>

            {/* Reference Number */}
            <div>
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Reference Number</label>
              <input
                type="text"
                value={referenceNumber}
                onChange={e => setReferenceNumber(e.target.value)}
                placeholder="e.g. TXN-001234"
                className="lumina-input mt-1 text-sm"
              />
            </div>

            {/* Discount */}
            <div>
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Discount (Rand)</label>
              <input
                type="number"
                value={discount}
                onChange={e => setDiscount(Number(e.target.value))}
                min={0}
                placeholder="0"
                className="lumina-input mt-1 text-sm"
              />
              {discount > 0 && amount > 0 && (
                <p className="text-[11px] text-primary mt-0.5">Net amount: R{(amount - discount).toLocaleString('en-ZA')} ({Math.round((discount / amount) * 100)}% off)</p>
              )}
            </div>

            {/* Notes */}
            <div>
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Notes</label>
              <textarea
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder="Additional notes about this payment..."
                rows={2}
                className="lumina-input mt-1 text-sm resize-none"
              />
            </div>

            {error && <p className="text-sm text-destructive md:col-span-2">{error}</p>}
          </div>

          <DialogFooter>
            <button type="button" onClick={onClose} className="lumina-btn-ghost text-sm" disabled={saving}>Cancel</button>
            <button type="submit" className="lumina-btn-primary text-sm" disabled={saving}>
              {saving && <Loader2 size={14} className="animate-spin" />}
              {saving ? 'Saving...' : 'Save'}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* ─── Bulk Fee Generator Modal ───────────────────────────────── */

interface BulkFeeProps {
  open: boolean;
  onClose: () => void;
  students: Student[];
  onGenerate: (data: { description: string; amount: number; date: string; grade: string; billingPeriod: string }) => Promise<void>;
}

function BulkFeeModal({ open, onClose, students, onGenerate }: BulkFeeProps) {
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState(0);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [grade, setGrade] = useState('');
  const [billingPeriod, setBillingPeriod] = useState('term_1');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const grades = useMemo(() => {
    const g = new Set(students.map(s => s.grade).filter(Boolean));
    return Array.from(g).sort((a, b) => parseInt(a) - parseInt(b));
  }, [students]);

  const targetStudents = grade ? students.filter(s => s.grade === grade) : students;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) { setError('Description is required'); return; }
    if (amount <= 0) { setError('Amount must be greater than 0'); return; }
    if (targetStudents.length === 0) { setError('No students found for this grade'); return; }
    setSaving(true);
    setError('');
    try {
      await onGenerate({ description, amount, date, grade, billingPeriod });
      onClose();
      setDescription('');
      setAmount(0);
      setGrade('');
      setBillingPeriod('term_1');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate fees');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={v => { if (!v) onClose(); }}>
      <DialogContent className="max-w-4xl w-[95vw]">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Send size={18} className="text-primary" /> Generate Bulk Fees</DialogTitle>
            <DialogDescription>Create a payment record for multiple students at once.</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 py-4">
            <div className="md:col-span-2">
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Fee Description *</label>
              <input type="text" value={description} onChange={e => setDescription(e.target.value)} placeholder="e.g. Term 2 School Fees 2026" required className="lumina-input mt-1 text-sm" />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Amount per Student *</label>
              <input type="number" value={amount} onChange={e => setAmount(Number(e.target.value))} min={1} required className="lumina-input mt-1 text-sm" />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Due Date *</label>
              <input type="date" value={date} onChange={e => setDate(e.target.value)} required className="lumina-input mt-1 text-sm" />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Target Grade</label>
              <select value={grade} onChange={e => setGrade(e.target.value)} className="lumina-input mt-1 text-sm">
                <option value="">All Grades ({students.length} students)</option>
                {grades.map(g => (
                  <option key={g} value={g}>Grade {g} ({students.filter(s => s.grade === g).length} students)</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Billing Period *</label>
              <select value={billingPeriod} onChange={e => setBillingPeriod(e.target.value)} className="lumina-input mt-1 text-sm">
                {BILLING_PERIODS.filter(p => p.value).map(p => (
                  <option key={p.value} value={p.value}>{p.label}</option>
                ))}
              </select>
            </div>
            <div className="md:col-span-2 p-3 rounded-lg bg-primary/5 border border-primary/10">
              <p className="text-sm font-medium text-foreground">
                {targetStudents.length} student{targetStudents.length !== 1 ? 's' : ''} × R{amount.toLocaleString('en-ZA')} = <span className="text-primary font-bold">R{(targetStudents.length * amount).toLocaleString('en-ZA')}</span>
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">Total fees to be generated</p>
            </div>
            {error && <p className="text-sm text-destructive md:col-span-2">{error}</p>}
          </div>
          <DialogFooter>
            <button type="button" onClick={onClose} className="lumina-btn-ghost text-sm" disabled={saving}>Cancel</button>
            <button type="submit" className="lumina-btn-primary text-sm" disabled={saving || targetStudents.length === 0}>
              {saving ? <><Loader2 size={14} className="animate-spin" /> Generating...</> : <><Send size={14} /> Generate {targetStudents.length} Fee{targetStudents.length !== 1 ? 's' : ''}</>}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* ─── AdminPayments Page ─────────────────────────────────────── */

/* ─── Fee Setup Modal: Set total fee per student per period ──── */

interface FeeSetupProps {
  open: boolean;
  onClose: () => void;
  editingFee: StudentFee | null;
  students: Student[];
  onSubmit: (data: { studentId: string; studentName: string; description: string; totalAmount: number; billingPeriod: string; dueDate: string; notes: string }) => Promise<void>;
}

function FeeSetupModal({ open, onClose, editingFee, students, onSubmit }: FeeSetupProps) {
  const [studentId, setStudentId] = useState('');
  const [studentSearch, setStudentSearch] = useState('');
  const [description, setDescription] = useState('School Fees');
  const [totalAmount, setTotalAmount] = useState(0);
  const [billingPeriod, setBillingPeriod] = useState('annual');
  const [dueDate, setDueDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      if (editingFee) {
        setStudentId(editingFee.studentId);
        setDescription(editingFee.description);
        setTotalAmount(editingFee.totalAmount);
        setBillingPeriod(editingFee.billingPeriod ?? 'annual');
        setDueDate(editingFee.dueDate ?? new Date().toISOString().slice(0, 10));
        setNotes(editingFee.notes ?? '');
      } else {
        setStudentId('');
        setDescription('School Fees');
        setTotalAmount(0);
        setBillingPeriod('annual');
        setDueDate(new Date().toISOString().slice(0, 10));
        setNotes('');
      }
      setStudentSearch('');
      setError('');
    }
  }, [open, editingFee]);

  const filteredStudents = useMemo(() => {
    if (!studentSearch.trim()) return [];
    const q = studentSearch.toLowerCase();
    return students.filter(s =>
      s.name.toLowerCase().includes(q) || s.email.toLowerCase().includes(q) || s.grade.toLowerCase().includes(q)
    ).slice(0, 6);
  }, [students, studentSearch]);

  const selectedStudent = students.find(s => s.id === studentId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentId) { setError('Please select a student'); return; }
    if (totalAmount <= 0) { setError('Total amount must be greater than 0'); return; }
    setSaving(true);
    setError('');
    try {
      await onSubmit({
        studentId,
        studentName: selectedStudent?.name ?? '',
        description,
        totalAmount: Number(totalAmount),
        billingPeriod,
        dueDate,
        notes,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save fee');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={v => { if (!v) onClose(); }}>
      <DialogContent className="max-w-4xl w-[95vw]">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Target size={18} className="text-primary" />
              {editingFee ? 'Edit Student Fee' : 'Set Student Fee'}
            </DialogTitle>
            <DialogDescription>Set the total fee a student owes. Payments will be subtracted automatically.</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 py-4">
            {/* Student Selector */}
            <div className="md:col-span-2">
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Student *</label>
              {selectedStudent ? (
                <div className="mt-1 flex items-center justify-between lumina-input py-2">
                  <div>
                    <span className="text-sm font-medium text-foreground">{selectedStudent.name}</span>
                    <span className="text-xs text-muted-foreground ml-2">Grade {selectedStudent.grade}</span>
                  </div>
                  {!editingFee && <button type="button" onClick={() => setStudentId('')} className="text-xs text-primary hover:underline">Change</button>}
                </div>
              ) : (
                <div className="mt-1 relative">
                  <div className="relative">
                    <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <input type="text" value={studentSearch} onChange={e => setStudentSearch(e.target.value)} placeholder="Search student..." className="lumina-input pl-8 text-sm" autoComplete="off" />
                  </div>
                  {studentSearch.trim() && (
                    <div className="absolute z-10 left-0 right-0 mt-1 max-h-48 overflow-y-auto rounded-md border border-border/50 bg-background shadow-lg divide-y divide-border/30">
                      {filteredStudents.length === 0 ? (
                        <p className="p-3 text-xs text-muted-foreground text-center">No students found</p>
                      ) : filteredStudents.map(s => (
                        <button key={s.id} type="button" onClick={() => { setStudentId(s.id); setStudentSearch(''); }} className="w-full text-left px-3 py-2 hover:bg-muted/50 transition-colors">
                          <div className="text-sm font-medium text-foreground">{s.name}</div>
                          <div className="text-xs text-muted-foreground">Grade {s.grade} · {s.email}</div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="md:col-span-2">
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Description *</label>
              <input type="text" value={description} onChange={e => setDescription(e.target.value)} required className="lumina-input mt-1 text-sm" placeholder="e.g. Annual School Fees 2026" />
            </div>

            <div>
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Total Fee (Rand) *</label>
              <input type="number" value={totalAmount} onChange={e => setTotalAmount(Number(e.target.value))} min={1} required className="lumina-input mt-1 text-sm" />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Due Date</label>
              <input type="date" value={dueDate} onChange={e => setDueDate(e.target.value)} className="lumina-input mt-1 text-sm" />
            </div>

            <div>
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Billing Period *</label>
              <select value={billingPeriod} onChange={e => setBillingPeriod(e.target.value)} className="lumina-input mt-1 text-sm">
                {BILLING_PERIODS.filter(p => p.value).map(p => (
                  <option key={p.value} value={p.value}>{p.label}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Notes</label>
              <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2} className="lumina-input mt-1 text-sm resize-none" placeholder="Optional notes..." />
            </div>

            {totalAmount > 0 && (
              <div className="md:col-span-2 p-3 rounded-lg bg-primary/5 border border-primary/10">
                <p className="text-sm font-medium text-foreground">
                  Total Fee: <span className="text-primary font-bold">R {totalAmount.toLocaleString('en-ZA')}</span>
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">This will be the full amount owed. Payments will reduce the balance.</p>
              </div>
            )}

            {error && <p className="text-sm text-destructive md:col-span-2">{error}</p>}
          </div>
          <DialogFooter>
            <button type="button" onClick={onClose} className="lumina-btn-ghost text-sm" disabled={saving}>Cancel</button>
            <button type="submit" className="lumina-btn-primary text-sm" disabled={saving}>
              {saving ? <><Loader2 size={14} className="animate-spin" /> Saving...</> : <><Target size={14} /> {editingFee ? 'Update Fee' : 'Set Fee'}</>}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export const PaymentsPanel = () => {
  const { school } = useAuth();
  const { t } = useI18n();
  const { data: payments, loading: paymentsLoading, refetch } = usePayments();
  const { data: students, loading: studentsLoading } = useStudents();
  const { data: studentFees, loading: feesLoading, refetch: refetchFees } = useStudentFees();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [studentFilter, setStudentFilter] = useState('');
  const [periodFilter, setPeriodFilter] = useState('');
  const [methodFilter, setMethodFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formInit, setFormInit] = useState({ studentId: '', description: '', amount: 0, date: new Date().toISOString().slice(0, 10), status: 'pending', billingPeriod: '', paymentMethod: 'cash', referenceNumber: '', discount: 0, notes: '' });
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [showGradeBreakdown, setShowGradeBreakdown] = useState(false);
  const [sendingReminder, setSendingReminder] = useState<string | null>(null);
  const [viewPayment, setViewPayment] = useState<Payment | null>(null);
  const receiptRef = useRef<HTMLDivElement>(null);

  // Fee setup state
  const [feeSetupOpen, setFeeSetupOpen] = useState(false);
  const [editingFee, setEditingFee] = useState<StudentFee | null>(null);
  const [feeDeleteOpen, setFeeDeleteOpen] = useState(false);
  const [deletingFeeId, setDeletingFeeId] = useState<string | null>(null);
  const [showAccountStatements, setShowAccountStatements] = useState(false);

  const loading = paymentsLoading || studentsLoading || feesLoading;

  const studentMap = useMemo(() => {
    const m = new Map<string, Student>();
    students.forEach(s => m.set(s.id, s));
    return m;
  }, [students]);

  const enrichedPayments = useMemo(() =>
    payments.map(p => ({
      ...p,
      studentName: p.studentId ? (studentMap.get(p.studentId)?.name ?? p.studentName ?? 'Unknown') : 'Unassigned',
    })),
    [payments, studentMap],
  );

  const openAdd = () => {
    setEditingId(null);
    setFormInit({ studentId: '', description: '', amount: 0, date: new Date().toISOString().slice(0, 10), status: 'pending', billingPeriod: '', paymentMethod: 'cash', referenceNumber: '', discount: 0, notes: '' });
    setFormOpen(true);
  };
  const openEdit = (p: Payment) => {
    setEditingId(p.id);
    setFormInit({ studentId: p.studentId ?? '', description: p.description, amount: p.amount, date: p.date, status: p.status, billingPeriod: p.billingPeriod ?? '', paymentMethod: p.paymentMethod ?? 'cash', referenceNumber: p.referenceNumber ?? '', discount: p.discount ?? 0, notes: p.notes ?? '' });
    setFormOpen(true);
  };
  const openDelete = (id: string) => { setDeletingId(id); setDeleteOpen(true); };

  const handleSubmit = async (data: { studentId: string; studentName: string; description: string; amount: number; date: string; status: string; billingPeriod: string; paymentMethod: string; referenceNumber: string; discount: number; notes: string }) => {
    const row = {
      student_id: data.studentId,
      student_name: data.studentName,
      description: data.description,
      amount: data.amount,
      date: data.date,
      status: data.status,
      billing_period: data.billingPeriod || null,
      payment_method: data.paymentMethod || 'cash',
      reference_number: data.referenceNumber || null,
      discount: data.discount || 0,
      notes: data.notes || null,
    };
    if (editingId) await updateRow('payments', editingId, row);
    else await insertRow('payments', row, school?.id);
    await refetch();
  };
  const handleDelete = async () => {
    if (deletingId) await deleteRow('payments', deletingId);
    await refetch();
  };

  const handleBulkGenerate = async (data: { description: string; amount: number; date: string; grade: string; billingPeriod: string }) => {
    const targets = data.grade ? students.filter(s => s.grade === data.grade) : students;
    for (const s of targets) {
      await insertRow('payments', {
        student_id: s.id,
        student_name: s.name,
        description: data.description,
        amount: data.amount,
        date: data.date,
        status: 'pending',
        billing_period: data.billingPeriod || null,
      }, school?.id);
    }
    await refetch();
  };

  const handleQuickStatus = async (paymentId: string, newStatus: string) => {
    await updateRow('payments', paymentId, { status: newStatus });
    await refetch();
  };

  // ─── Fee Setup Handlers ───
  const handleFeeSubmit = async (data: { studentId: string; studentName: string; description: string; totalAmount: number; billingPeriod: string; dueDate: string; notes: string }) => {
    const row = {
      student_id: data.studentId,
      student_name: data.studentName,
      description: data.description,
      total_amount: data.totalAmount,
      billing_period: data.billingPeriod || null,
      due_date: data.dueDate || null,
      notes: data.notes || null,
    };
    if (editingFee) await updateRow('student_fees', editingFee.id, row);
    else await insertRow('student_fees', row, school?.id);
    await refetchFees();
  };

  const handleFeeDelete = async () => {
    if (deletingFeeId) await deleteRow('student_fees', deletingFeeId);
    await refetchFees();
  };

  // ─── Student Account Statements: Fee total - Paid payments = Balance ───
  const accountStatements = useMemo(() => {
    return studentFees.map(fee => {
      // Find all "paid" payments for this student + billing period
      const studentPayments = payments.filter(p =>
        p.studentId === fee.studentId &&
        p.status === 'paid' &&
        (!fee.billingPeriod || p.billingPeriod === fee.billingPeriod)
      );
      const totalPaid = studentPayments.reduce((sum, p) => sum + (p.amount - (p.discount ?? 0)), 0);
      const balance = fee.totalAmount - totalPaid;
      const paidPercent = fee.totalAmount > 0 ? Math.round((totalPaid / fee.totalAmount) * 100) : 0;
      const student = studentMap.get(fee.studentId);
      return {
        fee,
        student,
        payments: studentPayments,
        totalPaid,
        balance: Math.max(0, balance),
        paidPercent: Math.min(100, paidPercent),
        isOverpaid: balance < 0,
        overpaidAmount: balance < 0 ? Math.abs(balance) : 0,
      };
    }).sort((a, b) => b.balance - a.balance);
  }, [studentFees, payments, studentMap]);

  const filtered = enrichedPayments.filter(p => {
    const matchesSearch = p.description.toLowerCase().includes(search.toLowerCase()) ||
      (p.studentName ?? '').toLowerCase().includes(search.toLowerCase()) ||
      (p.referenceNumber ?? '').toLowerCase().includes(search.toLowerCase());
    const matchesStatus = !statusFilter || p.status === statusFilter;
    const matchesStudent = !studentFilter || p.studentId === studentFilter;
    const matchesPeriod = !periodFilter || p.billingPeriod === periodFilter;
    const matchesMethod = !methodFilter || p.paymentMethod === methodFilter;
    const matchesDateFrom = !dateFrom || p.date >= dateFrom;
    const matchesDateTo = !dateTo || p.date <= dateTo;
    return matchesSearch && matchesStatus && matchesStudent && matchesPeriod && matchesMethod && matchesDateFrom && matchesDateTo;
  });

  const paid = payments.filter(p => p.status === 'paid');
  const pending = payments.filter(p => p.status === 'pending');
  const overdue = payments.filter(p => p.status === 'overdue');
  const totalCollected = paid.reduce((sum, p) => sum + p.amount, 0);
  const totalOutstanding = [...pending, ...overdue].reduce((sum, p) => sum + p.amount, 0);
  const totalBilled = payments.reduce((sum, p) => sum + p.amount, 0);
  const collectionRate = totalBilled > 0 ? Math.round((totalCollected / totalBilled) * 100) : 0;

  const formatRand = (amount: number) => `R ${amount.toLocaleString('en-ZA')}`;

  // Monthly revenue breakdown
  const monthlyData = useMemo(() => {
    const months: Record<string, { collected: number; outstanding: number; count: number }> = {};
    payments.forEach(p => {
      const d = new Date(p.date);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (!months[key]) months[key] = { collected: 0, outstanding: 0, count: 0 };
      months[key].count++;
      if (p.status === 'paid') months[key].collected += p.amount;
      else months[key].outstanding += p.amount;
    });
    return Object.entries(months).sort(([a], [b]) => a.localeCompare(b)).slice(-6);
  }, [payments]);

  // Grade breakdown
  const gradeBreakdown = useMemo(() => {
    const grades: Record<string, { paid: number; outstanding: number; students: number; total: number }> = {};
    enrichedPayments.forEach(p => {
      const student = p.studentId ? studentMap.get(p.studentId) : null;
      const grade = student?.grade ?? 'Unknown';
      if (!grades[grade]) grades[grade] = { paid: 0, outstanding: 0, students: 0, total: 0 };
      grades[grade].total++;
      if (p.status === 'paid') grades[grade].paid += p.amount;
      else grades[grade].outstanding += p.amount;
    });
    // Count unique students per grade
    const studentsByGrade: Record<string, Set<string>> = {};
    enrichedPayments.forEach(p => {
      const student = p.studentId ? studentMap.get(p.studentId) : null;
      const grade = student?.grade ?? 'Unknown';
      if (!studentsByGrade[grade]) studentsByGrade[grade] = new Set();
      if (p.studentId) studentsByGrade[grade].add(p.studentId);
    });
    Object.keys(grades).forEach(g => {
      grades[g].students = studentsByGrade[g]?.size ?? 0;
    });
    return Object.entries(grades).sort(([a], [b]) => {
      const na = parseInt(a), nb = parseInt(b);
      if (isNaN(na)) return 1;
      if (isNaN(nb)) return -1;
      return na - nb;
    });
  }, [enrichedPayments, studentMap]);

  // Days overdue calculation
  const getDaysOverdue = (dateStr: string) => {
    const d = new Date(dateStr);
    const now = new Date();
    const diff = Math.floor((now.getTime() - d.getTime()) / (1000 * 60 * 60 * 24));
    return diff > 0 ? diff : 0;
  };

  // Students with overdue payments
  const overdueStudents = useMemo(() => {
    const map = new Map<string, { name: string; total: number; count: number; oldest: string }>();
    overdue.forEach(p => {
      if (!p.studentId) return;
      const existing = map.get(p.studentId);
      if (existing) {
        existing.total += p.amount;
        existing.count++;
        if (p.date < existing.oldest) existing.oldest = p.date;
      } else {
        map.set(p.studentId, {
          name: studentMap.get(p.studentId)?.name ?? p.studentName ?? 'Unknown',
          total: p.amount,
          count: 1,
          oldest: p.date,
        });
      }
    });
    return Array.from(map.entries())
      .map(([id, d]) => ({ id, ...d, daysOverdue: getDaysOverdue(d.oldest) }))
      .sort((a, b) => b.total - a.total);
  }, [overdue, studentMap]);

  const studentsWithPayments = useMemo(() => {
    const ids = new Set(payments.map(p => p.studentId).filter(Boolean));
    return students.filter(s => ids.has(s.id));
  }, [payments, students]);

  const [showBalances, setShowBalances] = useState(false);

  // CSV Export
  const exportCsv = () => {
    const header = ['Student', 'Grade', 'Description', 'Amount', 'Discount', 'Net Amount', 'Date', 'Status', 'Period', 'Method', 'Reference', 'Notes'].join(',');
    const rows = filtered.map(p => {
      const s = p.studentId ? studentMap.get(p.studentId) : null;
      const esc = (v: string) => v.includes(',') || v.includes('"') ? `"${v.replace(/"/g, '""')}"` : v;
      const net = p.amount - (p.discount ?? 0);
      return [
        esc(p.studentName ?? 'Unassigned'),
        esc(s?.grade ?? ''),
        esc(p.description),
        p.amount,
        p.discount ?? 0,
        net,
        p.date,
        p.status,
        esc(periodLabel(p.billingPeriod)),
        esc(methodLabel(p.paymentMethod)),
        esc(p.referenceNumber ?? ''),
        esc(p.notes ?? ''),
      ].join(',');
    });
    const csv = '\uFEFF' + [header, ...rows].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `payments-export-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Print receipt for a payment
  const printReceipt = (p: Payment) => {
    const s = p.studentId ? studentMap.get(p.studentId) : null;
    const net = p.amount - (p.discount ?? 0);
    const w = window.open('', '_blank', 'width=400,height=600');
    if (!w) return;
    w.document.write(`<!DOCTYPE html><html><head><title>Receipt</title>
      <style>body{font-family:'Segoe UI',sans-serif;padding:32px;max-width:380px;margin:0 auto}
      h1{font-size:18px;text-align:center;margin-bottom:4px} .school{text-align:center;color:#666;font-size:12px;margin-bottom:24px}
      .hr{border-top:1px dashed #ccc;margin:16px 0} .row{display:flex;justify-content:space-between;font-size:13px;margin:6px 0}
      .row .label{color:#666} .total{font-size:16px;font-weight:700} .footer{text-align:center;margin-top:24px;font-size:11px;color:#999}
      .badge{display:inline-block;padding:2px 10px;border-radius:12px;font-size:11px;font-weight:600}
      .paid{background:#d1fae5;color:#065f46} .pending{background:#fef3c7;color:#92400e} .overdue{background:#fee2e2;color:#991b1b}
      @media print{body{padding:16px}}</style></head><body>
      <h1>Payment Receipt</h1>
      <p class="school">${school?.name ?? 'School'}</p>
      <div class="hr"></div>
      <div class="row"><span class="label">Student</span><span>${p.studentName ?? 'N/A'}</span></div>
      ${s?.grade ? `<div class="row"><span class="label">Grade</span><span>${s.grade}</span></div>` : ''}
      <div class="row"><span class="label">Description</span><span>${p.description}</span></div>
      <div class="row"><span class="label">Date</span><span>${new Date(p.date).toLocaleDateString('en-ZA')}</span></div>
      ${p.billingPeriod ? `<div class="row"><span class="label">Period</span><span>${periodLabel(p.billingPeriod)}</span></div>` : ''}
      <div class="row"><span class="label">Method</span><span>${methodLabel(p.paymentMethod)}</span></div>
      ${p.referenceNumber ? `<div class="row"><span class="label">Reference</span><span>${p.referenceNumber}</span></div>` : ''}
      <div class="hr"></div>
      <div class="row"><span class="label">Amount</span><span>R ${p.amount.toLocaleString('en-ZA')}</span></div>
      ${(p.discount ?? 0) > 0 ? `<div class="row"><span class="label">Discount</span><span style="color:#059669">- R ${(p.discount ?? 0).toLocaleString('en-ZA')}</span></div>` : ''}
      <div class="row total"><span>Total Due</span><span>R ${net.toLocaleString('en-ZA')}</span></div>
      <div class="hr"></div>
      <div class="row"><span class="label">Status</span><span class="badge ${p.status}">${p.status.toUpperCase()}</span></div>
      ${p.notes ? `<div class="hr"></div><div class="row"><span class="label">Notes</span><span>${p.notes}</span></div>` : ''}
      <p class="footer">Generated ${new Date().toLocaleString('en-ZA')}<br/>Thank you for your payment</p>
      </body></html>`);
    w.document.close();
    setTimeout(() => w.print(), 300);
  };

  // Send payment reminder email
  const sendReminder = async (p: Payment) => {
    const s = p.studentId ? studentMap.get(p.studentId) : null;
    const parentEmail = s?.parentEmail;
    if (!parentEmail) return;
    setSendingReminder(p.id);
    try {
      const net = p.amount - (p.discount ?? 0);
      await sendEmail({
        to: [parentEmail],
        subject: `Payment Reminder: ${p.description}`,
        html: `<div style="font-family:'Segoe UI',sans-serif;max-width:500px;margin:0 auto;padding:24px">
          <h2 style="color:#7c3aed;margin-bottom:4px">Payment Reminder</h2>
          <p style="color:#666;font-size:14px">${school?.name ?? 'School'}</p>
          <hr style="border:none;border-top:1px solid #e5e7eb;margin:16px 0"/>
          <p style="font-size:14px">Dear Parent/Guardian of <strong>${s?.name ?? 'Student'}</strong>,</p>
          <p style="font-size:14px">This is a reminder that the following payment is <strong style="color:#dc2626">${p.status}</strong>:</p>
          <table style="width:100%;font-size:13px;border-collapse:collapse;margin:12px 0">
            <tr><td style="padding:8px 0;color:#666">Description</td><td style="padding:8px 0;text-align:right;font-weight:600">${p.description}</td></tr>
            <tr><td style="padding:8px 0;color:#666">Amount Due</td><td style="padding:8px 0;text-align:right;font-weight:700;font-size:16px;color:#dc2626">R ${net.toLocaleString('en-ZA')}</td></tr>
            <tr><td style="padding:8px 0;color:#666">Due Date</td><td style="padding:8px 0;text-align:right">${new Date(p.date).toLocaleDateString('en-ZA')}</td></tr>
            ${p.billingPeriod ? `<tr><td style="padding:8px 0;color:#666">Period</td><td style="padding:8px 0;text-align:right">${periodLabel(p.billingPeriod)}</td></tr>` : ''}
          </table>
          <p style="font-size:14px">Please arrange payment at your earliest convenience. Contact the school office if you have any questions.</p>
          <p style="font-size:13px;color:#999;margin-top:24px">This is an automated reminder from ${school?.name ?? 'School'}.</p>
        </div>`,
        schoolId: school?.id,
        type: 'payment_reminder',
      });
    } catch {
      // silent fail — toast would be better
    } finally {
      setSendingReminder(null);
    }
  };

  // Total discounts given
  const totalDiscounts = payments.reduce((s, p) => s + (p.discount ?? 0), 0);

  // Active filter count
  const activeFilterCount = [statusFilter, studentFilter, periodFilter, methodFilter, dateFrom, dateTo].filter(Boolean).length;

  // Student balance tracking: total billed vs paid per period
  const studentBalances = useMemo(() => {
    const map = new Map<string, { name: string; grade: string; periods: Record<string, { billed: number; paid: number }> }>();
    enrichedPayments.forEach(p => {
      if (!p.studentId) return;
      const period = p.billingPeriod || '_none';
      if (!map.has(p.studentId)) {
        const s = studentMap.get(p.studentId);
        map.set(p.studentId, { name: s?.name ?? p.studentName ?? 'Unknown', grade: s?.grade ?? '', periods: {} });
      }
      const entry = map.get(p.studentId)!;
      if (!entry.periods[period]) entry.periods[period] = { billed: 0, paid: 0 };
      entry.periods[period].billed += p.amount;
      if (p.status === 'paid') entry.periods[period].paid += p.amount;
    });
    return Array.from(map.entries()).map(([id, d]) => {
      const totalBilled = Object.values(d.periods).reduce((s, p) => s + p.billed, 0);
      const totalPaid = Object.values(d.periods).reduce((s, p) => s + p.paid, 0);
      return { id, ...d, totalBilled, totalPaid, balance: totalBilled - totalPaid };
    }).sort((a, b) => b.balance - a.balance);
  }, [enrichedPayments, studentMap]);

  // Active billing periods in the data
  const activePeriods = useMemo(() => {
    const set = new Set<string>();
    payments.forEach(p => { if (p.billingPeriod) set.add(p.billingPeriod); });
    return Array.from(set).sort();
  }, [payments]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="animate-spin text-primary" size={32} />
      </div>
    );
  }

  return (
    <>
      <div className="space-y-6">
        {/* Header with actions */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-foreground">{t('payments.title', 'Payment Management')}</h1>
            <p className="text-[13px] text-muted-foreground mt-0.5">{t('payments.subtitle', 'Manage fees, invoices and collections')}</p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button onClick={exportCsv} className="lumina-btn-ghost text-sm" title="Export CSV">
              <Download size={14} /> Export
            </button>
            <button onClick={() => { setEditingFee(null); setFeeSetupOpen(true); }} className="lumina-btn-ghost text-sm" title="Set student fee total">
              <Target size={14} /> Set Fee
            </button>
            <button onClick={() => setBulkOpen(true)} className="lumina-btn-secondary text-sm">
              <Send size={14} /> Bulk Fees
            </button>
            <button onClick={openAdd} className="lumina-btn-primary">
              <Plus size={16} /> Add Payment
            </button>
          </div>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          <StatCard title={t('payments.totalCollected', 'Total Collected')} value={formatRand(totalCollected)} icon={CreditCard} changeType="positive" />
          <StatCard title={t('payments.outstanding', 'Outstanding')} value={formatRand(totalOutstanding)} icon={Clock} changeType="negative" />
          <StatCard title={t('payments.paid', 'Paid')} value={paid.length} icon={CheckCircle} changeType="positive" />
          <StatCard title={t('payments.overdue', 'Overdue')} value={overdue.length} icon={AlertTriangle} changeType="negative" />
          <StatCard title={t('payments.collectionRate', 'Collection Rate')} value={`${collectionRate}%`} icon={TrendingUp} changeType={collectionRate >= 70 ? 'positive' : 'negative'} />
          <StatCard title={t('payments.totalBilled', 'Total Billed')} value={formatRand(totalBilled)} icon={Receipt} changeType="neutral" />
          <StatCard title="Discounts Given" value={formatRand(totalDiscounts)} icon={Percent} changeType="neutral" />
          <StatCard title="Net Revenue" value={formatRand(totalCollected - totalDiscounts)} icon={Wallet} changeType="positive" />
        </div>

        {/* Revenue Chart + Overdue Alerts Row */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Monthly Revenue Chart */}
          <div className="lg:col-span-2 lumina-card p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <BarChart3 size={16} className="text-primary" /> Monthly Revenue
              </h2>
              <span className="text-xs text-muted-foreground">Last {monthlyData.length} months</span>
            </div>
            {monthlyData.length > 0 ? (
              <div className="space-y-3">
                {monthlyData.map(([month, data]) => {
                  const total = data.collected + data.outstanding;
                  const pctCollected = total > 0 ? (data.collected / total) * 100 : 0;
                  const label = new Date(month + '-01').toLocaleDateString('en-ZA', { month: 'short', year: 'numeric' });
                  return (
                    <div key={month} className="group">
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-medium text-foreground">{label}</span>
                        <div className="flex items-center gap-3">
                          <span className="text-emerald-600">R{data.collected.toLocaleString('en-ZA')}</span>
                          {data.outstanding > 0 && <span className="text-amber-600">R{data.outstanding.toLocaleString('en-ZA')} due</span>}
                        </div>
                      </div>
                      <div className="h-3 rounded-full bg-muted/50 overflow-hidden">
                        <div className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-emerald-400 transition-all duration-500" style={{ width: `${pctCollected}%` }} />
                      </div>
                      <div className="flex justify-between text-[10px] text-muted-foreground mt-0.5">
                        <span>{data.count} transactions</span>
                        <span>{Math.round(pctCollected)}% collected</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-8">No payment data yet</p>
            )}
          </div>

          {/* Overdue Alerts Panel */}
          <div className="lumina-card p-5">
            <h2 className="text-sm font-semibold text-foreground flex items-center gap-2 mb-3">
              <AlertTriangle size={16} className="text-destructive" /> Overdue Alerts
            </h2>
            {overdueStudents.length > 0 ? (
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {overdueStudents.map(s => (
                  <div key={s.id} className="p-2.5 rounded-lg border border-destructive/20 bg-destructive/[0.03]">
                    <div className="flex items-start justify-between">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">{s.name}</p>
                        <p className="text-xs text-muted-foreground">{s.count} overdue payment{s.count > 1 ? 's' : ''}</p>
                      </div>
                      <span className="text-sm font-bold text-destructive shrink-0">R{s.total.toLocaleString('en-ZA')}</span>
                    </div>
                    <div className="flex items-center gap-1.5 mt-1.5">
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${s.daysOverdue > 60 ? 'bg-red-100 text-red-700' : s.daysOverdue > 30 ? 'bg-amber-100 text-amber-700' : 'bg-orange-100 text-orange-700'}`}>
                        {s.daysOverdue} day{s.daysOverdue !== 1 ? 's' : ''} overdue
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8">
                <CheckCircle size={24} className="mx-auto text-emerald-500/50 mb-2" />
                <p className="text-sm text-muted-foreground">No overdue payments</p>
              </div>
            )}
          </div>
        </div>

        {/* Grade Breakdown (collapsible) */}
        <div className="lumina-card overflow-hidden">
          <button
            onClick={() => setShowGradeBreakdown(!showGradeBreakdown)}
            className="w-full flex items-center justify-between p-4 hover:bg-muted/30 transition-colors"
          >
            <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Users size={16} className="text-primary" /> Payment Summary by Grade
            </h2>
            {showGradeBreakdown ? <ChevronUp size={16} className="text-muted-foreground" /> : <ChevronDown size={16} className="text-muted-foreground" />}
          </button>
          {showGradeBreakdown && (
            <div className="px-4 pb-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                {gradeBreakdown.map(([grade, data]) => {
                  const total = data.paid + data.outstanding;
                  const pct = total > 0 ? Math.round((data.paid / total) * 100) : 0;
                  return (
                    <div key={grade} className="p-3 rounded-lg border border-border/50 bg-card/30">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-semibold text-foreground">Grade {grade}</span>
                        <span className="text-[10px] text-muted-foreground">{data.students} student{data.students !== 1 ? 's' : ''}</span>
                      </div>
                      <div className="space-y-1.5">
                        <div className="flex justify-between text-xs">
                          <span className="text-emerald-600">Paid: R{data.paid.toLocaleString('en-ZA')}</span>
                          <span className="text-amber-600">Due: R{data.outstanding.toLocaleString('en-ZA')}</span>
                        </div>
                        <div className="h-2 rounded-full bg-muted/50 overflow-hidden">
                          <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${pct}%` }} />
                        </div>
                        <p className="text-[10px] text-muted-foreground text-right">{pct}% collected</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* ─── Student Account Statements (Fee Total - Payments = Balance) ─── */}
        {accountStatements.length > 0 && (
          <div className="lumina-card overflow-hidden">
            <button
              onClick={() => setShowAccountStatements(!showAccountStatements)}
              className="w-full flex items-center justify-between p-4 hover:bg-muted/30 transition-colors"
            >
              <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <DollarSign size={16} className="text-primary" /> Student Account Statements
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-primary/10 text-primary">{accountStatements.length}</span>
              </h2>
              {showAccountStatements ? <ChevronUp size={16} className="text-muted-foreground" /> : <ChevronDown size={16} className="text-muted-foreground" />}
            </button>
            {showAccountStatements && (
              <div className="px-4 pb-4 space-y-3">
                <p className="text-xs text-muted-foreground">Admin sets the total fee → as payments come in, the balance decreases automatically.</p>
                {accountStatements.map(({ fee, student, totalPaid, balance, paidPercent, isOverpaid, overpaidAmount, payments: paidPayments }) => (
                  <div key={fee.id} className="p-4 rounded-lg border border-border/50 bg-card/30">
                    {/* Student Header */}
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                          <span className="text-sm font-bold text-primary">{(fee.studentName ?? '?').charAt(0)}</span>
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-foreground truncate">{fee.studentName ?? 'Unknown'}</p>
                          <p className="text-xs text-muted-foreground">
                            {student?.grade ? `Grade ${student.grade} · ` : ''}{fee.description}
                            {fee.billingPeriod && <span className="ml-1 text-primary">({periodLabel(fee.billingPeriod)})</span>}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => generateFeeStatementPdf(fee, student, totalPaid, balance, paidPercent, paidPayments, school?.name)}
                          className="p-1.5 rounded-md hover:bg-primary/10 text-muted-foreground hover:text-primary transition-colors"
                          title="Download Fee Statement PDF"
                        >
                          <FileText size={13} />
                        </button>
                        <button
                          onClick={() => { setEditingFee(fee); setFeeSetupOpen(true); }}
                          className="p-1.5 rounded-md hover:bg-muted/50 text-muted-foreground hover:text-foreground transition-colors"
                          title="Edit Fee"
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          onClick={() => { setDeletingFeeId(fee.id); setFeeDeleteOpen(true); }}
                          className="p-1.5 rounded-md hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                          title="Delete Fee"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>

                    {/* Amount Breakdown */}
                    <div className="grid grid-cols-3 gap-3 mb-3">
                      <div className="text-center p-2 rounded-lg bg-muted/30">
                        <p className="text-[10px] text-muted-foreground uppercase">Total Fee</p>
                        <p className="text-sm font-bold text-foreground tabular-nums">R {fee.totalAmount.toLocaleString('en-ZA')}</p>
                      </div>
                      <div className="text-center p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/20">
                        <p className="text-[10px] text-emerald-600 uppercase">Paid</p>
                        <p className="text-sm font-bold text-emerald-600 tabular-nums">R {totalPaid.toLocaleString('en-ZA')}</p>
                      </div>
                      <div className={`text-center p-2 rounded-lg ${balance > 0 ? 'bg-amber-50 dark:bg-amber-950/20' : 'bg-emerald-50 dark:bg-emerald-950/20'}`}>
                        <p className={`text-[10px] uppercase ${balance > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
                          {isOverpaid ? 'Overpaid' : 'Balance'}
                        </p>
                        <p className={`text-sm font-bold tabular-nums ${balance > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
                          {isOverpaid ? `+R ${overpaidAmount.toLocaleString('en-ZA')}` : balance === 0 ? 'Settled' : `R ${balance.toLocaleString('en-ZA')}`}
                        </p>
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div className="mb-2">
                      <div className="h-3 rounded-full bg-muted/50 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-700 ${paidPercent >= 100 ? 'bg-emerald-500' : paidPercent >= 50 ? 'bg-gradient-to-r from-emerald-500 to-emerald-400' : 'bg-gradient-to-r from-amber-500 to-amber-400'}`}
                          style={{ width: `${Math.min(100, paidPercent)}%` }}
                        />
                      </div>
                      <div className="flex justify-between mt-1 text-[10px] text-muted-foreground">
                        <span>{paidPercent}% paid</span>
                        {fee.dueDate && (
                          <span>Due: {new Date(fee.dueDate).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                        )}
                      </div>
                    </div>

                    {/* Payment History for this fee */}
                    {paidPayments.length > 0 && (
                      <div className="mt-3 pt-3 border-t border-border/30">
                        <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-2">Payments Received ({paidPayments.length})</p>
                        <div className="space-y-1">
                          {paidPayments.slice(0, 5).map(p => (
                            <div key={p.id} className="flex items-center justify-between text-xs px-2 py-1.5 rounded bg-muted/20">
                              <div className="flex items-center gap-2">
                                <span className="text-foreground font-medium">{new Date(p.date).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short' })}</span>
                                <span className="text-muted-foreground truncate max-w-[150px]">{p.description}</span>
                              </div>
                              <span className="text-emerald-600 font-semibold tabular-nums">
                                -R {(p.amount - (p.discount ?? 0)).toLocaleString('en-ZA')}
                              </span>
                            </div>
                          ))}
                          {paidPayments.length > 5 && (
                            <p className="text-[10px] text-muted-foreground text-center pt-1">+{paidPayments.length - 5} more payments</p>
                          )}
                        </div>
                      </div>
                    )}
                    {paidPayments.length === 0 && (
                      <p className="text-xs text-muted-foreground mt-2 text-center">No payments received yet</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Student Balance Tracker (collapsible) */}
        <div className="lumina-card overflow-hidden">
          <button
            onClick={() => setShowBalances(!showBalances)}
            className="w-full flex items-center justify-between p-4 hover:bg-muted/30 transition-colors"
          >
            <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Wallet size={16} className="text-primary" /> Student Balances (Payment Records)
            </h2>
            {showBalances ? <ChevronUp size={16} className="text-muted-foreground" /> : <ChevronDown size={16} className="text-muted-foreground" />}
          </button>
          {showBalances && (
            <div className="px-4 pb-4">
              {studentBalances.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border/50">
                        <th className="text-left py-2 px-2 text-xs font-medium text-muted-foreground uppercase">Student</th>
                        <th className="text-left py-2 px-2 text-xs font-medium text-muted-foreground uppercase">Grade</th>
                        {activePeriods.map(p => (
                          <th key={p} className="text-center py-2 px-2 text-xs font-medium text-muted-foreground uppercase">{periodLabel(p)}</th>
                        ))}
                        <th className="text-right py-2 px-2 text-xs font-medium text-muted-foreground uppercase">Total Billed</th>
                        <th className="text-right py-2 px-2 text-xs font-medium text-muted-foreground uppercase">Total Paid</th>
                        <th className="text-right py-2 px-2 text-xs font-medium text-muted-foreground uppercase">Balance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/30">
                      {studentBalances.map(sb => (
                        <tr key={sb.id} className="hover:bg-muted/20">
                          <td className="py-2 px-2 font-medium text-foreground">{sb.name}</td>
                          <td className="py-2 px-2 text-muted-foreground">{sb.grade}</td>
                          {activePeriods.map(p => {
                            const pd = sb.periods[p];
                            if (!pd) return <td key={p} className="py-2 px-2 text-center text-muted-foreground/50">—</td>;
                            const remaining = pd.billed - pd.paid;
                            const pct = pd.billed > 0 ? Math.round((pd.paid / pd.billed) * 100) : 0;
                            return (
                              <td key={p} className="py-2 px-2">
                                <div className="text-center">
                                  <div className="text-xs text-foreground font-medium">R{pd.paid.toLocaleString('en-ZA')} / R{pd.billed.toLocaleString('en-ZA')}</div>
                                  <div className="h-1.5 rounded-full bg-muted/50 overflow-hidden mt-1 mx-auto max-w-[80px]">
                                    <div className={`h-full rounded-full ${pct === 100 ? 'bg-emerald-500' : pct >= 50 ? 'bg-amber-500' : 'bg-red-400'}`} style={{ width: `${pct}%` }} />
                                  </div>
                                  {remaining > 0 && <span className="text-[10px] text-amber-600">R{remaining.toLocaleString('en-ZA')} left</span>}
                                  {remaining <= 0 && pd.billed > 0 && <span className="text-[10px] text-emerald-600">Paid ✓</span>}
                                </div>
                              </td>
                            );
                          })}
                          <td className="py-2 px-2 text-right tabular-nums font-medium">{formatRand(sb.totalBilled)}</td>
                          <td className="py-2 px-2 text-right tabular-nums text-emerald-600 font-medium">{formatRand(sb.totalPaid)}</td>
                          <td className={`py-2 px-2 text-right tabular-nums font-bold ${sb.balance > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
                            {sb.balance > 0 ? formatRand(sb.balance) : 'Settled'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground text-center py-6">No payment data to show balances</p>
              )}
            </div>
          )}
        </div>

        {/* Filters */}
        <div className="lumina-card p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Search size={14} className="text-primary" /> Filters
              {activeFilterCount > 0 && (
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-primary/10 text-primary">{activeFilterCount} active</span>
              )}
            </h2>
            {activeFilterCount > 0 && (
              <button onClick={() => { setStatusFilter(''); setStudentFilter(''); setPeriodFilter(''); setMethodFilter(''); setDateFrom(''); setDateTo(''); }} className="text-xs text-primary hover:underline">
                Clear all
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-3">
            <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="lumina-input max-w-[140px] text-sm py-1.5">
              <option value="">All Statuses</option>
              <option value="paid">Paid</option>
              <option value="pending">Pending</option>
              <option value="overdue">Overdue</option>
            </select>
            <select value={studentFilter} onChange={e => setStudentFilter(e.target.value)} className="lumina-input max-w-[200px] text-sm py-1.5">
              <option value="">All Students</option>
              {studentsWithPayments.map(s => (
                <option key={s.id} value={s.id}>{s.name} (Gr {s.grade})</option>
              ))}
            </select>
            <select value={periodFilter} onChange={e => setPeriodFilter(e.target.value)} className="lumina-input max-w-[160px] text-sm py-1.5">
              <option value="">All Periods</option>
              {activePeriods.map(p => (
                <option key={p} value={p}>{periodLabel(p)}</option>
              ))}
            </select>
            <select value={methodFilter} onChange={e => setMethodFilter(e.target.value)} className="lumina-input max-w-[160px] text-sm py-1.5">
              <option value="">All Methods</option>
              {PAYMENT_METHODS.map(m => (
                <option key={m.value} value={m.value}>{m.label}</option>
              ))}
            </select>
            <div className="flex items-center gap-1.5">
              <CalendarRange size={14} className="text-muted-foreground shrink-0" />
              <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} className="lumina-input text-sm py-1.5 max-w-[140px]" title="From date" />
              <span className="text-xs text-muted-foreground">to</span>
              <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} className="lumina-input text-sm py-1.5 max-w-[140px]" title="To date" />
            </div>
          </div>
        </div>

        {/* Payments Table with Quick Status Toggle */}
        <DataTable
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search by student, description or reference..."
          columns={[
            { key: 'studentName', header: 'Student', render: (p) => (
              <div>
                <span className="font-medium text-foreground">{p.studentName ?? 'Unassigned'}</span>
                {p.studentId && studentMap.get(p.studentId) && (
                  <span className="block text-xs text-muted-foreground">Grade {studentMap.get(p.studentId)!.grade}</span>
                )}
              </div>
            )},
            { key: 'description', header: 'Description', render: (p) => (
              <div>
                <span className="text-foreground">{p.description}</span>
                {p.referenceNumber && (
                  <span className="block text-[10px] text-muted-foreground flex items-center gap-0.5"><Hash size={9} />{p.referenceNumber}</span>
                )}
              </div>
            )},
            { key: 'amount', header: 'Amount', render: (p) => (
              <div>
                <span className="font-semibold tabular-nums">{formatRand(p.amount)}</span>
                {(p.discount ?? 0) > 0 && (
                  <span className="block text-[10px] text-emerald-600">-R{(p.discount ?? 0).toLocaleString('en-ZA')} disc.</span>
                )}
              </div>
            )},
            { key: 'date', header: 'Date', render: (p) => (
              <div>
                <span className="text-sm">{new Date(p.date).toLocaleDateString('en-ZA')}</span>
                {p.status === 'overdue' && (
                  <span className="block text-[10px] text-destructive font-medium">{getDaysOverdue(p.date)} days overdue</span>
                )}
              </div>
            )},
            { key: 'billingPeriod', header: 'Period', render: (p) => (
              p.billingPeriod ? (
                <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-primary/10 text-primary">{periodLabel(p.billingPeriod)}</span>
              ) : <span className="text-xs text-muted-foreground">—</span>
            )},
            { key: 'paymentMethod', header: 'Method', render: (p) => (
              <span className="text-xs text-muted-foreground">{methodLabel(p.paymentMethod)}</span>
            )},
            { key: 'status', header: 'Status', render: (p) => (
              <select
                value={p.status}
                onChange={e => handleQuickStatus(p.id, e.target.value)}
                className={`text-xs font-medium rounded-full px-2.5 py-1 border-0 cursor-pointer appearance-none text-center ${
                  p.status === 'paid' ? 'bg-emerald-100 text-emerald-800' : p.status === 'pending' ? 'bg-amber-100 text-amber-800' : 'bg-red-100 text-red-800'
                }`}
              >
                <option value="pending">Pending</option>
                <option value="paid">Paid</option>
                <option value="overdue">Overdue</option>
              </select>
            )},
            { key: 'actions', header: '', render: (p) => (
              <div className="flex items-center gap-0.5">
                <button onClick={() => setViewPayment(p)} className="p-1.5 rounded-md hover:bg-muted/50 text-muted-foreground hover:text-foreground transition-colors" title="View Details">
                  <Eye size={14} />
                </button>
                <button onClick={() => printReceipt(p)} className="p-1.5 rounded-md hover:bg-muted/50 text-muted-foreground hover:text-foreground transition-colors" title="Print Receipt">
                  <Printer size={14} />
                </button>
                {p.status !== 'paid' && p.studentId && studentMap.get(p.studentId)?.parentEmail && (
                  <button
                    onClick={() => sendReminder(p)}
                    disabled={sendingReminder === p.id}
                    className="p-1.5 rounded-md hover:bg-blue-50 text-muted-foreground hover:text-blue-600 transition-colors"
                    title="Send Reminder"
                  >
                    {sendingReminder === p.id ? <Loader2 size={14} className="animate-spin" /> : <Mail size={14} />}
                  </button>
                )}
                <button onClick={() => openEdit(p)} className="p-1.5 rounded-md hover:bg-muted/50 text-muted-foreground hover:text-foreground transition-colors" title="Edit">
                  <Pencil size={14} />
                </button>
                <button onClick={() => openDelete(p.id)} className="p-1.5 rounded-md hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors" title="Delete">
                  <Trash2 size={14} />
                </button>
              </div>
            )},
          ]}
          data={filtered}
        />
      </div>

      <PaymentFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        editingId={editingId}
        initial={formInit}
        students={students}
        onSubmit={handleSubmit}
      />
      <BulkFeeModal
        open={bulkOpen}
        onClose={() => setBulkOpen(false)}
        students={students}
        onGenerate={handleBulkGenerate}
      />
      <FeeSetupModal
        open={feeSetupOpen}
        onClose={() => { setFeeSetupOpen(false); setEditingFee(null); }}
        editingFee={editingFee}
        students={students}
        onSubmit={handleFeeSubmit}
      />
      <DeleteDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        title="Delete payment?"
        description="This payment record will be permanently removed."
      />
      <DeleteDialog
        open={feeDeleteOpen}
        onClose={() => setFeeDeleteOpen(false)}
        onConfirm={handleFeeDelete}
        title="Delete student fee?"
        description="This fee record will be removed. Existing payment records will not be affected."
      />

      {/* Payment Detail View */}
      <Dialog open={!!viewPayment} onOpenChange={() => setViewPayment(null)}>
        <DialogContent className="max-w-4xl w-[95vw]">
          {viewPayment && (() => {
            const p = viewPayment;
            const s = p.studentId ? studentMap.get(p.studentId) : null;
            const net = p.amount - (p.discount ?? 0);
            return (
              <>
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2">
                    <FileText size={18} className="text-primary" />
                    Payment Details
                  </DialogTitle>
                  <DialogDescription>Full details for this payment record</DialogDescription>
                </DialogHeader>
                <div ref={receiptRef} className="space-y-4 py-2">
                  {/* Status Badge */}
                  <div className="flex items-center justify-between">
                    <span className={`text-xs font-bold px-3 py-1 rounded-full ${
                      p.status === 'paid' ? 'bg-emerald-100 text-emerald-700' : p.status === 'pending' ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700'
                    }`}>{p.status.toUpperCase()}</span>
                    <span className="text-lg font-bold text-foreground tabular-nums">R {net.toLocaleString('en-ZA')}</span>
                  </div>

                  {/* Info Grid */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3 rounded-lg bg-muted/30">
                      <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Student</p>
                      <p className="text-sm font-medium text-foreground mt-0.5">{p.studentName ?? 'Unassigned'}</p>
                      {s?.grade && <p className="text-xs text-muted-foreground">Grade {s.grade}</p>}
                    </div>
                    <div className="p-3 rounded-lg bg-muted/30">
                      <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Description</p>
                      <p className="text-sm font-medium text-foreground mt-0.5">{p.description}</p>
                    </div>
                    <div className="p-3 rounded-lg bg-muted/30">
                      <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Date</p>
                      <p className="text-sm font-medium text-foreground mt-0.5">{new Date(p.date).toLocaleDateString('en-ZA', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
                    </div>
                    <div className="p-3 rounded-lg bg-muted/30">
                      <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Payment Method</p>
                      <p className="text-sm font-medium text-foreground mt-0.5">{methodLabel(p.paymentMethod)}</p>
                    </div>
                    {p.billingPeriod && (
                      <div className="p-3 rounded-lg bg-muted/30">
                        <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Billing Period</p>
                        <p className="text-sm font-medium text-foreground mt-0.5">{periodLabel(p.billingPeriod)}</p>
                      </div>
                    )}
                    {p.referenceNumber && (
                      <div className="p-3 rounded-lg bg-muted/30">
                        <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Reference</p>
                        <p className="text-sm font-medium text-foreground mt-0.5 font-mono">{p.referenceNumber}</p>
                      </div>
                    )}
                  </div>

                  {/* Amount Breakdown */}
                  <div className="p-4 rounded-lg border border-border/50 space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Amount</span>
                      <span className="font-medium tabular-nums">R {p.amount.toLocaleString('en-ZA')}</span>
                    </div>
                    {(p.discount ?? 0) > 0 && (
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Discount</span>
                        <span className="font-medium text-emerald-600 tabular-nums">- R {(p.discount ?? 0).toLocaleString('en-ZA')}</span>
                      </div>
                    )}
                    <div className="border-t border-border/50 pt-2 flex justify-between text-sm font-bold">
                      <span>Net Amount</span>
                      <span className="tabular-nums">R {net.toLocaleString('en-ZA')}</span>
                    </div>
                  </div>

                  {/* Notes */}
                  {p.notes && (
                    <div className="p-3 rounded-lg bg-muted/30">
                      <p className="text-[10px] text-muted-foreground uppercase tracking-wider flex items-center gap-1"><StickyNote size={10} /> Notes</p>
                      <p className="text-sm text-foreground mt-1">{p.notes}</p>
                    </div>
                  )}

                  {/* Parent Info */}
                  {s?.parentEmail && (
                    <div className="p-3 rounded-lg bg-blue-50/50 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-900/30">
                      <p className="text-[10px] text-blue-600 uppercase tracking-wider">Parent Contact</p>
                      <p className="text-sm text-foreground mt-0.5">{s.parentName || 'Parent'} — {s.parentEmail}</p>
                      {s.parentPhone && <p className="text-xs text-muted-foreground">{s.parentPhone}</p>}
                    </div>
                  )}
                </div>

                <DialogFooter>
                  <button onClick={() => printReceipt(p)} className="lumina-btn-ghost text-sm">
                    <Printer size={14} /> Print Receipt
                  </button>
                  {p.status !== 'paid' && s?.parentEmail && (
                    <button onClick={() => { sendReminder(p); setViewPayment(null); }} className="lumina-btn-secondary text-sm">
                      <Mail size={14} /> Send Reminder
                    </button>
                  )}
                  <button onClick={() => { setViewPayment(null); openEdit(p); }} className="lumina-btn-primary text-sm">
                    <Pencil size={14} /> Edit
                  </button>
                </DialogFooter>
              </>
            );
          })()}
        </DialogContent>
      </Dialog>
    </>
  );
};

const AdminPayments = () => (
  <DashboardLayout>
    <PaymentsPanel />
  </DashboardLayout>
);

export default AdminPayments;
