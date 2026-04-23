import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useAuth } from '@/contexts/AuthContext';
import {
  sendEmail, getParentEmails, getParentEmailsByGrade, getSchoolGrades,
  getEmailLogs, buildGeneralEmail, buildAnnouncementEmail, buildFeeReminderEmail, buildReportEmail,
} from '@/lib/email';
import {
  Mail, Send, Loader2, Users, CheckCircle2, AlertCircle, Clock,
  FileText, Megaphone, CreditCard, BarChart3, ChevronDown, History,
  X, Search,
} from 'lucide-react';
import { useState, useEffect, useCallback } from 'react';
import { toast } from 'sonner';

type EmailType = 'general' | 'announcement' | 'fee_reminder' | 'report';

interface EmailLog {
  id: string;
  recipients_count: number;
  subject: string;
  type: string;
  status: string;
  error_message: string | null;
  created_at: string;
}

const TEMPLATES: { key: EmailType; label: string; icon: typeof Mail; color: string; desc: string }[] = [
  { key: 'general', label: 'General', icon: Mail, color: 'text-blue-500 bg-blue-500/10', desc: 'Custom email with your own message' },
  { key: 'announcement', label: 'Announcement', icon: Megaphone, color: 'text-purple-500 bg-purple-500/10', desc: 'School announcement notification' },
  { key: 'fee_reminder', label: 'Fee Reminder', icon: CreditCard, color: 'text-red-500 bg-red-500/10', desc: 'Payment reminder to parents' },
  { key: 'report', label: 'Report Cards', icon: BarChart3, color: 'text-emerald-500 bg-emerald-500/10', desc: 'Notify parents that reports are ready' },
];

const STATUS_COLORS: Record<string, string> = {
  sent: 'text-green-600 bg-green-500/10',
  partial: 'text-amber-600 bg-amber-500/10',
  failed: 'text-red-600 bg-red-500/10',
};

function timeAgo(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString();
}

