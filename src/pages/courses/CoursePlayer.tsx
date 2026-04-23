import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useCourses, useLessons } from '@/hooks/useAdminData';
import { useParams, useNavigate } from 'react-router-dom';
import { Play, CheckCircle2, FileText, BookOpen, Download, ArrowLeft, Clock, Lock, Loader2 } from 'lucide-react';
import { useState, useMemo } from 'react';

const CoursePlayer = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: courses, loading: coursesLoading } = useCourses();
  const { data: lessons, loading: lessonsLoading } = useLessons(id);
  const course = courses.find(c => c.id === id);
  const sortedLessons = useMemo(() => [...lessons].sort((a, b) => 0), [lessons]);
  const [activeLessonId, setActiveLessonId] = useState<string | null>(null);
  const activeLesson = sortedLessons.find(l => l.id === activeLessonId) || sortedLessons[0];
  const [notes, setNotes] = useState('');

  const loading = coursesLoading || lessonsLoading;
  if (loading) {
    return <DashboardLayout><div className="flex items-center justify-center h-64"><Loader2 className="animate-spin text-primary" size={32} /></div></DashboardLayout>;
  }
  if (!course) {
    return <DashboardLayout><div className="text-center py-12"><p className="text-muted-foreground">Course not found.</p><button onClick={() => navigate(-1)} className="lumina-btn-primary mt-4">Go back</button></div></DashboardLayout>;
  }

  const completedCount = sortedLessons.filter(l => l.completed).length;

  return (
    <DashboardLayout>
      <div className="space-y-4">
        <button onClick={() => navigate(-1)} className="lumina-btn-ghost text-sm px-0 hover:bg-transparent hover:text-primary">
          <ArrowLeft size={16} /> Back to courses
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main content */}
          <div className="lg:col-span-2 space-y-4">
            {/* Video area */}
            <div className="lumina-card overflow-hidden">
              <div className="aspect-video bg-foreground/5 flex items-center justify-center relative">
                <div className="absolute inset-0 bg-gradient-to-br from-primary/20 to-primary/5" />
                <button className="relative z-10 w-16 h-16 rounded-full bg-primary/90 flex items-center justify-center hover:bg-primary transition-colors shadow-lg">
                  <Play size={28} className="text-primary-foreground ml-1" />
                </button>
              </div>
              <div className="p-5">
                <span className="lumina-badge-blue">Grade {course.grade} CAPS</span>
                <h1 className="text-xl font-bold text-foreground mt-2">{activeLesson.title}</h1>
                <p className="text-sm text-muted-foreground mt-1">{course.title}</p>
                <div className="flex items-center gap-4 mt-3 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1"><Clock size={12} /> {activeLesson.duration}</span>
                  <span className="flex items-center gap-1"><BookOpen size={12} /> Lesson {activeLesson ? sortedLessons.indexOf(activeLesson) + 1 : 1} of {sortedLessons.length}</span>
                </div>
              </div>
            </div>

            {/* Notes */}
            <div className="lumina-card p-5">
              <h3 className="text-sm font-semibold text-foreground mb-2">Your Notes</h3>
              <textarea
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder="Take notes for this lesson..."
                className="lumina-input min-h-[100px] resize-y"
              />
            </div>

            {/* Resources */}
            <div className="lumina-card p-5">
              <h3 className="text-sm font-semibold text-foreground mb-3">Resources</h3>
              <div className="space-y-2">
                {['Lesson Slides.pdf', 'Practice Worksheet.pdf', 'Summary Notes.pdf'].map(r => (
                  <div key={r} className="flex items-center justify-between p-3 rounded-lg bg-muted/30 hover:bg-muted/50 transition-colors">
                    <div className="flex items-center gap-2">
                      <FileText size={16} className="text-primary" />
                      <span className="text-sm font-medium text-foreground">{r}</span>
                    </div>
                    <button className="text-primary hover:text-primary/80">
                      <Download size={16} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Lesson sidebar */}
          <div>
            <div className="lumina-card overflow-hidden sticky top-20">
              <div className="lumina-card-header flex items-center justify-between">
                <h3 className="text-sm font-semibold text-foreground">Course Content</h3>
                <span className="text-xs text-muted-foreground tabular-nums">{completedCount}/{sortedLessons.length}</span>
              </div>
              <div className="p-2">
                <div className="px-2 mb-2">
                  <div className="lumina-progress-track">
                    <div className="lumina-progress-bar" style={{ width: `${sortedLessons.length > 0 ? (completedCount / sortedLessons.length) * 100 : 0}%` }} />
                  </div>
                </div>
                {sortedLessons.map((lesson, i) => {
                  const isActive = activeLesson && lesson.id === activeLesson.id;
                  const isLocked = !lesson.completed && i > 0 && !sortedLessons[i - 1].completed;
                  return (
                    <button
                      key={lesson.id}
                      onClick={() => !isLocked && setActiveLessonId(lesson.id)}
                      disabled={isLocked}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-all text-sm ${
                        isActive ? 'bg-primary/5 text-primary' :
                        isLocked ? 'opacity-40 cursor-not-allowed' :
                        'hover:bg-muted/30 text-foreground'
                      }`}
                    >
                      {lesson.completed ? (
                        <CheckCircle2 size={16} className="text-emerald-500 shrink-0" />
                      ) : isLocked ? (
                        <Lock size={16} className="text-muted-foreground shrink-0" />
                      ) : lesson.type === 'quiz' ? (
                        <FileText size={16} className="shrink-0" />
                      ) : (
                        <Play size={16} className="shrink-0" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className={`text-sm font-medium truncate ${isActive ? 'text-primary' : ''}`}>{lesson.title}</p>
                        <p className="text-[11px] text-muted-foreground">{lesson.duration}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default CoursePlayer;
