import { User, Course, Student, Teacher, Announcement, Assignment, Lesson, Payment, Notification, QuizQuestion } from '@/types';

export const mockUser: Record<string, User> = {
  admin: { id: '1', name: 'Sarah van der Merwe', email: 'admin@snet.co.za', role: 'admin', school: 'Snet Academy' },
  parent: { id: '2', name: 'Thabo Mokoena', email: 'parent@snet.co.za', role: 'parent' },
  learner: { id: '3', name: 'Amara Ndlovu', email: 'learner@snet.co.za', role: 'learner', grade: 11 },
};

export const mockCourses: Course[] = [
  { id: '1', title: 'Mathematics: Algebra & Functions', subject: 'Mathematics', grade: '11', progress: 68, totalLessons: 24, completedLessons: 16, thumbnail: '', description: 'Master algebraic expressions, equations, and functions aligned with CAPS Grade 11.', enrolled: true },
  { id: '2', title: 'Physical Sciences: Mechanics', subject: 'Physical Sciences', grade: '11', progress: 45, totalLessons: 20, completedLessons: 9, thumbnail: '', description: 'Explore Newtonian mechanics, forces, and motion.', enrolled: true },
  { id: '3', title: 'Life Sciences: Biodiversity', subject: 'Life Sciences', grade: '11', progress: 82, totalLessons: 18, completedLessons: 15, thumbnail: '', description: 'Study classification, biodiversity, and ecosystems.', enrolled: true },
  { id: '4', title: 'English Home Language', subject: 'English', grade: '11', progress: 30, totalLessons: 22, completedLessons: 7, thumbnail: '', description: 'Develop reading, writing, and critical analysis skills.', enrolled: true },
  { id: '5', title: 'Geography: Climate & Weather', subject: 'Geography', grade: '10', progress: 0, totalLessons: 16, completedLessons: 0, thumbnail: '', description: 'Understand climate patterns and geomorphology.', enrolled: false },
  { id: '6', title: 'History: The Cold War', subject: 'History', grade: '12', progress: 0, totalLessons: 14, completedLessons: 0, thumbnail: '', description: 'Explore the ideological conflict that shaped the 20th century.', enrolled: false },
  { id: '7', title: 'Accounting: Financial Statements', subject: 'Accounting', grade: '12', progress: 0, totalLessons: 20, completedLessons: 0, thumbnail: '', description: 'Learn to prepare and interpret financial statements.', enrolled: false },
  { id: '8', title: 'Information Technology', subject: 'IT', grade: '11', progress: 15, totalLessons: 28, completedLessons: 4, thumbnail: '', description: 'Programming fundamentals with Delphi and databases.', enrolled: true },
];

export const mockStudents: Student[] = [
  { id: '1', name: 'Amara Ndlovu', grade: '11', status: 'active', lastLogin: '2 hours ago', email: 'amara@snet.co.za', attendance: 95, averageGrade: 78 },
  { id: '2', name: 'Sipho Dlamini', grade: '10', status: 'active', lastLogin: '1 day ago', email: 'sipho@snet.co.za', attendance: 88, averageGrade: 65 },
  { id: '3', name: 'Lerato Maseko', grade: '12', status: 'active', lastLogin: '3 hours ago', email: 'lerato@snet.co.za', attendance: 97, averageGrade: 85 },
  { id: '4', name: 'Johan Botha', grade: '11', status: 'suspended', lastLogin: '2 weeks ago', email: 'johan@snet.co.za', attendance: 62, averageGrade: 45 },
  { id: '5', name: 'Naledi Khumalo', grade: '9', status: 'active', lastLogin: '5 hours ago', email: 'naledi@snet.co.za', attendance: 91, averageGrade: 72 },
  { id: '6', name: 'Pieter van Zyl', grade: '10', status: 'active', lastLogin: '1 hour ago', email: 'pieter@snet.co.za', attendance: 93, averageGrade: 81 },
  { id: '7', name: 'Zanele Mthembu', grade: '12', status: 'inactive', lastLogin: '1 month ago', email: 'zanele@snet.co.za', attendance: 55, averageGrade: 38 },
  { id: '8', name: 'Themba Nkosi', grade: '11', status: 'active', lastLogin: '30 mins ago', email: 'themba@snet.co.za', attendance: 96, averageGrade: 74 },
];

export const mockTeachers: Teacher[] = [
  { id: '1', name: 'Dr. Fatima Patel', subject: 'Mathematics', email: 'fatima@snet.co.za', status: 'active', classes: 4 },
  { id: '2', name: 'Mr. David Okonkwo', subject: 'Physical Sciences', email: 'david@snet.co.za', status: 'active', classes: 3 },
  { id: '3', name: 'Ms. Lindiwe Zulu', subject: 'Life Sciences', email: 'lindiwe@snet.co.za', status: 'active', classes: 5 },
  { id: '4', name: 'Mr. Jacques du Plessis', subject: 'English', email: 'jacques@snet.co.za', status: 'active', classes: 4 },
  { id: '5', name: 'Mrs. Priya Naidoo', subject: 'Accounting', email: 'priya@snet.co.za', status: 'inactive', classes: 0 },
];