const AdminEmailParents = () => {
  const { school } = useAuth();

  // Compose state
  const [template, setTemplate] = useState<EmailType>('general');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [feeAmount, setFeeAmount] = useState('');
  const [feeDueDate, setFeeDueDate] = useState('');
  const [reportTerm, setReportTerm] = useState('');
  const [announcementAuthor, setAnnouncementAuthor] = useState('');

  // Recipient state
  const [recipientMode, setRecipientMode] = useState<'all' | 'grade'>('all');
  const [grades, setGrades] = useState<string[]>([]);
  const [selectedGrades, setSelectedGrades] = useState<string[]>([]);
  const [gradeDropdownOpen, setGradeDropdownOpen] = useState(false);

  // Sending state
  const [sending, setSending] = useState(false);
  const [recipientCount, setRecipientCount] = useState<number | null>(null);
  const [loadingCount, setLoadingCount] = useState(false);

  // History
  const [logs, setLogs] = useState<EmailLog[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [logsLoading, setLogsLoading] = useState(false);

  // Load grades
  useEffect(() => {
    if (!school?.id) return;
    getSchoolGrades(school.id).then(setGrades).catch(() => {});
  }, [school?.id]);

  // Compute recipient count
  const refreshRecipientCount = useCallback(async () => {
    if (!school?.id) return;
    setLoadingCount(true);
    try {
      const emails = recipientMode === 'all'
        ? await getParentEmails(school.id)
        : await getParentEmailsByGrade(school.id, selectedGrades);
      setRecipientCount(emails.length);
    } catch {
      setRecipientCount(null);
    } finally {
      setLoadingCount(false);
    }
  }, [school?.id, recipientMode, selectedGrades]);

  useEffect(() => { refreshRecipientCount(); }, [refreshRecipientCount]);

  // Load logs
  const loadLogs = async () => {
    if (!school?.id) return;
    setLogsLoading(true);
    try {
      const data = await getEmailLogs(school.id);
      setLogs(data as EmailLog[]);
    } catch { /* ignore */ }
    setLogsLoading(false);
  };

  useEffect(() => { if (showHistory) loadLogs(); }, [showHistory, school?.id]);

  // Apply template defaults
  useEffect(() => {
    if (template === 'fee_reminder') {
      setSubject('💰 Fee Payment Reminder');
    } else if (template === 'report') {
      setSubject('📊 Report Cards Available');
    } else if (template === 'announcement') {
      setSubject('📢 ');
    } else {
      setSubject('');
    }
    setBody('');
  }, [template]);

  const toggleGrade = (g: string) => {
    setSelectedGrades(prev =>
      prev.includes(g) ? prev.filter(x => x !== g) : [...prev, g]
    );
  };

  const buildHtml = () => {
    const schoolName = school?.name || 'Your School';
    switch (template) {
      case 'announcement':
        return buildAnnouncementEmail(subject.replace('📢 ', ''), body, announcementAuthor || 'School Admin', schoolName);
      case 'fee_reminder':
        return buildFeeReminderEmail(schoolName, feeAmount || undefined, feeDueDate || undefined);
      case 'report':
        return buildReportEmail(schoolName, reportTerm || 'this term');
      default:
        return buildGeneralEmail(body, schoolName);
    }
  };

  const handleSend = async () => {
    if (!school?.id) return;

    // Validate
    if (!subject.trim()) { toast.error('Please enter a subject line'); return; }
    if (template === 'general' && !body.trim()) { toast.error('Please enter your message'); return; }
    if (template === 'announcement' && !body.trim()) { toast.error('Please enter the announcement content'); return; }
    if (recipientMode === 'grade' && selectedGrades.length === 0) { toast.error('Please select at least one grade'); return; }

    setSending(true);
    try {
      const emails = recipientMode === 'all'
        ? await getParentEmails(school.id)
        : await getParentEmailsByGrade(school.id, selectedGrades);

      if (emails.length === 0) {
        toast.error('No parent emails found. Ensure students have parent emails on file.');
        return;
      }

      const html = buildHtml();
      const result = await sendEmail({
        to: emails,
        subject: subject.trim(),
        html,
        schoolId: school.id,
        type: template,
      });

      toast.success(`Email sent to ${result.sent} parent${result.sent !== 1 ? 's' : ''}!`);

      if (result.errors?.length) {
        toast.warning(`${result.errors.length} batch(es) had errors`);
      }

      // Reset form
      setBody('');
      setFeeAmount('');
      setFeeDueDate('');
      setReportTerm('');
      setAnnouncementAuthor('');
      setSubject('');
      setTemplate('general');
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to send emails');
    } finally {
      setSending(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-3xl">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center shadow-md shadow-primary/20">
              <Mail size={16} className="text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-foreground">Email Parents</h1>
              <p className="text-[13px] text-muted-foreground">
                Send emails to parents via Resend (free tier: 3,000/month)
              </p>
            </div>
          </div>
          <button
            onClick={() => setShowHistory(h => !h)}
            className={`flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
              showHistory ? 'bg-primary text-primary-foreground' : 'border-border text-muted-foreground hover:text-foreground hover:bg-muted/50'
            }`}
          >
            <History size={14} /> {showHistory ? 'Compose' : 'History'}
          </button>
        </div>

        {showHistory ? (
          /* ── Email History ── */
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <History size={14} />
              <span>Recent emails sent from your school</span>
            </div>
            {logsLoading ? (
              <div className="flex items-center justify-center py-16">
                <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
              </div>
            ) : logs.length === 0 ? (
              <div className="text-center py-16">
                <div className="w-14 h-14 rounded-2xl bg-muted/50 flex items-center justify-center mx-auto mb-4">
                  <Mail size={24} className="text-muted-foreground/40" />
                </div>
                <p className="text-sm text-muted-foreground">No emails sent yet</p>
              </div>
            ) : (
              <div className="space-y-2">
                {logs.map(log => (
                  <div key={log.id} className="flex items-center gap-4 p-3 rounded-lg border border-border/60 bg-card">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${STATUS_COLORS[log.status] || ''}`}>
                      {log.status === 'sent' ? <CheckCircle2 size={16} /> : log.status === 'partial' ? <AlertCircle size={16} /> : <X size={16} />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">{log.subject}</p>
                      <p className="text-xs text-muted-foreground">
                        {log.recipients_count} recipient{log.recipients_count !== 1 ? 's' : ''} · {log.type} · {timeAgo(log.created_at)}
                      </p>
                    </div>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${STATUS_COLORS[log.status] || ''}`}>
                      {log.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          /* ── Compose ── */
          <div className="space-y-5">

            {/* Template picker */}
            <div>
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2 block">Template</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {TEMPLATES.map(t => {
                  const Icon = t.icon;
                  const active = template === t.key;
                  return (
                    <button
                      key={t.key}
                      onClick={() => setTemplate(t.key)}
                      className={`flex flex-col items-center gap-1.5 p-3 rounded-lg border transition-all text-center ${
                        active
                          ? 'border-primary bg-primary/5 ring-1 ring-primary/30'
                          : 'border-border/60 hover:border-border hover:bg-muted/30'
                      }`}
                    >
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${t.color}`}>
                        <Icon size={16} />
                      </div>
                      <span className="text-xs font-medium text-foreground">{t.label}</span>
                      <span className="text-[10px] text-muted-foreground leading-tight">{t.desc}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Recipients */}
            <div>
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2 block">Recipients</label>
              <div className="flex items-center gap-3 flex-wrap">
                <button
                  onClick={() => { setRecipientMode('all'); setSelectedGrades([]); }}
                  className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-sm transition-all ${
                    recipientMode === 'all'
                      ? 'border-primary bg-primary/5 ring-1 ring-primary/30 font-medium'
                      : 'border-border/60 text-muted-foreground hover:border-border'
                  }`}
                >
                  <Users size={14} /> All Parents
                </button>
                <button
                  onClick={() => setRecipientMode('grade')}
                  className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-sm transition-all ${
                    recipientMode === 'grade'
                      ? 'border-primary bg-primary/5 ring-1 ring-primary/30 font-medium'
                      : 'border-border/60 text-muted-foreground hover:border-border'
                  }`}
                >
                  <FileText size={14} /> By Grade
                </button>

                {recipientMode === 'grade' && (
                  <div className="relative">
                    <button
                      onClick={() => setGradeDropdownOpen(o => !o)}
                      className="flex items-center gap-2 px-3 py-2 rounded-lg border border-border/60 text-sm text-muted-foreground hover:border-border"
                    >
                      {selectedGrades.length > 0 ? `${selectedGrades.length} selected` : 'Select grades'}
                      <ChevronDown size={14} />
                    </button>
                    {gradeDropdownOpen && (
                      <div className="absolute z-20 top-full mt-1 left-0 bg-popover border border-border rounded-lg shadow-lg p-2 min-w-[160px] max-h-60 overflow-y-auto">
                        {grades.length === 0 ? (
                          <p className="text-xs text-muted-foreground p-2">No grades found</p>
                        ) : grades.map(g => (
                          <label key={g} className="flex items-center gap-2 px-2 py-1.5 rounded hover:bg-muted/50 cursor-pointer text-sm">
                            <input
                              type="checkbox"
                              checked={selectedGrades.includes(g)}
                              onChange={() => toggleGrade(g)}
                              className="rounded border-border"
                            />
                            Grade {g}
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <span className="text-xs text-muted-foreground ml-auto">
                  {loadingCount ? (
                    <Loader2 size={12} className="animate-spin inline mr-1" />
                  ) : recipientCount !== null ? (
                    <span className="font-medium text-foreground">{recipientCount}</span>
                  ) : '?'}{' '}
                  parent email{recipientCount !== 1 ? 's' : ''}
                </span>
              </div>
            </div>

            {/* Subject */}
            <div>
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2 block">Subject</label>
              <input
                type="text"
                value={subject}
                onChange={e => setSubject(e.target.value)}
                placeholder="Email subject line..."
                className="w-full px-3 py-2 rounded-lg border border-border/60 bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
              />
            </div>

            {/* Template-specific fields */}
            {template === 'announcement' && (
              <div>
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2 block">Author</label>
                <input
                  type="text"
                  value={announcementAuthor}
                  onChange={e => setAnnouncementAuthor(e.target.value)}
                  placeholder="e.g. Principal Dlamini"
                  className="w-full px-3 py-2 rounded-lg border border-border/60 bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                />
              </div>
            )}

            {template === 'fee_reminder' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2 block">Amount (optional)</label>
                  <input
                    type="text"
                    value={feeAmount}
                    onChange={e => setFeeAmount(e.target.value)}
                    placeholder="e.g. R2,500"
                    className="w-full px-3 py-2 rounded-lg border border-border/60 bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2 block">Due Date (optional)</label>
                  <input
                    type="date"
                    value={feeDueDate}
                    onChange={e => setFeeDueDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-border/60 bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                  />
                </div>
              </div>
            )}

            {template === 'report' && (
              <div>
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2 block">Term</label>
                <input
                  type="text"
                  value={reportTerm}
                  onChange={e => setReportTerm(e.target.value)}
                  placeholder="e.g. Term 1 2026"
                  className="w-full px-3 py-2 rounded-lg border border-border/60 bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                />
              </div>
            )}

            {/* Body (general + announcement only) */}
            {(template === 'general' || template === 'announcement') && (
              <div>
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2 block">Message</label>
                <textarea
                  value={body}
                  onChange={e => setBody(e.target.value)}
                  rows={6}
                  placeholder={template === 'announcement' ? 'Announcement content...' : 'Type your message to parents...'}
                  className="w-full px-3 py-2 rounded-lg border border-border/60 bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary resize-none"
                />
              </div>
            )}

            {/* Info banner */}
            <div className="flex items-start gap-3 p-3 rounded-lg bg-blue-500/5 border border-blue-500/15">
              <AlertCircle size={16} className="text-blue-500 shrink-0 mt-0.5" />
              <div className="text-xs text-muted-foreground space-y-1">
                <p>Emails are sent via <strong>Resend</strong> (free tier: 3,000 emails/month, max 100/day).</p>
                <p>Parent emails are pulled from student enrollment records. Ensure students have valid parent emails on file.</p>
              </div>
            </div>

            {/* Send */}
            <button
              onClick={handleSend}
              disabled={sending || !subject.trim() || (recipientCount === 0)}
              className="lumina-btn-primary w-full justify-center py-2.5 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {sending ? (
                <>
                  <Loader2 size={16} className="animate-spin" /> Sending...
                </>
              ) : (
                <>
                  <Send size={16} /> Send to {recipientCount ?? '?'} Parent{recipientCount !== 1 ? 's' : ''}
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default AdminEmailParents;
