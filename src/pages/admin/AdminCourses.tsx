import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { StatCard } from '@/components/shared/StatCard';
import { FormModal, DeleteDialog, type FormField } from '@/components/shared/FormModal';
import { useCourses } from '@/hooks/useAdminData';
import { insertRow, updateRow, deleteRow } from '@/lib/crud';
import { useAuth } from '@/contexts/AuthContext';
import { useI18n } from '@/contexts/I18nContext';
import { BookOpen, Users, TrendingUp, Layers, Plus, Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { Course } from '@/types';

const subjectOptions = ['Mathematics', 'Physical Sciences', 'Life Sciences', 'English', 'Afrikaans', 'History', 'Geography', 'Accounting', 'Business Studies', 'Information Technology']
  .map(s => ({ label: s, value: s }));



const emptyCourse = { title: '', subject: '', grade: '', description: '', total_lessons: 1, completed_lessons: 0 };

const AdminCourses = () => {
  const { school } = useAuth();
  const { t } = useI18n();
  const { data: courses, loading, refetch } = useCourses();

  const courseFields: FormField[] = [
    { key: 'title', label: t('courses.courseTitle', 'Course Title'), required: true, placeholder: 'e.g. Algebra Fundamentals' },
    { key: 'subject', label: t('courses.subject', 'Subject'), type: 'select', required: true, options: subjectOptions },
    { key: 'grade', label: t('courses.grade', 'Grade'), type: 'select', required: true, options: [
      { label: 'Grade R', value: 'R' },
      ...Array.from({ length: 7 }, (_, i) => ({ label: `Grade ${i + 1}`, value: String(i + 1) })),
      ...Array.from({ length: 5 }, (_, i) => ({ label: `Grade ${i + 8}`, value: String(i + 8) })),
      ...['N1','N2','N3','N4','N5','N6'].map(g => ({ label: g, value: g })),
      ...['NCV L2','NCV L3','NCV L4'].map(g => ({ label: g, value: g })),
    ] },
    { key: 'description', label: t('courses.description', 'Description'), type: 'textarea', placeholder: 'Brief course description...' },
    { key: 'total_lessons', label: t('courses.totalLessons', 'Total Lessons'), type: 'number', required: true, min: 1 },
    { key: 'completed_lessons', label: t('courses.completedLessons', 'Completed Lessons'), type: 'number', min: 0 },
  ];
  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('');
  const [gradeFilter, setGradeFilter] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formInit, setFormInit] = useState<Record<string, unknown>>(emptyCourse);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const openAdd = () => { setEditingId(null); setFormInit(emptyCourse); setFormOpen(true); };
  const openEdit = (c: Course) => {
    setEditingId(c.id);
    setFormInit({ title: c.title, subject: c.subject, grade: c.grade, description: c.description, total_lessons: c.totalLessons, completed_lessons: c.completedLessons });
    setFormOpen(true);
  };
  const openDelete = (id: string) => { setDeletingId(id); setDeleteOpen(true); };

  const handleSubmit = async (data: Record<string, unknown>) => {
    const row = {
      ...data,
      grade: String(data.grade),
      total_lessons: Number(data.total_lessons),
      completed_lessons: Number(data.completed_lessons),
      progress: Number(data.total_lessons) > 0 ? Math.round((Number(data.completed_lessons) / Number(data.total_lessons)) * 100) : 0,
    };
    if (editingId) await updateRow('courses', editingId, row);
    else await insertRow('courses', row, school?.id);
    await refetch();
  };
  const handleDelete = async () => {
    if (deletingId) await deleteRow('courses', deletingId);
    await refetch();
  };

  const filtered = courses.filter(c => {
    const matchesSearch = c.title.toLowerCase().includes(search.toLowerCase());
    const matchesSubject = !subjectFilter || c.subject === subjectFilter;
    const matchesGrade = !gradeFilter || c.grade === gradeFilter;
    return matchesSearch && matchesSubject && matchesGrade;
  });

  const enrolled = courses.filter(c => c.enrolled).length;
  const avgProgress = Math.round(courses.filter(c => c.enrolled).reduce((sum, c) => sum + c.progress, 0) / (enrolled || 1));
  const uniqueSubjects = new Set(courses.map(c => c.subject)).size;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold text-foreground">{t('courses.title', 'Course Management')}</h1>
            <p className="text-[13px] text-muted-foreground mt-0.5">{t('courses.subtitle', 'CAPS-aligned curriculum courses')}</p>
          </div>
          <button onClick={openAdd} className="lumina-btn-primary">
            <Plus size={16} /> {t('courses.addCourse', 'Add Course')}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title={t('courses.totalCourses', 'Total Courses')} value={courses.length} icon={BookOpen} />
          <StatCard title={t('courses.activeEnrolments', 'Active Enrolments')} value={enrolled} icon={Users} />
          <StatCard title={t('courses.avgProgress', 'Avg Progress')} value={`${avgProgress}%`} icon={TrendingUp} />
          <StatCard title={t('courses.subjects', 'Subjects')} value={uniqueSubjects} icon={Layers} />
        </div>

        <div className="flex flex-wrap gap-3">
          <input
            type="text"
            placeholder={t('courses.searchPlaceholder', 'Search courses...')}
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="lumina-input max-w-sm text-sm py-1.5"
          />
          <select value={subjectFilter} onChange={e => setSubjectFilter(e.target.value)} className="lumina-input max-w-[180px] text-sm py-1.5">
            <option value="">{t('courses.allSubjects', 'All Subjects')}</option>
            {subjectOptions.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
          <select value={gradeFilter} onChange={e => setGradeFilter(e.target.value)} className="lumina-input max-w-[160px] text-sm py-1.5">
            <option value="">{t('courses.allGrades', 'All Grades')}</option>
            <optgroup label={t('grades.primarySchool', 'Primary School')}>
              {['R','1','2','3','4','5','6','7'].map(g => <option key={g} value={g}>Grade {g}</option>)}
            </optgroup>
            <optgroup label={t('grades.highSchool', 'High School')}>
              {['8','9','10','11','12'].map(g => <option key={g} value={g}>Grade {g}</option>)}
            </optgroup>
            <optgroup label={t('grades.tvetNated', 'TVET NATED')}>
              {['N1','N2','N3','N4','N5','N6'].map(g => <option key={g} value={g}>{g}</option>)}
            </optgroup>
            <optgroup label={t('grades.tvetNcv', 'TVET NCV')}>
              {['NCV L2','NCV L3','NCV L4'].map(g => <option key={g} value={g}>{g}</option>)}
            </optgroup>
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map(course => (
            <div key={course.id} className="lumina-card p-4 space-y-3">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-semibold text-foreground text-sm">{course.title}</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">{course.subject} · Grade {course.grade}</p>
                </div>
                <div className="flex items-center gap-0.5">
                  <button onClick={() => openEdit(course)} className="p-1.5 rounded-md hover:bg-muted/50 text-muted-foreground hover:text-foreground transition-colors" title="Edit">
                    <Pencil size={13} />
                  </button>
                  <button onClick={() => openDelete(course.id)} className="p-1.5 rounded-md hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors" title="Delete">
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
              {course.description && (
                <p className="text-xs text-muted-foreground line-clamp-2">{course.description}</p>
              )}
              <div>
                <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
                  <span>{course.completedLessons}/{course.totalLessons} lessons</span>
                  <span className="font-medium">{course.progress}%</span>
                </div>
                <div className="lumina-progress-track">
                  <div className="lumina-progress-bar" style={{ width: `${course.progress}%` }} />
                </div>
              </div>
            </div>
          ))}
          {filtered.length === 0 && (
            <div className="col-span-full text-center py-12 text-muted-foreground">
              {t('courses.noCoursesFound', 'No courses found matching your filters.')}
            </div>
          )}
        </div>
      </div>

      <FormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? t('courses.editCourse', 'Edit Course') : t('courses.addCourse', 'Add Course')}
        description={editingId ? t('courses.editDesc', 'Update course information.') : t('courses.addDesc', 'Add a new CAPS-aligned course.')}
        fields={courseFields}
        initial={formInit}
        onSubmit={handleSubmit}
      />
      <DeleteDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        title={t('courses.deleteCourse', 'Delete course?')}
        description={t('courses.deleteDesc', 'This course and all associated data will be permanently removed.')}
      />
    </DashboardLayout>
  );
};

export default AdminCourses;
