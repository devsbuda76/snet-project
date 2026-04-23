import { useState, useEffect, useCallback, useMemo } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import { insertRow } from '@/lib/crud';
import {
  CalendarOff, Plus, Clock, CheckCircle2, XCircle, Loader2, Send, AlertCircle, FileText, Pencil, Trash2,
} from 'lucide-react';
import type { Student, AbsenceRequest } from '@/types';

function mapStudent(r: Record<string, unknown>): Student {
  return {
    id: String(r.id), name: String(r.name), email: String(r.email),
    grade: String(r.grade ?? ''), status: r.status as Student['status'],
    attendance: Number(r.attendance ?? 0), averageGrade: Number(r.average_grade ?? 0),
    lastLogin: String(r.last_login ?? 'Never'), dateOfBirth: '', gender: '', idNumber: '',
    phone: '', subjects: [], homeLanguage: '', parentName: '', parentEmail: '',
    parentPhone: '', parentRelationship: '', address: '', city: '', province: '',
    postalCode: '', medicalAid: '', allergies: '',
  };
}

const statusConfig = {
  pending: { icon: Clock, color: 'bg-amber-100 text-amber-700', label: 'Pending' },
  approved: { icon: CheckCircle2, color: 'bg-emerald-100 text-emerald-700', label: 'Approved' },
  rejected: { icon: XCircle, color: 'bg-red-100 text-red-700', label: 'Rejected' },
};

