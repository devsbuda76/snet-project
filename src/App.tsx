import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, Navigate } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import LandingPage from "./pages/LandingPage";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import ApplicationForm from "./pages/ApplicationForm";
import ApplicationTracker from "./pages/ApplicationTracker";
import ResearchCentre from "./pages/courses/CourseListing";
import ClassroomPage from "./pages/courses/ClassroomPage";
import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminStudents from "./pages/admin/AdminStudents";
import AdminTeachers from "./pages/admin/AdminTeachers";
import AdminReports from "./pages/admin/AdminReports";
import AdminPayments from "./pages/admin/AdminPayments";
import AdminAnnouncements from "./pages/admin/AdminAnnouncements";
import AdminSettings from "./pages/admin/AdminSettings";
import AdminSchools from './pages/admin/AdminSchools';
import AdminProfiles from './pages/admin/AdminProfiles';
import AdminAttendance from './pages/admin/AdminAttendance';
import AdminAssignments from './pages/admin/AdminAssignments';
import AdminQuizzes from './pages/admin/AdminQuizzes';
import AdminMarks from './pages/admin/AdminMarks';
import AdminAbuseReports from './pages/admin/AdminAbuseReports';
import AdminDiscipline from './pages/admin/AdminDiscipline';
import AdminExtracurricular from './pages/admin/AdminExtracurricular';
import AdminIcassConfig from './pages/admin/AdminIcassConfig';
import AdminOperations from './pages/admin/AdminOperations';

import TeacherDashboard from './pages/teacher/TeacherDashboard';
import TeacherStudents from './pages/teacher/TeacherStudents';
import AdminReportCards from './pages/admin/AdminReportCards';
import AdminAbsenceRequests from './pages/admin/AdminAbsenceRequests';
import AdminFeedback from './pages/admin/AdminFeedback';
import AdminAcademics from './pages/admin/AdminAcademics';
import AdminWhatsApp from './pages/admin/AdminWhatsApp';
import AdminCommunications from './pages/admin/AdminCommunications';
import AdminAlerts from './pages/admin/AdminAlerts';
import AdminTermCalendar from './pages/admin/AdminTermCalendar';
import AdminCurriculum from './pages/admin/AdminCurriculum';
import AdminTvetWil from './pages/admin/AdminTvetWil';
import ParentAbsenceRequests from './pages/parent/ParentAbsenceRequests';

import ParentDashboard from "./pages/parent/ParentDashboard";
import LearnerDashboard from "./pages/learner/LearnerDashboard";
import LearnerAssignments from "./pages/learner/LearnerAssignments";
import LearnerCalendar from "./pages/learner/LearnerCalendar";
import LearnerAttendance from "./pages/learner/LearnerAttendance";
import LearnerPerformance from "./pages/learner/LearnerPerformance";
import LearnerPayments from "./pages/learner/LearnerPayments";
import LearnerMessages from "./pages/learner/LearnerMessages";
import LearnerSocialFeed from "./pages/learner/LearnerSocialFeed";
import LearnerReportAbuse from "./pages/learner/LearnerReportAbuse";
import LearnerDocuments from "./pages/learner/LearnerDocuments";
import LearnerDiscipline from "./pages/learner/LearnerDiscipline";
import ParentPerformance from "./pages/parent/ParentPerformance";
import ParentAttendance from "./pages/parent/ParentAttendance";
import ParentPayments from "./pages/parent/ParentPayments";
import ParentMessages from "./pages/parent/ParentMessages";
import ParentAnnouncements from "./pages/parent/ParentAnnouncements";
import ParentAbuseReports from "./pages/parent/ParentAbuseReports";
import ParentDocuments from "./pages/parent/ParentDocuments";
import ParentDiscipline from "./pages/parent/ParentDiscipline";
import QuizPage from "./pages/quiz/QuizPage";
import UserSettings from "./pages/shared/UserSettings";
import { I18nProvider } from '@/contexts/I18nContext';
import MarkAttendance from "./pages/MarkAttendance";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { isAuthenticated, loading } = useAuth();
  if (loading) return <div className="min-h-screen flex items-center justify-center"><div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" /></div>;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <>{children}</>;
};

