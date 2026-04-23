import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { AnnouncementFeed } from '@/components/shared/AnnouncementFeed';

const ParentAnnouncements = () => {
  return (
    <DashboardLayout>
      <div className="max-w-2xl mx-auto">
        <AnnouncementFeed />
      </div>
    </DashboardLayout>
  );
};

export default ParentAnnouncements;
