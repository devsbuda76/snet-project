import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useState } from 'react';
import { CalendarDays, ClipboardList, FileText, TrendingUp, Award } from 'lucide-react';
import { AttendancePanel } from './AdminAttendance';
import { CourseworkPanel } from './AdminAssignments';
import { QuizzesPanel } from './AdminQuizzes';
import { MarksPanel } from './AdminMarks';
import { ReportCardsPanel } from './AdminReportCards';

const TABS = [
  { key: 'attendance', label: 'Attendance', icon: CalendarDays },
  { key: 'coursework', label: 'Coursework', icon: ClipboardList },
  { key: 'quizzes', label: 'Quizzes', icon: FileText },
  { key: 'marks', label: 'Marks', icon: TrendingUp },
  { key: 'report-cards', label: 'Report Cards', icon: Award },
] as const;

type TabKey = (typeof TABS)[number]['key'];

const AdminAcademics = () => {
  const [tab, setTab] = useState<TabKey>('attendance');

  return (
    <DashboardLayout>
      {/* Tab bar */}
      <div className="flex items-center gap-1 border-b border-border/60 mb-6 -mt-1 overflow-x-auto">
        {TABS.map(t => {
          const Icon = t.icon;
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                active
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border'
              }`}
            >
              <Icon size={16} />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Tab content */}
      {tab === 'attendance' && <AttendancePanel />}
      {tab === 'coursework' && <CourseworkPanel />}
      {tab === 'quizzes' && <QuizzesPanel />}
      {tab === 'marks' && <MarksPanel />}
      {tab === 'report-cards' && <ReportCardsPanel />}
    </DashboardLayout>
  );
};

export default AdminAcademics;