const AppRoutes = () => (
  <Routes>
    <Route path="/" element={<LandingPage />} />
    <Route path="/login" element={<LoginPage />} />
    <Route path="/register" element={<RegisterPage />} />
    <Route path="/apply" element={<ApplicationForm />} />
    <Route path="/track-application" element={<ApplicationTracker />} />
    <Route path="/mark-attendance" element={<MarkAttendance />} />
    <Route path="/admin" element={<ProtectedRoute><AdminDashboard /></ProtectedRoute>} />
    <Route path="/admin/students" element={<ProtectedRoute><AdminStudents /></ProtectedRoute>} />
    <Route path="/admin/teachers" element={<ProtectedRoute><AdminTeachers /></ProtectedRoute>} />
    <Route path="/admin/courses" element={<ProtectedRoute><ResearchCentre /></ProtectedRoute>} />
    <Route path="/classroom/:id" element={<ProtectedRoute><ClassroomPage /></ProtectedRoute>} />
    <Route path="/admin/reports" element={<ProtectedRoute><AdminReports /></ProtectedRoute>} />
    <Route path="/admin/payments" element={<ProtectedRoute><AdminOperations /></ProtectedRoute>} />
    <Route path="/admin/announcements" element={<ProtectedRoute><AdminCommunications /></ProtectedRoute>} />
    <Route path="/admin/messages" element={<ProtectedRoute><AdminCommunications /></ProtectedRoute>} />
    <Route path="/admin/communications" element={<ProtectedRoute><AdminCommunications /></ProtectedRoute>} />
    <Route path="/admin/schools" element={<ProtectedRoute><AdminSchools /></ProtectedRoute>} />
    <Route path="/admin/profiles" element={<ProtectedRoute><AdminProfiles /></ProtectedRoute>} />
    <Route path="/admin/parents" element={<ProtectedRoute><AdminProfiles /></ProtectedRoute>} />
    <Route path="/admin/attendance" element={<ProtectedRoute><AdminAcademics /></ProtectedRoute>} />
    <Route path="/admin/assignments" element={<ProtectedRoute><AdminAcademics /></ProtectedRoute>} />
    <Route path="/admin/quizzes" element={<ProtectedRoute><AdminAcademics /></ProtectedRoute>} />
    <Route path="/admin/marks" element={<ProtectedRoute><AdminAcademics /></ProtectedRoute>} />
    <Route path="/admin/report-cards" element={<ProtectedRoute><AdminAcademics /></ProtectedRoute>} />
    <Route path="/admin/academics" element={<ProtectedRoute><AdminAcademics /></ProtectedRoute>} />
    <Route path="/admin/absence-requests" element={<ProtectedRoute><AdminOperations /></ProtectedRoute>} />
    <Route path="/admin/safety-reports" element={<ProtectedRoute><AdminOperations /></ProtectedRoute>} />
    <Route path="/admin/discipline" element={<ProtectedRoute><AdminOperations /></ProtectedRoute>} />
    <Route path="/admin/extracurricular" element={<ProtectedRoute><AdminOperations /></ProtectedRoute>} />
    <Route path="/admin/icass" element={<ProtectedRoute><AdminIcassConfig /></ProtectedRoute>} />
    <Route path="/admin/operations" element={<ProtectedRoute><AdminOperations /></ProtectedRoute>} />
    <Route path="/admin/feedback" element={<ProtectedRoute><AdminCommunications /></ProtectedRoute>} />
    <Route path="/admin/whatsapp" element={<ProtectedRoute><AdminCommunications /></ProtectedRoute>} />
    <Route path="/admin/alerts" element={<ProtectedRoute><AdminAlerts /></ProtectedRoute>} />
    <Route path="/admin/term-calendar" element={<ProtectedRoute><AdminTermCalendar /></ProtectedRoute>} />
    <Route path="/admin/curriculum" element={<ProtectedRoute><AdminCurriculum /></ProtectedRoute>} />
    <Route path="/admin/caps" element={<ProtectedRoute><AdminCurriculum /></ProtectedRoute>} />
    <Route path="/admin/sba" element={<ProtectedRoute><AdminCurriculum /></ProtectedRoute>} />
    <Route path="/admin/subject-choice" element={<ProtectedRoute><AdminCurriculum /></ProtectedRoute>} />
    <Route path="/admin/exam-prep" element={<ProtectedRoute><AdminCurriculum /></ProtectedRoute>} />
    <Route path="/admin/tvet" element={<ProtectedRoute><AdminTvetWil /></ProtectedRoute>} />
    <Route path="/admin/wil" element={<ProtectedRoute><AdminTvetWil /></ProtectedRoute>} />

    <Route path="/admin/settings" element={<ProtectedRoute><UserSettings /></ProtectedRoute>} />

    {/* Teacher Routes */}
    <Route path="/teacher" element={<ProtectedRoute><TeacherDashboard /></ProtectedRoute>} />
    <Route path="/teacher/students" element={<ProtectedRoute><TeacherStudents /></ProtectedRoute>} />
    <Route path="/teacher/attendance" element={<ProtectedRoute><AdminAttendance /></ProtectedRoute>} />
    <Route path="/teacher/assignments" element={<ProtectedRoute><AdminAssignments /></ProtectedRoute>} />
    <Route path="/teacher/quizzes" element={<ProtectedRoute><AdminQuizzes /></ProtectedRoute>} />
    <Route path="/teacher/marks" element={<ProtectedRoute><AdminMarks /></ProtectedRoute>} />
    <Route path="/teacher/report-cards" element={<ProtectedRoute><AdminReportCards /></ProtectedRoute>} />
    <Route path="/teacher/absence-requests" element={<ProtectedRoute><AdminAbsenceRequests /></ProtectedRoute>} />
    <Route path="/teacher/courses" element={<ProtectedRoute><ResearchCentre /></ProtectedRoute>} />
    <Route path="/teacher/messages" element={<ProtectedRoute><AdminCommunications /></ProtectedRoute>} />
    <Route path="/teacher/communications" element={<ProtectedRoute><AdminCommunications /></ProtectedRoute>} />
    <Route path="/teacher/announcements" element={<ProtectedRoute><AdminAnnouncements /></ProtectedRoute>} />
    <Route path="/teacher/safety-reports" element={<ProtectedRoute><AdminAbuseReports /></ProtectedRoute>} />
    <Route path="/teacher/discipline" element={<ProtectedRoute><AdminDiscipline /></ProtectedRoute>} />
    <Route path="/teacher/extracurricular" element={<ProtectedRoute><AdminExtracurricular /></ProtectedRoute>} />
    <Route path="/teacher/settings" element={<ProtectedRoute><UserSettings /></ProtectedRoute>} />
    <Route path="/teacher/*" element={<ProtectedRoute><TeacherDashboard /></ProtectedRoute>} />

    <Route path="/parent" element={<ProtectedRoute><ParentDashboard /></ProtectedRoute>} />
    <Route path="/parent/performance" element={<ProtectedRoute><ParentPerformance /></ProtectedRoute>} />
    <Route path="/parent/attendance" element={<ProtectedRoute><ParentAttendance /></ProtectedRoute>} />
    <Route path="/parent/payments" element={<ProtectedRoute><ParentPayments /></ProtectedRoute>} />
    <Route path="/parent/messages" element={<ProtectedRoute><ParentMessages /></ProtectedRoute>} />
    <Route path="/parent/announcements" element={<ProtectedRoute><ParentAnnouncements /></ProtectedRoute>} />
    <Route path="/parent/safety-reports" element={<ProtectedRoute><ParentAbuseReports /></ProtectedRoute>} />
    <Route path="/parent/absence-requests" element={<ProtectedRoute><ParentAbsenceRequests /></ProtectedRoute>} />
    <Route path="/parent/report-cards" element={<ProtectedRoute><AdminReportCards /></ProtectedRoute>} />
    <Route path="/parent/discipline" element={<ProtectedRoute><ParentDiscipline /></ProtectedRoute>} />
    <Route path="/parent/documents" element={<ProtectedRoute><ParentDocuments /></ProtectedRoute>} />
    <Route path="/parent/settings" element={<ProtectedRoute><UserSettings /></ProtectedRoute>} />
    <Route path="/parent/*" element={<ProtectedRoute><ParentDashboard /></ProtectedRoute>} />
    <Route path="/learner" element={<ProtectedRoute><LearnerDashboard /></ProtectedRoute>} />
    <Route path="/learner/courses" element={<ProtectedRoute><ResearchCentre /></ProtectedRoute>} />
    <Route path="/learner/assignments" element={<ProtectedRoute><LearnerAssignments /></ProtectedRoute>} />
    <Route path="/learner/attendance" element={<ProtectedRoute><LearnerAttendance /></ProtectedRoute>} />
    <Route path="/learner/calendar" element={<ProtectedRoute><LearnerCalendar /></ProtectedRoute>} />
    <Route path="/learner/quizzes" element={<ProtectedRoute><QuizPage /></ProtectedRoute>} />
    <Route path="/learner/performance" element={<ProtectedRoute><LearnerPerformance /></ProtectedRoute>} />
    <Route path="/learner/fees" element={<ProtectedRoute><LearnerPayments /></ProtectedRoute>} />
    <Route path="/learner/messages" element={<ProtectedRoute><LearnerMessages /></ProtectedRoute>} />
    <Route path="/learner/social" element={<ProtectedRoute><LearnerSocialFeed /></ProtectedRoute>} />
    <Route path="/learner/report-abuse" element={<ProtectedRoute><LearnerReportAbuse /></ProtectedRoute>} />
    <Route path="/learner/discipline" element={<ProtectedRoute><LearnerDiscipline /></ProtectedRoute>} />
    <Route path="/learner/report-cards" element={<ProtectedRoute><AdminReportCards /></ProtectedRoute>} />
    <Route path="/learner/documents" element={<ProtectedRoute><LearnerDocuments /></ProtectedRoute>} />
    <Route path="/learner/settings" element={<ProtectedRoute><UserSettings /></ProtectedRoute>} />
    <Route path="/learner/*" element={<ProtectedRoute><LearnerDashboard /></ProtectedRoute>} />

    <Route path="*" element={<NotFound />} />
  </Routes>
);

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <I18nProvider>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
            <AppRoutes />
          </BrowserRouter>
        </TooltipProvider>
      </I18nProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
