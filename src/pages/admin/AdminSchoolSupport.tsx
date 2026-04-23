import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useState } from 'react';
import { UtensilsCrossed, Bus, Wallet, Compass } from 'lucide-react';
import { FeedingSchemePanel } from './AdminFeedingScheme';
import { TransportPanel } from './AdminTransport';
import { BursaryManagerPanel } from './AdminBursaryManager';
import { CareerGuidancePanel } from './AdminCareerGuidance';

const TABS = [
  { key: 'feeding', label: 'Feeding Scheme', icon: UtensilsCrossed },
  { key: 'transport', label: 'Transport', icon: Bus },
  { key: 'bursaries', label: 'Bursaries', icon: Wallet },
  { key: 'careers', label: 'Career Guidance', icon: Compass },
] as const;

type TabKey = (typeof TABS)[number]['key'];

const AdminSchoolSupport = () => {
  const [tab, setTab] = useState<TabKey>('feeding');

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

      {tab === 'feeding' && <FeedingSchemePanel />}
      {tab === 'transport' && <TransportPanel />}
      {tab === 'bursaries' && <BursaryManagerPanel />}
      {tab === 'careers' && <CareerGuidancePanel />}
    </DashboardLayout>
  );
};

export default AdminSchoolSupport;
