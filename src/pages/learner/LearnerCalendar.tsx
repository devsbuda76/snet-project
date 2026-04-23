import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useAssignments, useAnnouncements } from '@/hooks/useAdminData';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import { ClipboardList, Megaphone, Flag, Loader2, ChevronLeft, ChevronRight } from 'lucide-react';
import { useState, useEffect } from 'react';

const getDaysInMonth = (y: number, m: number) => new Date(y, m + 1, 0).getDate();
const getFirstDay    = (y: number, m: number) => new Date(y, m, 1).getDay();

function getEasterDate(year: number): Date {
  const f = Math.floor;
  const a = year % 19, b = f(year / 100), c = year % 100;
  const d = f(b / 4), e = b % 4, g = f((8 * b + 13) / 25);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = f(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m2 = f((a + 11 * h + 19 * l) / 433);
  const mo = f((h + l - 7 * m2 + 90) / 25) - 1;
  const da = (h + l - 7 * m2 + 33 * (mo + 1) + 19) % 32;
  return new Date(year, mo, da);
}

function getSAHolidays(year: number) {
  const easter = getEasterDate(year);
  const gf = new Date(easter); gf.setDate(easter.getDate() - 2);
  const fd = new Date(easter); fd.setDate(easter.getDate() + 1);
  return [
    { m: 0,  d: 1,              name: "New Year's Day" },
    { m: 2,  d: 21,             name: 'Human Rights Day' },
    { m: gf.getMonth(), d: gf.getDate(), name: 'Good Friday' },
    { m: fd.getMonth(), d: fd.getDate(), name: 'Family Day' },
    { m: 3,  d: 27,             name: 'Freedom Day' },
    { m: 4,  d: 1,              name: "Workers' Day" },
    { m: 5,  d: 16,             name: 'Youth Day' },
    { m: 7,  d: 9,              name: "National Women's Day" },
    { m: 8,  d: 24,             name: 'Heritage Day' },
    { m: 11, d: 16,             name: 'Day of Reconciliation' },
    { m: 11, d: 25,             name: 'Christmas Day' },
    { m: 11, d: 26,             name: 'Day of Goodwill' },
  ].sort((a, b) => a.m - b.m || a.d - b.d);
}

const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const DAYS   = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

type CalEvent = { type: 'assignment' | 'announcement' | 'holiday'; label: string };

const LearnerCalendar = () => {
  const today = new Date();
  const [year,  setYear]  = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());
  const { user } = useAuth();
  const { data: announcements } = useAnnouncements();
  const [studentGrade, setStudentGrade] = useState<string | undefined>();

  useEffect(() => {
    if (!user?.email) return;
    supabase.from('students').select('grade').eq('email', user.email).maybeSingle()
      .then(({ data }) => { if (data?.grade) setStudentGrade(data.grade); });
  }, [user?.email]);

  const { data: assignments, loading: assLoading } = useAssignments(undefined, studentGrade);

  const daysInMonth = getDaysInMonth(year, month);
  const firstDay    = getFirstDay(year, month);
  const holidays    = getSAHolidays(year);

  const eventsByDay = new Map<number, CalEvent[]>();
  const push = (day: number, ev: CalEvent) => {
    if (!eventsByDay.has(day)) eventsByDay.set(day, []);
    eventsByDay.get(day)!.push(ev);
  };

  holidays.filter(h => h.m === month).forEach(h =>
    push(h.d, { type: 'holiday', label: h.name })
  );
  assignments.forEach(a => {
    if (!a.dueDate) return;
    const d = new Date(a.dueDate);
    if (!isNaN(d.getTime()) && d.getFullYear() === year && d.getMonth() === month)
      push(d.getDate(), { type: 'assignment', label: a.title });
  });
  announcements.forEach(a => {
    if (!a.date) return;
    const d = new Date(a.date);
    if (!isNaN(d.getTime()) && d.getFullYear() === year && d.getMonth() === month)
      push(d.getDate(), { type: 'announcement', label: a.title });
  });

  const prevMonth = () => { if (month === 0) { setMonth(11); setYear(y => y - 1); } else setMonth(m => m - 1); };
  const nextMonth = () => { if (month === 11) { setMonth(0); setYear(y => y + 1); } else setMonth(m => m + 1); };
  const isToday   = (day: number) => day === today.getDate() && month === today.getMonth() && year === today.getFullYear();

  const upcoming = assignments
    .filter(a => {
      if (!a.dueDate) return false;
      const d = new Date(a.dueDate);
      if (isNaN(d.getTime())) return false;
      const diff = d.getTime() - today.getTime();
      return diff >= 0 && diff <= 30 * 24 * 60 * 60 * 1000;
    })
    .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime());

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-lg font-bold text-foreground">Calendar</h1>
          <p className="text-[13px] text-muted-foreground mt-0.5">Assignment due dates, public holidays &amp; announcements</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-5">

          <div className="lumina-card p-5">
            <div className="flex items-center justify-between mb-4">
              <button onClick={prevMonth} className="lumina-btn-ghost text-sm px-3 py-1.5 flex items-center gap-1">
                <ChevronLeft size={15} /> Prev
              </button>
              <h2 className="text-base font-semibold text-foreground">{MONTHS[month]} {year}</h2>
              <button onClick={nextMonth} className="lumina-btn-ghost text-sm px-3 py-1.5 flex items-center gap-1">
                Next <ChevronRight size={15} />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-px bg-border/30 rounded-lg overflow-hidden border border-border/50">
              {DAYS.map(d => (
                <div key={d} className="bg-muted/30 py-2 text-center text-[11px] font-semibold text-muted-foreground">{d}</div>
              ))}
              {Array.from({ length: firstDay }).map((_, i) => (
                <div key={`e-${i}`} className="bg-background min-h-[72px] p-1" />
              ))}
              {Array.from({ length: daysInMonth }).map((_, i) => {
                const day = i + 1;
                const evs = eventsByDay.get(day);
                const isHol = evs?.some(e => e.type === 'holiday');
                return (
                  <div
                    key={day}
                    className={`bg-background min-h-[72px] p-1 transition-colors hover:bg-muted/20
                      ${isToday(day) ? 'ring-2 ring-inset ring-primary/50 bg-primary/[0.03]' : ''}
                      ${isHol && !isToday(day) ? 'bg-rose-500/[0.03]' : ''}`}
                  >
                    <span className={`text-xs font-medium leading-none
                      ${isToday(day) ? 'text-primary font-bold' : isHol ? 'text-rose-600' : 'text-foreground'}`}>
                      {day}
                    </span>
                    {evs && (
                      <div className="mt-0.5 space-y-0.5">
                        {evs.slice(0, 3).map((ev, idx) => (
                          <div key={idx} title={ev.label}
                            className={`text-[9px] truncate px-1 py-0.5 rounded leading-tight
                              ${ev.type === 'holiday'
                                ? 'bg-rose-500/10 text-rose-700 dark:text-rose-400'
                                : ev.type === 'assignment'
                                ? 'bg-amber-500/10 text-amber-700 dark:text-amber-400'
                                : 'bg-blue-500/10 text-blue-700 dark:text-blue-400'}`}>
                            {ev.label}
                          </div>
                        ))}
                        {evs.length > 3 && <span className="text-[9px] text-muted-foreground">+{evs.length - 3}</span>}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-4 mt-3">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground"><Flag size={11} className="text-rose-500" /><span>Public Holiday</span></div>
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground"><ClipboardList size={11} className="text-amber-600" /><span>Assignment Due</span></div>
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground"><Megaphone size={11} className="text-blue-600" /><span>Announcement</span></div>
            </div>
          </div>

          <div className="space-y-4">
            <div className="lumina-card p-4">
              <h3 className="text-sm font-semibold text-foreground flex items-center gap-2 mb-3">
                <ClipboardList size={14} className="text-amber-600" />
                Due in Next 30 Days
                {assLoading && <Loader2 size={12} className="animate-spin text-muted-foreground ml-auto" />}
              </h3>
              {!assLoading && upcoming.length === 0 ? (
                <p className="text-xs text-muted-foreground">No assignments due soon.</p>
              ) : (
                <div className="space-y-2">
                  {upcoming.map(a => {
                    const d = new Date(a.dueDate);
                    const daysLeft = Math.ceil((d.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
                    return (
                      <div key={a.id} className="flex items-start gap-2 p-2 rounded-lg bg-muted/30 hover:bg-muted/50 transition-colors">
                        <div className={`mt-1 w-1.5 h-1.5 rounded-full shrink-0 ${daysLeft <= 3 ? 'bg-red-500' : daysLeft <= 7 ? 'bg-amber-500' : 'bg-emerald-500'}`} />
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-foreground truncate">{a.title}</p>
                          <p className="text-[10px] text-muted-foreground">{a.course} &middot; {d.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short' })}</p>
                        </div>
                        <span className={`ml-auto text-[10px] font-semibold shrink-0 ${daysLeft <= 3 ? 'text-red-500' : daysLeft <= 7 ? 'text-amber-600' : 'text-muted-foreground'}`}>
                          {daysLeft === 0 ? 'Today' : daysLeft === 1 ? '1 day' : `${daysLeft}d`}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="lumina-card p-4">
              <h3 className="text-sm font-semibold text-foreground flex items-center gap-2 mb-3">
                <Flag size={14} className="text-rose-500" />
                SA Holidays — {MONTHS[month]}
              </h3>
              {holidays.filter(h => h.m === month).length === 0 ? (
                <p className="text-xs text-muted-foreground">No public holidays this month.</p>
              ) : (
                <div className="space-y-1.5">
                  {holidays.filter(h => h.m === month).map((h, idx) => (
                    <div key={idx} className="flex items-center justify-between text-xs py-1 border-b border-border/50 last:border-0">
                      <span className="text-foreground font-medium">{h.name}</span>
                      <span className="text-muted-foreground tabular-nums">{MONTHS[h.m].slice(0, 3)} {h.d}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

        </div>
      </div>
    </DashboardLayout>
  );
};

export default LearnerCalendar;