const ParentAbsenceRequests = () => {
  const { user, school } = useAuth();
  const [children, setChildren] = useState<Student[]>([]);
  const [requests, setRequests] = useState<AbsenceRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    studentId: '', startDate: '', endDate: '', reason: '', supportingDocs: '',
  });

  const fetchData = useCallback(async () => {
    if (!user?.id || !user?.email) return;
    setLoading(true);

    // Fetch children
    const { data: childrenData } = await supabase
      .from('students')
      .select('*')
      .or(`parent_id.eq.${user.id},parent_email.ilike.${user.email}`);
    const mapped = (childrenData ?? []).map(mapStudent);
    setChildren(mapped);

    // Fetch absence requests for this parent
    const { data: reqData } = await supabase
      .from('absence_requests')
      .select('*')
      .eq('parent_id', user.id)
      .order('created_at', { ascending: false });
    const reqs: AbsenceRequest[] = (reqData ?? []).map((r: Record<string, unknown>) => ({
      id: String(r.id),
      schoolId: r.school_id ? String(r.school_id) : undefined,
      studentId: String(r.student_id ?? ''),
      parentId: String(r.parent_id ?? ''),
      startDate: String(r.start_date ?? ''),
      endDate: String(r.end_date ?? ''),
      reason: String(r.reason ?? ''),
      supportingDocs: r.supporting_docs ? String(r.supporting_docs) : undefined,
      status: (r.status as AbsenceRequest['status']) ?? 'pending',
      reviewedBy: r.reviewed_by ? String(r.reviewed_by) : undefined,
      reviewNotes: r.review_notes ? String(r.review_notes) : undefined,
      reviewedAt: r.reviewed_at ? String(r.reviewed_at) : undefined,
      createdAt: String(r.created_at ?? ''),
    }));
    setRequests(reqs);
    setLoading(false);
  }, [user?.id, user?.email]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const childName = (studentId: string) => children.find(c => c.id === studentId)?.name ?? 'Unknown';

  const handleSubmit = async () => {
    setError(''); setSuccess('');
    if (!form.studentId || !form.startDate || !form.endDate || !form.reason.trim()) {
      setError('Please fill in all required fields.');
      return;
    }
    if (new Date(form.endDate) < new Date(form.startDate)) {
      setError('End date cannot be before start date.');
      return;
    }
    setSubmitting(true);
    const child = children.find(c => c.id === form.studentId);
    const row = {
      student_id: form.studentId,
      parent_id: user?.id,
      school_id: child?.schoolId || school?.id,
      start_date: form.startDate,
      end_date: form.endDate,
      reason: form.reason.trim(),
      supporting_docs: form.supportingDocs.trim(),
      status: 'pending',
    };
    try {
      if (editingId) {
        const { error: updateErr } = await supabase
          .from('absence_requests')
          .update({
            student_id: form.studentId,
            start_date: form.startDate,
            end_date: form.endDate,
            reason: form.reason.trim(),
            supporting_docs: form.supportingDocs.trim(),
          })
          .eq('id', editingId);
        if (updateErr) throw updateErr;
        setSuccess('Absence request updated successfully.');
      } else {
        await insertRow('absence_requests', row);
        setSuccess('Absence request submitted successfully.');
      }
      setForm({ studentId: '', startDate: '', endDate: '', reason: '', supportingDocs: '' });
      setShowForm(false);
      setEditingId(null);
      fetchData();
    } catch {
      setError(editingId ? 'Failed to update request.' : 'Failed to submit request. Please try again.');
    }
    setSubmitting(false);
  };

  const pendingCount = requests.filter(r => r.status === 'pending').length;
  const approvedCount = requests.filter(r => r.status === 'approved').length;

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center py-20">
          <Loader2 size={24} className="animate-spin text-primary" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-lg font-bold text-foreground flex items-center gap-2">
              <CalendarOff size={20} className="text-primary" /> Absence Requests
            </h1>
            <p className="text-[13px] text-muted-foreground mt-0.5">Request leave for your child</p>
          </div>
          <button
            onClick={() => { setShowForm(!showForm); setEditingId(null); setForm({ studentId: '', startDate: '', endDate: '', reason: '', supportingDocs: '' }); setError(''); setSuccess(''); }}
            className="lumina-btn-primary text-sm flex items-center gap-2"
          >
            <Plus size={14} /> New Request
          </button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-4">
          <div className="lumina-card p-4 text-center">
            <p className="text-2xl font-bold text-foreground">{requests.length}</p>
            <p className="text-xs text-muted-foreground">Total Requests</p>
          </div>
          <div className="lumina-card p-4 text-center">
            <p className="text-2xl font-bold text-amber-600">{pendingCount}</p>
            <p className="text-xs text-muted-foreground">Pending</p>
          </div>
          <div className="lumina-card p-4 text-center">
            <p className="text-2xl font-bold text-emerald-600">{approvedCount}</p>
            <p className="text-xs text-muted-foreground">Approved</p>
          </div>
        </div>

        {/* Form */}
        {showForm && (
          <div className="lumina-card p-6">
            <h2 className="text-lg font-bold text-foreground mb-4">{editingId ? 'Edit Absence Request' : 'Submit Absence Request'}</h2>

            {error && (
              <div className="mb-4 p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-sm text-destructive flex items-center gap-2">
                <AlertCircle size={14} />{error}
              </div>
            )}
            {success && (
              <div className="mb-4 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-sm text-emerald-600 flex items-center gap-2">
                <CheckCircle2 size={14} />{success}
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1.5 block">Child *</label>
                <select
                  value={form.studentId}
                  onChange={e => setForm(p => ({ ...p, studentId: e.target.value }))}
                  className="lumina-input text-sm w-full"
                >
                  <option value="">— Select Child —</option>
                  {children.map(c => (
                    <option key={c.id} value={c.id}>{c.name} — Grade {c.grade}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1.5 block">Start Date *</label>
                  <input
                    type="date"
                    value={form.startDate}
                    onChange={e => setForm(p => ({ ...p, startDate: e.target.value }))}
                    className="lumina-input text-sm w-full"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1.5 block">End Date *</label>
                  <input
                    type="date"
                    value={form.endDate}
                    onChange={e => setForm(p => ({ ...p, endDate: e.target.value }))}
                    className="lumina-input text-sm w-full"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1.5 block">Reason *</label>
                <textarea
                  value={form.reason}
                  onChange={e => setForm(p => ({ ...p, reason: e.target.value }))}
                  placeholder="e.g., Medical appointment, family emergency..."
                  rows={3}
                  className="lumina-input text-sm w-full resize-none"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1.5 block">Supporting Documents (optional)</label>
                <input
                  type="text"
                  value={form.supportingDocs}
                  onChange={e => setForm(p => ({ ...p, supportingDocs: e.target.value }))}
                  placeholder="Link to doctor's note or other documentation"
                  className="lumina-input text-sm w-full"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  onClick={handleSubmit}
                  disabled={submitting}
                  className="lumina-btn-primary text-sm flex items-center gap-2 disabled:opacity-50"
                >
                  {submitting ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                  {submitting ? (editingId ? 'Updating...' : 'Submitting...') : (editingId ? 'Update Request' : 'Submit Request')}
                </button>
                <button onClick={() => { setShowForm(false); setEditingId(null); }} className="lumina-btn-secondary text-sm">
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Request List */}
        {requests.length > 0 ? (
          <div className="space-y-3">
            {requests.map(req => {
              const cfg = statusConfig[req.status];
              const Icon = cfg.icon;
              return (
                <div key={req.id} className="lumina-card p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <p className="font-semibold text-sm text-foreground">{childName(req.studentId)}</p>
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${cfg.color}`}>
                          <Icon size={12} />{cfg.label}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {new Date(req.startDate).toLocaleDateString('en-ZA')} — {new Date(req.endDate).toLocaleDateString('en-ZA')}
                      </p>
                      <p className="text-sm text-foreground/80 mt-1">{req.reason}</p>
                      {req.reviewNotes && (
                        <div className="mt-2 p-2 bg-muted/30 rounded-lg">
                          <p className="text-xs text-muted-foreground font-medium">Admin Response:</p>
                          <p className="text-xs text-foreground/70">{req.reviewNotes}</p>
                        </div>
                      )}
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <p className="text-[10px] text-muted-foreground whitespace-nowrap">
                        {new Date(req.createdAt).toLocaleDateString('en-ZA')}
                      </p>
                      {req.status === 'pending' && (
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => {
                              setEditingId(req.id);
                              setForm({
                                studentId: req.studentId,
                                startDate: req.startDate,
                                endDate: req.endDate,
                                reason: req.reason,
                                supportingDocs: req.supportingDocs || '',
                              });
                              setShowForm(true);
                              setError('');
                              setSuccess('');
                            }}
                            className="p-1.5 rounded-md hover:bg-primary/10 text-muted-foreground hover:text-primary transition-colors"
                            title="Edit request"
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            onClick={async () => {
                              if (!confirm('Delete this absence request?')) return;
                              setDeletingId(req.id);
                              await supabase.from('absence_requests').delete().eq('id', req.id);
                              setDeletingId(null);
                              fetchData();
                            }}
                            disabled={deletingId === req.id}
                            className="p-1.5 rounded-md hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors disabled:opacity-50"
                            title="Delete request"
                          >
                            {deletingId === req.id ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="lumina-card p-12 text-center">
            <FileText size={40} className="mx-auto text-muted-foreground/40 mb-3" />
            <p className="text-sm text-muted-foreground">No absence requests yet.</p>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default ParentAbsenceRequests;
