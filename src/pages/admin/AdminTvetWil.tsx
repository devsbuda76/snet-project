import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useState } from 'react';
import { GraduationCap, Briefcase } from 'lucide-react';
import { TvetTrackerPanel } from './AdminTvetTracker';
import { WilLogbookPanel } from './AdminWilLogbook';

const TABS = [
  { key: 'programmes', label: 'TVET Programmes', icon: GraduationCap },
  { key: 'wil', label: 'WIL Logbook', icon: Briefcase },
] as const;

type TabKey = (typeof TABS)[number]['key'];

const AdminTvetWil = () => {
  const [tab, setTab] = useState<TabKey>('programmes');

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

      {tab === 'programmes' && <TvetTrackerPanel />}
      {tab === 'wil' && <WilLogbookPanel />}
    </DashboardLayout>
  );
};

export default AdminTvetWil;
