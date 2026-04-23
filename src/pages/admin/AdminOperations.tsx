import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useState } from 'react';
import { ShieldAlert, Gavel, Trophy, CalendarOff, CreditCard, ClipboardList } from 'lucide-react';
import { SafetyReportsPanel } from './AdminAbuseReports';
import { DisciplinePanel } from './AdminDiscipline';
import { ExtracurricularPanel } from './AdminExtracurricular';
import { AbsenceRequestsPanel } from './AdminAbsenceRequests';
import { PaymentsPanel } from './AdminPayments';
import { IcassConfigPanel } from './AdminIcassConfig';

const TABS = [
  { key: 'safety-reports', label: 'Safety Reports', icon: ShieldAlert },
  { key: 'discipline', label: 'Discipline', icon: Gavel },
  { key: 'extracurricular', label: 'Extracurricular', icon: Trophy },
  { key: 'absence-requests', label: 'Absence Requests', icon: CalendarOff },
  { key: 'payments', label: 'Payments', icon: CreditCard },
  { key: 'icass', label: 'ICASS Config', icon: ClipboardList },
] as const;

type TabKey = (typeof TABS)[number]['key'];

const AdminOperations = () => {
  const [tab, setTab] = useState<TabKey>('safety-reports');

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
      {tab === 'safety-reports' && <SafetyReportsPanel />}
      {tab === 'discipline' && <DisciplinePanel />}
      {tab === 'extracurricular' && <ExtracurricularPanel />}
      {tab === 'absence-requests' && <AbsenceRequestsPanel />}
      {tab === 'payments' && <PaymentsPanel />}
      {tab === 'icass' && <IcassConfigPanel />}
    </DashboardLayout>
  );
};

export default AdminOperations;
