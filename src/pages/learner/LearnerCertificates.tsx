import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useAuth } from '@/contexts/AuthContext';
import { useCourses } from '@/hooks/useAdminData';
import { Award, Download, BookOpen } from 'lucide-react';

const LearnerCertificates = () => {
  const { user } = useAuth();
  const { data: courses } = useCourses();

  // Certificates are earned for courses with 100% progress
  const completedCourses = courses.filter(c => c.enrolled && c.progress >= 100);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-lg font-bold text-foreground">My Certificates</h1>
          <p className="text-[13px] text-muted-foreground mt-0.5">Certificates earned from completed courses</p>
        </div>

        {completedCourses.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {completedCourses.map(course => (
              <div key={course.id} className="lumina-card p-5 text-center space-y-3">
                <div className="w-16 h-16 rounded-full bg-emerald-500/10 flex items-center justify-center mx-auto">
                  <Award size={28} className="text-emerald-600" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-foreground">{course.title}</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">{course.subject} · Grade {course.grade}</p>
                </div>
                <p className="text-xs text-muted-foreground">Completed all {course.totalLessons} lessons</p>
                <button className="lumina-btn-primary text-xs w-full justify-center">
                  <Download size={14} /> Download Certificate
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="lumina-card p-12 text-center">
            <div className="w-20 h-20 rounded-full bg-muted/50 flex items-center justify-center mx-auto mb-4">
              <Award size={36} className="text-muted-foreground/40" />
            </div>
            <h2 className="text-lg font-semibold text-foreground">No certificates yet</h2>
            <p className="text-sm text-muted-foreground mt-1 max-w-sm mx-auto">
              Complete all lessons in a course to earn your certificate. Keep going — you're making great progress!
            </p>
            <div className="mt-4 flex items-center justify-center gap-2 text-xs text-muted-foreground">
              <BookOpen size={14} />
              <span>{courses.filter(c => c.enrolled).length} course{courses.filter(c => c.enrolled).length !== 1 ? 's' : ''} in progress</span>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default LearnerCertificates;
