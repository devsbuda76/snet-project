import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useState } from 'react';
import { BookOpenCheck, ClipboardList, GitBranch, BookOpen } from 'lucide-react';
import { CapsTrackerPanel } from './AdminCapsTracker';
import { SbaManagerPanel } from './AdminSbaManager';
import { SubjectChoicePanel } from './AdminSubjectChoice';
import { ExamPrepPanel } from './AdminExamPrep';

const TABS = [
  { key: 'caps', label: 'CAPS Tracker', icon: BookOpenCheck },
  { key: 'sba', label: 'SBA Tasks', icon: ClipboardList },
  { key: 'subjects', label: 'Subject Choice', icon: GitBranch },
  { key: 'exam-prep', label: 'Exam Prep', icon: BookOpen },
] as const;

type TabKey = (typeof TABS)[number]['key'];

const AdminCurriculum = () => {
  const [tab, setTab] = useState<TabKey>('caps');

  return (
    <DashboardLayout>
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

      {tab === 'caps' && <CapsTrackerPanel />}
      {tab === 'sba' && <SbaManagerPanel />}
      {tab === 'subjects' && <SubjectChoicePanel />}
      {tab === 'exam-prep' && <ExamPrepPanel />}
    </DashboardLayout>
  );
};

export default AdminCurriculum;
