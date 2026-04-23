import { useState, useMemo, useEffect, useCallback } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useAbsenceRequests, useStudents } from '@/hooks/useAdminData';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import {
  CalendarOff, Clock, CheckCircle2, XCircle, Search, Filter, Loader2, MessageSquare, Pencil, Trash2, X,
} from 'lucide-react';
import type { AbsenceRequest } from '@/types';

const statusConfig = {
  pending: { icon: Clock, color: 'bg-amber-100 text-amber-700 border-amber-200', label: 'Pending' },
  approved: { icon: CheckCircle2, color: 'bg-emerald-100 text-emerald-700 border-emerald-200', label: 'Approved' },
  rejected: { icon: XCircle, color: 'bg-red-100 text-red-700 border-red-200', label: 'Rejected' },
};

export const AbsenceRequestsPanel = () => {
  const { user } = useAuth();
  const { data: requests, loading } = useAbsenceRequests();
  const { data: students } = useStudents();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');
  const [processing, setProcessing] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ startDate: '', endDate: '', reason: '', status: '' as string });
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const studentName = (studentId: string) => students.find(s => s.id === studentId)?.name ?? 'Unknown';
  const studentGrade = (studentId: string) => students.find(s => s.id === studentId)?.grade ?? '—';

  const filtered = useMemo(() => {
    return requests.filter(r => {
      const matchStatus = statusFilter === 'all' || r.status === statusFilter;
      const matchSearch = !search ||
        studentName(r.studentId).toLowerCase().includes(search.toLowerCase()) ||
        r.reason.toLowerCase().includes(search.toLowerCase());
      return matchStatus && matchSearch;
    }).sort((a, b) => {
      // Pending first, then by date
      if (a.status === 'pending' && b.status !== 'pending') return -1;
      if (b.status === 'pending' && a.status !== 'pending') return 1;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [requests, search, statusFilter, students]);

  const pendingCount = requests.filter(r => r.status === 'pending').length;

  const handleReview = async (id: string, status: 'approved' | 'rejected') => {
    setProcessing(true);
    const { error } = await supabase
      .from('absence_requests')
      .update({
        status,
        reviewed_by: user?.id,
        review_notes: reviewNotes.trim() || null,
        reviewed_at: new Date().toISOString(),
      })
      .eq('id', id);
    if (!error) {
      setReviewingId(null);
      setReviewNotes('');
    }
    setProcessing(false);
  };

  const handleEditSave = async () => {
    if (!editingId) return;
    setProcessing(true);
    await supabase
      .from('absence_requests')
      .update({
        start_date: editForm.startDate,
        end_date: editForm.endDate,
        reason: editForm.reason.trim(),
        ...(editForm.status ? { status: editForm.status } : {}),
      })
      .eq('id', editingId);
    setEditingId(null);
    setProcessing(false);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this absence request?')) return;
    setDeletingId(id);
    await supabase.from('absence_requests').delete().eq('id', id);
    setDeletingId(null);
  };

  const daysBetween = (start: string, end: string) => {
    const d1 = new Date(start);
    const d2 = new Date(end);
    return Math.max(1, Math.ceil((d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24)) + 1);
  };

  return (
    <>
      <div className="space-y-6">
        <div>
          <h1 className="text-lg font-bold text-foreground flex items-center gap-2">
            <CalendarOff size={20} className="text-primary" /> Absence Requests
            {pendingCount > 0 && (
              <span className="text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full font-medium">
                {pendingCount} pending
              </span>
            )}
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">Review and manage learner absence requests</p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-4 gap-4">
          <div className="lumina-card p-4 text-center">
            <p className="text-2xl font-bold text-foreground">{requests.length}</p>
            <p className="text-xs text-muted-foreground">Total</p>
          </div>
          <div className="lumina-card p-4 text-center">
            <p className="text-2xl font-bold text-amber-600">{requests.filter(r => r.status === 'pending').length}</p>
            <p className="text-xs text-muted-foreground">Pending</p>
          </div>
          <div className="lumina-card p-4 text-center">
            <p className="text-2xl font-bold text-emerald-600">{requests.filter(r => r.status === 'approved').length}</p>
            <p className="text-xs text-muted-foreground">Approved</p>
          </div>
          <div className="lumina-card p-4 text-center">
            <p className="text-2xl font-bold text-red-600">{requests.filter(r => r.status === 'rejected').length}</p>
            <p className="text-xs text-muted-foreground">Rejected</p>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search by learner name or reason..."
              className="lumina-input text-sm w-full pl-9"
            />
          </div>
          <div className="flex items-center gap-2">
            <Filter size={14} className="text-muted-foreground" />
            {['all', 'pending', 'approved', 'rejected'].map(s => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  statusFilter === s ? 'bg-primary text-white' : 'bg-muted/50 text-muted-foreground hover:bg-muted'
                }`}
              >
                {s === 'all' ? 'All' : s.charAt(0).toUpperCase() + s.slice(1)}
              </button>
            ))}
          </div>
        </div>

        {/* Requests List */}
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 size={24} className="animate-spin text-primary" />
          </div>
        ) : filtered.length > 0 ? (
          <div className="space-y-3">
            {filtered.map(req => {
              const cfg = statusConfig[req.status];
              const Icon = cfg.icon;
              const isReviewing = reviewingId === req.id;

              return (
                <div key={req.id} className={`lumina-card p-4 ${req.status === 'pending' ? 'border-l-4 border-l-amber-400' : ''}`}>
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <p className="font-semibold text-sm text-foreground">{studentName(req.studentId)}</p>
                        <span className="text-xs text-muted-foreground">Grade {studentGrade(req.studentId)}</span>
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border ${cfg.color}`}>
                          <Icon size={12} />{cfg.label}
                        </span>
                      </div>

                      <div className="flex items-center gap-4 text-xs text-muted-foreground mb-2">
                        <span>
                          {new Date(req.startDate).toLocaleDateString('en-ZA')} — {new Date(req.endDate).toLocaleDateString('en-ZA')}
                        </span>
                        <span className="font-medium">{daysBetween(req.startDate, req.endDate)} day(s)</span>
                      </div>

                      <p className="text-sm text-foreground/80">{req.reason}</p>

                      {req.supportingDocs && (
                        <p className="text-xs text-primary mt-1 underline">{req.supportingDocs}</p>
                      )}

                      {req.reviewNotes && (
                        <div className="mt-2 p-2 bg-muted/30 rounded-lg">
                          <p className="text-xs text-muted-foreground font-medium">Review Note:</p>
                          <p className="text-xs text-foreground/70">{req.reviewNotes}</p>
                        </div>
                      )}

                      {/* Review actions */}
                      {req.status === 'pending' && (
                        <div className="mt-3">
                          {isReviewing ? (
                            <div className="space-y-2">
                              <textarea
                                value={reviewNotes}
                                onChange={e => setReviewNotes(e.target.value)}
                                placeholder="Optional note to parent..."
                                rows={2}
                                className="lumina-input text-sm w-full resize-none"
                              />
                              <div className="flex gap-2">
                                <button
                                  onClick={() => handleReview(req.id, 'approved')}
                                  disabled={processing}
                                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 transition-colors"
                                >
                                  {processing ? <Loader2 size={12} className="animate-spin" /> : <CheckCircle2 size={12} />}
                                  Approve
                                </button>
                                <button
                                  onClick={() => handleReview(req.id, 'rejected')}
                                  disabled={processing}
                                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-red-600 text-white hover:bg-red-700 disabled:opacity-50 transition-colors"
                                >
                                  {processing ? <Loader2 size={12} className="animate-spin" /> : <XCircle size={12} />}
                                  Reject
                                </button>
                                <button
                                  onClick={() => { setReviewingId(null); setReviewNotes(''); }}
                                  className="px-3 py-1.5 rounded-lg text-xs font-medium text-muted-foreground hover:bg-muted transition-colors"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : (
                            <button
                              onClick={() => setReviewingId(req.id)}
                              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-primary/10 text-primary hover:bg-primary/20 transition-colors"
                            >
                              <MessageSquare size={12} /> Review
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    <p className="text-[10px] text-muted-foreground whitespace-nowrap">
                      {new Date(req.createdAt).toLocaleDateString('en-ZA')}
                    </p>
                    <div className="flex items-center gap-1 mt-1">
                      <button
                        onClick={() => {
                          setEditingId(req.id);
                          setEditForm({
                            startDate: req.startDate,
                            endDate: req.endDate,
                            reason: req.reason,
                            status: req.status,
                          });
                        }}
                        className="p-1.5 rounded-md hover:bg-primary/10 text-muted-foreground hover:text-primary transition-colors"
                        title="Edit request"
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        onClick={() => handleDelete(req.id)}
                        disabled={deletingId === req.id}
                        className="p-1.5 rounded-md hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors disabled:opacity-50"
                        title="Delete request"
                      >
                        {deletingId === req.id ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="lumina-card p-12 text-center">
            <CalendarOff size={40} className="mx-auto text-muted-foreground/40 mb-3" />
            <p className="text-sm text-muted-foreground">
              {requests.length > 0 ? 'No requests match your filters.' : 'No absence requests yet.'}
            </p>
          </div>
        )}

        {/* Edit Modal */}
        {editingId && (
          <>
            <div className="fixed inset-0 bg-black/40 z-40" onClick={() => setEditingId(null)} />
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
              <div className="bg-background border border-border rounded-xl shadow-xl w-full max-w-md p-6 animate-scale-in">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-bold text-foreground">Edit Absence Request</h3>
                  <button onClick={() => setEditingId(null)} className="text-muted-foreground hover:text-foreground">
                    <X size={16} />
                  </button>
                </div>
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1.5 block">Start Date</label>
                      <input
                        type="date"
                        value={editForm.startDate}
                        onChange={e => setEditForm(p => ({ ...p, startDate: e.target.value }))}
                        className="lumina-input text-sm w-full"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1.5 block">End Date</label>
                      <input
                        type="date"
                        value={editForm.endDate}
                        onChange={e => setEditForm(p => ({ ...p, endDate: e.target.value }))}
                        className="lumina-input text-sm w-full"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1.5 block">Reason</label>
                    <textarea
                      value={editForm.reason}
                      onChange={e => setEditForm(p => ({ ...p, reason: e.target.value }))}
                      rows={3}
                      className="lumina-input text-sm w-full resize-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1.5 block">Status</label>
                    <select
                      value={editForm.status}
                      onChange={e => setEditForm(p => ({ ...p, status: e.target.value }))}
                      className="lumina-input text-sm w-full"
                    >
                      <option value="pending">Pending</option>
                      <option value="approved">Approved</option>
                      <option value="rejected">Rejected</option>
                    </select>
                  </div>
                  <div className="flex gap-3 pt-2">
                    <button
                      onClick={handleEditSave}
                      disabled={processing}
                      className="lumina-btn-primary text-sm flex items-center gap-2 disabled:opacity-50"
                    >
                      {processing ? <Loader2 size={14} className="animate-spin" /> : <Pencil size={14} />}
                      {processing ? 'Saving...' : 'Save Changes'}
                    </button>
                    <button onClick={() => setEditingId(null)} className="lumina-btn-secondary text-sm">
                      Cancel
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </>
  );
};

const AdminAbsenceRequests = () => (
  <DashboardLayout>
    <AbsenceRequestsPanel />
  </DashboardLayout>
);

export default AdminAbsenceRequests;
