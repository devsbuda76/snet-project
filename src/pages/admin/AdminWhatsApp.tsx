import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useAuth } from '@/contexts/AuthContext';
import { getSchoolGrades } from '@/lib/email';
import {
  getParentContacts, getParentContactsByGrade, buildWhatsAppLink,
  buildWhatsAppMessage, formatPhone, type ParentContact,
} from '@/lib/whatsapp';
import {
  MessageCircle, Send, Loader2, Users, CheckCircle2,
  FileText, Megaphone, CreditCard, BarChart3, ChevronDown, Copy,
  ArrowRight, SkipForward, X, Phone, RotateCcw, ExternalLink,
  Download, ListChecks,
} from 'lucide-react';
import { useState, useEffect, useCallback, useRef } from 'react';
import { toast } from 'sonner';

type TemplateType = 'general' | 'announcement' | 'fee_reminder' | 'report';

const TEMPLATES: { key: TemplateType; label: string; icon: typeof MessageCircle; color: string; desc: string }[] = [
  { key: 'general', label: 'General', icon: MessageCircle, color: 'text-green-500 bg-green-500/10', desc: 'Custom message' },
  { key: 'announcement', label: 'Announcement', icon: Megaphone, color: 'text-purple-500 bg-purple-500/10', desc: 'School announcement' },
  { key: 'fee_reminder', label: 'Fee Reminder', icon: CreditCard, color: 'text-red-500 bg-red-500/10', desc: 'Payment reminder' },
  { key: 'report', label: 'Report Cards', icon: BarChart3, color: 'text-emerald-500 bg-emerald-500/10', desc: 'Reports ready' },
];

type SendPhase = 'compose' | 'ready' | 'individual' | 'done';