export const mockAnnouncements: Announcement[] = [
  { id: '1', title: 'Mid-Year Examinations Schedule', content: 'The mid-year examination timetable has been published. Please check your dashboards.', date: '2026-03-15', author: 'Admin Office', priority: 'high' },
  { id: '2', title: 'Parent-Teacher Conference', content: 'Parent-teacher meetings scheduled for 25 March. Book your slot online.', date: '2026-03-14', author: 'Principal', priority: 'medium' },
  { id: '3', title: 'Science Fair Registration Open', content: 'Register your projects for the annual science fair by 30 March.', date: '2026-03-12', author: 'Science Department', priority: 'low' },
  { id: '4', title: 'Holiday Programme Available', content: 'Enrichment classes during the April holiday. Limited spots available.', date: '2026-03-10', author: 'Admin Office', priority: 'medium' },
];

export const mockAssignments: Assignment[] = [
  { id: '1', title: 'Algebraic Functions Worksheet', course: 'Mathematics', dueDate: '2026-03-20', status: 'pending' },
  { id: '2', title: 'Newton\'s Laws Lab Report', course: 'Physical Sciences', dueDate: '2026-03-18', status: 'submitted' },
  { id: '3', title: 'Essay: Biodiversity in SA', course: 'Life Sciences', dueDate: '2026-03-15', status: 'graded', grade: 82 },
  { id: '4', title: 'Poetry Analysis', course: 'English', dueDate: '2026-03-22', status: 'pending' },
  { id: '5', title: 'Database Design Project', course: 'IT', dueDate: '2026-03-25', status: 'pending' },
];

export const mockLessons: Lesson[] = [
  { id: '1', title: 'Introduction to Functions', duration: '12:30', completed: true, type: 'video' },
  { id: '2', title: 'Linear Functions', duration: '18:45', completed: true, type: 'video' },
  { id: '3', title: 'Quadratic Functions', duration: '22:10', completed: true, type: 'video' },
  { id: '4', title: 'Practice: Quadratics', duration: '15 min', completed: true, type: 'quiz' },
  { id: '5', title: 'Exponential Functions', duration: '20:00', completed: false, type: 'video' },
  { id: '6', title: 'Exponential Growth & Decay', duration: '8 min', completed: false, type: 'reading' },
  { id: '7', title: 'Hyperbolic Functions', duration: '19:30', completed: false, type: 'video' },
  { id: '8', title: 'Module Assessment', duration: '30 min', completed: false, type: 'quiz' },
];

export const mockPayments: Payment[] = [
  { id: '1', description: 'Term 1 School Fees', amount: 12500, date: '2026-01-15', status: 'paid' },
  { id: '2', description: 'Term 2 School Fees', amount: 12500, date: '2026-04-01', status: 'pending' },
  { id: '3', description: 'Textbook Bundle', amount: 2800, date: '2026-01-20', status: 'paid' },
  { id: '4', description: 'Sports Levy', amount: 750, date: '2026-02-01', status: 'overdue' },
  { id: '5', description: 'IT Lab Fee', amount: 500, date: '2026-02-15', status: 'paid' },
];

export const mockNotifications: Notification[] = [
  { id: '1', title: 'Assignment Due', message: 'Algebraic Functions Worksheet due in 2 days', time: '2 hours ago', read: false, type: 'warning' },
  { id: '2', title: 'Grade Posted', message: 'You received 82% on Biodiversity Essay', time: '5 hours ago', read: false, type: 'success' },
  { id: '3', title: 'New Announcement', message: 'Mid-Year Examinations Schedule posted', time: '1 day ago', read: true, type: 'info' },
  { id: '4', title: 'Course Update', message: 'New lesson added to Mathematics', time: '2 days ago', read: true, type: 'info' },
];

export const mockQuizQuestions: QuizQuestion[] = [
  { id: '1', question: 'What is the vertex form of a quadratic function?', options: ['y = ax² + bx + c', 'y = a(x - h)² + k', 'y = mx + b', 'y = a/x + q'], correctAnswer: 1 },
  { id: '2', question: 'If f(x) = 2x² - 8x + 6, what is the axis of symmetry?', options: ['x = 1', 'x = 2', 'x = 3', 'x = 4'], correctAnswer: 1 },
  { id: '3', question: 'Which transformation shifts a parabola 3 units to the right?', options: ['y = x² + 3', 'y = (x + 3)²', 'y = (x - 3)²', 'y = 3x²'], correctAnswer: 2 },
  { id: '4', question: 'The discriminant of a quadratic equation determines:', options: ['The y-intercept', 'The nature of the roots', 'The axis of symmetry', 'The gradient'], correctAnswer: 1 },
  { id: '5', question: 'If f(x) = -x² + 4, the range is:', options: ['y ≤ 4', 'y ≥ 4', 'y ≤ -4', 'all real numbers'], correctAnswer: 0 },
];

export const subjects = ['Mathematics', 'Physical Sciences', 'Life Sciences', 'English', 'Geography', 'History', 'Accounting', 'IT', 'Business Studies', 'Economics'];
export const grades = ['R','1','2','3','4','5','6','7','8','9','10','11','12'];
export const allGrades = ['R','1','2','3','4','5','6','7','8','9','10','11','12','N1','N2','N3','N4','N5','N6','NCV L2','NCV L3','NCV L4'];
