import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useState } from 'react';
import { Megaphone, MessageSquare, MessageCircle, MessageSquarePlus, Shield } from 'lucide-react';
import { AnnouncementsPanel } from './AdminAnnouncements';
import { MessagesPanel } from './AdminMessages';
import { WhatsAppPanel } from './AdminWhatsApp';
import { FeedbackPanel } from './AdminFeedback';
import { SocialFeedPanel } from './AdminSocialFeed';

const TABS = [
  { key: 'announcements', label: 'Announcements', icon: Megaphone },
  { key: 'messages', label: 'Messages', icon: MessageSquare },
  { key: 'whatsapp', label: 'WhatsApp', icon: MessageCircle },
  { key: 'feedback', label: 'Feedback', icon: MessageSquarePlus },
  { key: 'social', label: 'Social Feed', icon: Shield },
] as const;

type TabKey = (typeof TABS)[number]['key'];

const AdminCommunications = () => {
  const [tab, setTab] = useState<TabKey>('messages');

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
      {tab === 'announcements' && <AnnouncementsPanel />}
      {tab === 'messages' && <MessagesPanel />}
      {tab === 'whatsapp' && <WhatsAppPanel />}
      {tab === 'feedback' && <FeedbackPanel />}
      {tab === 'social' && <SocialFeedPanel />}
    </DashboardLayout>
  );
};

export default AdminCommunications;