export const WhatsAppPanel = () => {
  const { school } = useAuth();

  // Compose state
  const [template, setTemplate] = useState<TemplateType>('general');
  const [message, setMessage] = useState('');
  const [subject, setSubject] = useState('');
  const [author, setAuthor] = useState('');
  const [feeAmount, setFeeAmount] = useState('');
  const [feeDueDate, setFeeDueDate] = useState('');
  const [reportTerm, setReportTerm] = useState('');

  // Recipients
  const [recipientMode, setRecipientMode] = useState<'all' | 'grade'>('all');
  const [grades, setGrades] = useState<string[]>([]);
  const [selectedGrades, setSelectedGrades] = useState<string[]>([]);
  const [gradeDropdownOpen, setGradeDropdownOpen] = useState(false);
  const [contacts, setContacts] = useState<ParentContact[]>([]);
  const [loadingContacts, setLoadingContacts] = useState(false);

  // Sending state
  const [phase, setPhase] = useState<SendPhase>('compose');
  const [copiedMessage, setCopiedMessage] = useState(false);
  const [copiedNumbers, setCopiedNumbers] = useState(false);

  // Individual sending state (fallback)
  const [currentIndex, setCurrentIndex] = useState(0);
  const [sentCount, setSentCount] = useState(0);
  const [skippedCount, setSkippedCount] = useState(0);
  const [opened, setOpened] = useState(false);

  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close grade dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setGradeDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Load grades
  useEffect(() => {
    if (!school?.id) return;
    getSchoolGrades(school.id).then(setGrades).catch(() => {});
  }, [school?.id]);

  // Load contacts
  const refreshContacts = useCallback(async () => {
    if (!school?.id) return;
    setLoadingContacts(true);
    try {
      const data = recipientMode === 'all'
        ? await getParentContacts(school.id)
        : await getParentContactsByGrade(school.id, selectedGrades);
      setContacts(data);
    } catch {
      setContacts([]);
    } finally {
      setLoadingContacts(false);
    }
  }, [school?.id, recipientMode, selectedGrades]);

  useEffect(() => { refreshContacts(); }, [refreshContacts]);

  const toggleGrade = (g: string) => {
    setSelectedGrades(prev =>
      prev.includes(g) ? prev.filter(x => x !== g) : [...prev, g]
    );
  };

  // Build the final message text
  const getFinalMessage = () => {
    const schoolName = school?.name || 'Your School';
    return buildWhatsAppMessage(template, {
      message,
      subject,
      author,
      schoolName,
      amount: feeAmount || undefined,
      dueDate: feeDueDate || undefined,
      term: reportTerm || undefined,
    });
  };

  const copyMessage = () => {
    navigator.clipboard.writeText(getFinalMessage());
    setCopiedMessage(true);
    toast.success('Message copied to clipboard');
    setTimeout(() => setCopiedMessage(false), 2000);
  };

  const copyNumbers = () => {
    const numbers = contacts.map(c => formatPhone(c.phone)).join('\n');
    navigator.clipboard.writeText(numbers);
    setCopiedNumbers(true);
    toast.success(`${contacts.length} phone numbers copied`);
    setTimeout(() => setCopiedNumbers(false), 2000);
  };

  const downloadNumbers = () => {
    const csv = 'Name,Phone,Student,Grade\n' +
      contacts.map(c => `"${c.name}","${formatPhone(c.phone)}","${c.studentName}","${c.grade}"`).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'parent-contacts.csv';
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Contacts downloaded as CSV');
  };

  // Validate before starting
  const canStart = () => {
    if (contacts.length === 0) return false;
    if (template === 'general' && !message.trim()) return false;
    if (template === 'announcement' && (!subject.trim() || !message.trim())) return false;
    if (recipientMode === 'grade' && selectedGrades.length === 0) return false;
    return true;
  };

  const startBulk = () => {
    if (!canStart()) {
      if (contacts.length === 0) toast.error('No parent phone numbers found');
      else toast.error('Please fill in all required fields');
      return;
    }
    setCopiedMessage(false);
    setCopiedNumbers(false);
    setPhase('ready');
  };

  const startIndividual = () => {
    setPhase('individual');
    setCurrentIndex(0);
    setSentCount(0);
    setSkippedCount(0);
    setOpened(false);
  };

  const openWhatsApp = () => {
    const contact = contacts[currentIndex];
    const msg = getFinalMessage();
    const link = buildWhatsAppLink(contact.phone, msg);
    if (link) {
      window.open(link, '_blank');
      setOpened(true);
    } else {
      toast.error('Invalid phone number — skipping');
      handleSkip();
    }
  };

  const handleNext = () => {
    setSentCount(c => c + 1);
    advance();
  };

  const handleSkip = () => {
    setSkippedCount(c => c + 1);
    advance();
  };

  const advance = () => {
    setOpened(false);
    if (currentIndex + 1 >= contacts.length) {
      setPhase('done');
    } else {
      setCurrentIndex(i => i + 1);
    }
  };

  const resetAll = () => {
    setPhase('compose');
    setCurrentIndex(0);
    setSentCount(0);
    setSkippedCount(0);
    setOpened(false);
    setCopiedMessage(false);
    setCopiedNumbers(false);
  };

  const currentContact = contacts[currentIndex] || null;
  const progress = contacts.length > 0 ? ((currentIndex) / contacts.length) * 100 : 0;

  return (
    <>
      <div className="space-y-5">
        {/* Header */}
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-green-500 to-green-600 flex items-center justify-center shadow-md shadow-green-500/20">
            <MessageCircle size={16} className="text-white" />
          </div>
          <h1 className="text-lg font-bold text-foreground">WhatsApp Parents</h1>
        </div>

        {/* ── COMPOSE PHASE ── */}
        {phase === 'compose' && (
              <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
                {/* Left column: compose */}
                <div className="lg:col-span-3 space-y-5">
                  {/* Template picker */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {TEMPLATES.map(t => {
                      const Icon = t.icon;
                      const active = template === t.key;
                      return (
                        <button
                          key={t.key}
                          onClick={() => { setTemplate(t.key); setMessage(''); setSubject(''); }}
                          className={`flex flex-col items-center gap-1.5 p-3 rounded-lg border transition-all text-center ${
                            active
                              ? 'border-green-500 bg-green-500/5 ring-1 ring-green-500/30'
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

                  {/* Recipients */}
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2 block">Recipients</label>
                    <div className="flex items-center gap-3 flex-wrap">
                      <button
                        onClick={() => { setRecipientMode('all'); setSelectedGrades([]); }}
                        className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-sm transition-all ${
                          recipientMode === 'all'
                            ? 'border-green-500 bg-green-500/5 ring-1 ring-green-500/30 font-medium'
                            : 'border-border/60 text-muted-foreground hover:border-border'
                        }`}
                      >
                        <Users size={14} /> All Parents
                      </button>
                      <button
                        onClick={() => setRecipientMode('grade')}
                        className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-sm transition-all ${
                          recipientMode === 'grade'
                            ? 'border-green-500 bg-green-500/5 ring-1 ring-green-500/30 font-medium'
                            : 'border-border/60 text-muted-foreground hover:border-border'
                        }`}
                      >
                        <FileText size={14} /> By Grade
                      </button>

                      {recipientMode === 'grade' && (
                        <div className="relative" ref={dropdownRef}>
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
                        {loadingContacts ? (
                          <Loader2 size={12} className="animate-spin inline mr-1" />
                        ) : (
                          <span className="font-medium text-foreground">{contacts.length}</span>
                        )}{' '}
                        parent{contacts.length !== 1 ? 's' : ''} with phone numbers
                      </span>
                    </div>
                  </div>

                  {/* Template‑specific fields */}
                  {template === 'announcement' && (
                    <>
                      <div>
                        <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2 block">Subject</label>
                        <input
                          type="text"
                          value={subject}
                          onChange={e => setSubject(e.target.value)}
                          placeholder="e.g. Term 2 Exam Timetable"
                          className="w-full px-3 py-2 rounded-lg border border-border/60 bg-background text-sm focus:outline-none focus:ring-2 focus:ring-green-500/30 focus:border-green-500"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2 block">Author</label>
                        <input
                          type="text"
                          value={author}
                          onChange={e => setAuthor(e.target.value)}
                          placeholder="e.g. Principal Dlamini"
                          className="w-full px-3 py-2 rounded-lg border border-border/60 bg-background text-sm focus:outline-none focus:ring-2 focus:ring-green-500/30 focus:border-green-500"
                        />
                      </div>
                    </>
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
                          className="w-full px-3 py-2 rounded-lg border border-border/60 bg-background text-sm focus:outline-none focus:ring-2 focus:ring-green-500/30 focus:border-green-500"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2 block">Due Date (optional)</label>
                        <input
                          type="date"
                          value={feeDueDate}
                          onChange={e => setFeeDueDate(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-border/60 bg-background text-sm focus:outline-none focus:ring-2 focus:ring-green-500/30 focus:border-green-500"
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
                        className="w-full px-3 py-2 rounded-lg border border-border/60 bg-background text-sm focus:outline-none focus:ring-2 focus:ring-green-500/30 focus:border-green-500"
                      />
                    </div>
                  )}

                  {/* Message body */}
                  {(template === 'general' || template === 'announcement') && (
                    <div>
                      <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2 block">Message</label>
                      <textarea
                        value={message}
                        onChange={e => setMessage(e.target.value)}
                        rows={5}
                        placeholder={template === 'announcement' ? 'Announcement details...' : 'Type your message to parents...'}
                        className="w-full px-3 py-2 rounded-lg border border-border/60 bg-background text-sm focus:outline-none focus:ring-2 focus:ring-green-500/30 focus:border-green-500 resize-none"
                      />
                    </div>
                  )}

                  {/* Actions */}
                  <div className="space-y-3">
                    {!canStart() && contacts.length === 0 && !loadingContacts && (
                      <p className="text-xs text-red-500 font-medium">No parent phone numbers found. Add phone numbers to student records first.</p>
                    )}
                    {!canStart() && contacts.length > 0 && (template === 'general' || template === 'announcement') && !message.trim() && (
                      <p className="text-xs text-red-500 font-medium">Type a message above before sending.</p>
                    )}
                    {!canStart() && recipientMode === 'grade' && selectedGrades.length === 0 && (
                      <p className="text-xs text-red-500 font-medium">Select at least one grade.</p>
                    )}
                    <div className="flex items-center gap-3">
                      <button
                        onClick={startBulk}
                        disabled={!canStart()}
                        className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-green-600 hover:bg-green-700 text-white font-medium text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <Send size={16} /> Send to {contacts.length} Parent{contacts.length !== 1 ? 's' : ''}
                      </button>
                    </div>
                    {contacts.length > 0 && (
                      <div className="flex items-center gap-2">
                        <button
                          onClick={copyNumbers}
                          className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                            copiedNumbers
                              ? 'bg-green-500/10 text-green-600 border border-green-500/30'
                              : 'border border-border/60 text-muted-foreground hover:text-foreground hover:bg-muted/50'
                          }`}
                        >
                          {copiedNumbers ? <><CheckCircle2 size={14} /> Copied</> : <><Copy size={14} /> Copy All Numbers</>}
                        </button>
                        <button
                          onClick={downloadNumbers}
                          className="flex items-center gap-2 px-3 py-2 rounded-lg border border-border/60 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
                        >
                          <Download size={14} /> CSV
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Right column: preview */}
                <div className="lg:col-span-2">
                  <div className="sticky top-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Preview</label>
                      <button onClick={copyMessage} className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors">
                        <Copy size={12} /> Copy
                      </button>
                    </div>
                    <div className="bg-[#e5ddd5] dark:bg-[#0b141a] rounded-lg p-4">
                      <div className="bg-[#dcf8c6] dark:bg-[#005c4b] rounded-lg rounded-tl-none px-3 py-2 shadow-sm">
                        <p className="text-[13px] text-[#111b21] dark:text-[#e9edef] whitespace-pre-line leading-relaxed">
                          {getFinalMessage()}
                        </p>
                        <p className="text-[10px] text-[#667781] dark:text-[#8696a0] text-right mt-1">
                          {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ── READY PHASE — Bulk send instructions ── */}
            {phase === 'ready' && (
              <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
                <div className="lg:col-span-3 space-y-5">
                  {/* Step 1: Copy message */}
                  <div className="border border-border/60 rounded-xl bg-card overflow-hidden">
                    <div className="p-4 space-y-3">
                      <div className="flex items-center gap-3">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${copiedMessage ? 'bg-green-500 text-white' : 'bg-green-500/10 text-green-600'}`}>
                          {copiedMessage ? <CheckCircle2 size={16} /> : '1'}
                        </div>
                        <div className="flex-1">
                          <p className="text-sm font-semibold text-foreground">Copy your message</p>
                          <p className="text-xs text-muted-foreground">Tap the button below, then paste it in WhatsApp</p>
                        </div>
                      </div>
                      <button
                        onClick={copyMessage}
                        className={`w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg font-medium text-sm transition-colors ${
                          copiedMessage
                            ? 'bg-green-500/10 text-green-600 border border-green-500/30'
                            : 'bg-green-600 hover:bg-green-700 text-white'
                        }`}
                      >
                        {copiedMessage ? <><CheckCircle2 size={16} /> Message Copied</> : <><Copy size={16} /> Copy Message</>}
                      </button>
                    </div>
                  </div>

                  {/* Step 2: Copy numbers */}
                  <div className="border border-border/60 rounded-xl bg-card overflow-hidden">
                    <div className="p-4 space-y-3">
                      <div className="flex items-center gap-3">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${copiedNumbers ? 'bg-green-500 text-white' : 'bg-green-500/10 text-green-600'}`}>
                          {copiedNumbers ? <CheckCircle2 size={16} /> : '2'}
                        </div>
                        <div className="flex-1">
                          <p className="text-sm font-semibold text-foreground">Get parent numbers ({contacts.length})</p>
                          <p className="text-xs text-muted-foreground">Copy all numbers or download as CSV to add to your broadcast list</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={copyNumbers}
                          className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg font-medium text-sm transition-colors ${
                            copiedNumbers
                              ? 'bg-green-500/10 text-green-600 border border-green-500/30'
                              : 'bg-green-600 hover:bg-green-700 text-white'
                          }`}
                        >
                          {copiedNumbers ? <><CheckCircle2 size={16} /> Numbers Copied</> : <><Copy size={16} /> Copy All Numbers</>}
                        </button>
                        <button
                          onClick={downloadNumbers}
                          className="flex items-center gap-2 px-4 py-2.5 rounded-lg border border-border/60 text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
                        >
                          <Download size={16} /> CSV
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Step 3: Send */}
                  <div className="border border-border/60 rounded-xl bg-card overflow-hidden">
                    <div className="p-4 space-y-3">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-green-500/10 text-green-600 flex items-center justify-center text-sm font-bold">3</div>
                        <div className="flex-1">
                          <p className="text-sm font-semibold text-foreground">Paste in WhatsApp Group or Broadcast</p>
                          <p className="text-xs text-muted-foreground">Paste the message into your parent WhatsApp group, or use Broadcast on your phone</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => window.open('https://web.whatsapp.com', '_blank')}
                          className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-green-600 hover:bg-green-700 text-white font-medium text-sm transition-colors"
                        >
                          <ExternalLink size={16} /> Open WhatsApp Web
                        </button>
                      </div>
                      <p className="text-[11px] text-muted-foreground">Open WhatsApp Web, go to your parent group, and paste the copied message.</p>
                    </div>
                  </div>

                  {/* Alternative: send individually */}
                  <div className="flex items-center gap-3 pt-2">
                    <div className="flex-1 h-px bg-border/60" />
                    <span className="text-xs text-muted-foreground">or send one-by-one</span>
                    <div className="flex-1 h-px bg-border/60" />
                  </div>
                  <button
                    onClick={startIndividual}
                    className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-border/60 text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
                  >
                    <Phone size={16} /> Send Individually ({contacts.length} parents)
                  </button>

                  <button
                    onClick={resetAll}
                    className="flex items-center gap-2 mx-auto text-xs text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <ArrowRight size={14} className="rotate-180" /> Back to Compose
                  </button>
                </div>

                {/* Right column: tips */}
                <div className="lg:col-span-2">
                  <div className="sticky top-4 space-y-3">
                    <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">How to Send</label>
                    <div className="border border-border/60 rounded-xl bg-card p-4 space-y-3">
                      <div className="flex items-start gap-3">
                        <ListChecks size={18} className="text-green-500 shrink-0 mt-0.5" />
                        <div className="text-xs text-muted-foreground space-y-2.5">
                          <div>
                            <p className="font-semibold text-foreground">Option A: WhatsApp Group (easiest)</p>
                            <ol className="list-decimal list-inside space-y-1 mt-1">
                              <li>Open your parent WhatsApp group</li>
                              <li>Paste the copied message</li>
                              <li>Hit send — done!</li>
                            </ol>
                          </div>
                          <div>
                            <p className="font-semibold text-foreground">Option B: Broadcast List (phone only)</p>
                            <ol className="list-decimal list-inside space-y-1 mt-1">
                              <li>Open WhatsApp on your <strong>phone</strong></li>
                              <li>Tap <strong>⋮ → New broadcast</strong></li>
                              <li>Add parent numbers from the CSV</li>
                              <li>Paste message and send</li>
                            </ol>
                            <p className="text-[11px] italic mt-1">Broadcast lists are only available on the mobile app, not WhatsApp Web. Parents must have your number saved.</p>
                          </div>
                          <div>
                            <p className="font-semibold text-foreground">Option C: Send individually</p>
                            <p className="mt-1">Use the "Send Individually" button below to open each parent's WhatsApp one by one with the message pre-filled.</p>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Preview */}
                    <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Your Message</label>
                    <div className="bg-[#e5ddd5] dark:bg-[#0b141a] rounded-lg p-4">
                      <div className="bg-[#dcf8c6] dark:bg-[#005c4b] rounded-lg rounded-tl-none px-3 py-2 shadow-sm">
                        <p className="text-[13px] text-[#111b21] dark:text-[#e9edef] whitespace-pre-line leading-relaxed">
                          {getFinalMessage()}
                        </p>
                        <p className="text-[10px] text-[#667781] dark:text-[#8696a0] text-right mt-1">
                          {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ── INDIVIDUAL SENDING PHASE ── */}
            {phase === 'individual' && currentContact && (
              <div className="space-y-5 max-w-xl">
                {/* Progress bar */}
                <div>
                  <div className="flex items-center justify-between text-xs text-muted-foreground mb-2">
                    <span>Sending to parents...</span>
                    <span className="font-medium text-foreground">{currentIndex + 1} of {contacts.length}</span>
                  </div>
                  <div className="h-2 bg-muted rounded-full overflow-hidden">
                    <div
                      className="h-full bg-green-500 rounded-full transition-all duration-300"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>

                {/* Current contact card */}
                <div className="border border-border/60 rounded-xl bg-card overflow-hidden">
                  <div className="p-5 space-y-4">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-full bg-green-500/10 flex items-center justify-center">
                        <Phone size={20} className="text-green-500" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-foreground">{currentContact.name}</p>
                        <p className="text-sm text-muted-foreground">{formatPhone(currentContact.phone)}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          Child: {currentContact.studentName}{currentContact.grade ? ` (Grade ${currentContact.grade})` : ''}
                        </p>
                      </div>
                    </div>

                    {/* Action buttons */}
                    <div className="flex items-center gap-3">
                      {!opened ? (
                        <button
                          onClick={openWhatsApp}
                          className="flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-green-600 hover:bg-green-700 text-white font-medium text-sm transition-colors"
                        >
                          <MessageCircle size={18} /> Open WhatsApp
                        </button>
                      ) : (
                        <button
                          onClick={handleNext}
                          className="flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-green-600 hover:bg-green-700 text-white font-medium text-sm transition-colors"
                        >
                          <ArrowRight size={18} /> Next
                        </button>
                      )}
                      <button
                        onClick={handleSkip}
                        className="flex items-center gap-2 px-4 py-3 rounded-lg border border-border/60 text-sm text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
                      >
                        <SkipForward size={16} /> Skip
                      </button>
                    </div>
                  </div>

                  {/* Stats bar */}
                  <div className="px-5 py-3 bg-muted/30 border-t border-border/40 flex items-center gap-6 text-xs">
                    <span className="flex items-center gap-1.5 text-green-600">
                      <CheckCircle2 size={13} /> {sentCount} sent
                    </span>
                    <span className="flex items-center gap-1.5 text-muted-foreground">
                      <SkipForward size={13} /> {skippedCount} skipped
                    </span>
                    <span className="flex items-center gap-1.5 text-muted-foreground">
                      {contacts.length - currentIndex - 1} remaining
                    </span>
                  </div>
                </div>

                {/* Cancel */}
                <button
                  onClick={resetAll}
                  className="flex items-center gap-2 mx-auto text-xs text-muted-foreground hover:text-foreground transition-colors"
                >
                  <X size={14} /> Cancel Sending
                </button>
              </div>
            )}

            {/* ── DONE PHASE ── */}
            {phase === 'done' && (
              <div className="text-center space-y-5 py-6 max-w-md mx-auto">
                <div className="w-16 h-16 rounded-2xl bg-green-500/10 flex items-center justify-center mx-auto">
                  <CheckCircle2 size={32} className="text-green-500" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-foreground">All Done!</h2>
                  <p className="text-sm text-muted-foreground mt-1">
                    Messages sent to {contacts.length} parent{contacts.length !== 1 ? 's' : ''}
                  </p>
                </div>

                <div className="flex items-center justify-center gap-6 text-sm">
                  <span className="flex items-center gap-1.5 text-green-600 font-medium">
                    <CheckCircle2 size={16} /> {sentCount} sent
                  </span>
                  <span className="flex items-center gap-1.5 text-muted-foreground">
                    <SkipForward size={16} /> {skippedCount} skipped
                  </span>
                </div>

                <button
                  onClick={resetAll}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-green-600 hover:bg-green-700 text-white font-medium text-sm transition-colors mx-auto"
                >
                  <RotateCcw size={16} /> Send Another Message
                </button>
              </div>
            )}
      </div>
    </>
  );
};

const AdminWhatsApp = () => (
  <DashboardLayout><WhatsAppPanel /></DashboardLayout>
);

export default AdminWhatsApp;
