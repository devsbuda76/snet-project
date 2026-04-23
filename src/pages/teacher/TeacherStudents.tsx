import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { DataTable } from '@/components/shared/DataTable';
import { StatCard } from '@/components/shared/StatCard';
import { useStudents } from '@/hooks/useAdminData';
import { Users, UserCheck, GraduationCap, TrendingUp } from 'lucide-react';
import { useState, useMemo } from 'react';
import type { Student } from '@/types';

const TeacherStudents = () => {
  const { data: students, loading } = useStudents();
  const [search, setSearch] = useState('');
  const [gradeFilter, setGradeFilter] = useState('');

  const grades = useMemo(() => {
    const g = new Set(students.map(s => s.grade).filter(Boolean));
    return Array.from(g).sort((a, b) => {
      const numA = parseInt(a), numB = parseInt(b);
      if (!isNaN(numA) && !isNaN(numB)) return numA - numB;
      return a.localeCompare(b);
    });
  }, [students]);

  const filtered = students.filter(s => {
    const matchSearch = !search ||
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      s.email.toLowerCase().includes(search.toLowerCase()) ||
      s.grade.toLowerCase().includes(search.toLowerCase());
    const matchGrade = !gradeFilter || s.grade === gradeFilter;
    return matchSearch && matchGrade;
  });

  const active = students.filter(s => s.status === 'active').length;
  const avgAttendance = students.length ? Math.round(students.reduce((sum, s) => sum + s.attendance, 0) / students.length) : 0;
  const avgGrade = students.length ? Math.round(students.reduce((sum, s) => sum + s.averageGrade, 0) / students.length) : 0;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-lg font-bold text-foreground">My Students</h1>
          <p className="text-[13px] text-muted-foreground mt-0.5">View students in your school</p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <StatCard title="Total Students" value={students.length} icon={Users} />
          <StatCard title="Active" value={active} icon={UserCheck} changeType="positive" />
          <StatCard title="Avg Attendance" value={`${avgAttendance}%`} icon={GraduationCap} changeType={avgAttendance >= 70 ? 'positive' : 'negative'} />
          <StatCard title="Avg Grade" value={`${avgGrade}%`} icon={TrendingUp} changeType={avgGrade >= 50 ? 'positive' : 'negative'} />
        </div>

        <div className="flex gap-3 items-center">
          <select
            value={gradeFilter}
            onChange={e => setGradeFilter(e.target.value)}
            className="lumina-input w-40"
          >
            <option value="">All Grades</option>
            {grades.map(g => <option key={g} value={g}>Grade {g}</option>)}
          </select>
        </div>

        <DataTable
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search by name, email, or grade..."
          columns={[
            { key: 'name', header: 'Name' },
            { key: 'grade', header: 'Grade', render: (s: Student) => <span className="font-medium">Grade {s.grade}</span> },
            { key: 'email', header: 'Email', render: (s: Student) => <span className="text-muted-foreground text-sm">{s.email}</span> },
            { key: 'attendance', header: 'Attendance', render: (s: Student) => (
              <span className={`font-medium ${s.attendance >= 80 ? 'text-emerald-600' : s.attendance >= 60 ? 'text-amber-600' : 'text-red-600'}`}>
                {s.attendance}%
              </span>
            )},
            { key: 'averageGrade', header: 'Avg Grade', render: (s: Student) => (
              <span className={`font-medium ${s.averageGrade >= 70 ? 'text-emerald-600' : s.averageGrade >= 50 ? 'text-amber-600' : 'text-red-600'}`}>
                {s.averageGrade}%
              </span>
            )},
            { key: 'status', header: 'Status', render: (s: Student) => (
              <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                s.status === 'active' ? 'bg-emerald-100 text-emerald-700' :
                s.status === 'suspended' ? 'bg-red-100 text-red-700' : 'bg-gray-100 text-gray-700'
              }`}>{s.status}</span>
            )},
          ]}
          data={filtered}
        />
      </div>
    </DashboardLayout>
  );
};

export default TeacherStudents;
