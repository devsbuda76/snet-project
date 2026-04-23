export type UserRole = 'admin' | 'parent' | 'learner' | 'teacher' | 'system_engineer';

export interface School {
  id: string;
  name: string;
  code: string;
  type: 'primary' | 'high_school' | 'tvet' | 'combined';
  province: string;
  city: string;
  logo?: string;
  address?: string;
  postalCode?: string;
  phone?: string;
  email?: string;
  website?: string;
  registrationNumber?: string;
  principalName?: string;
  logoUrl?: string;
  createdAt?: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatar?: string;
  phone?: string;
  grade?: number;
  school?: string;
  schoolId?: string;
}

export interface Course {
  id: string;
  schoolId?: string;
  title: string;
  subject: string;
  grade: string;
  progress: number;
  totalLessons: number;
  completedLessons: number;
  thumbnail: string;
  description: string;
  enrolled: boolean;
}

export interface Student {
  id: string;
  schoolId?: string;
  name: string;
  grade: string;
  status: 'active' | 'suspended' | 'inactive';
  lastLogin: string;
  email: string;
  attendance: number;
  averageGrade: number;
  // Personal
  dateOfBirth: string;
  gender: string;
  idNumber: string;
  phone: string;
  // Subjects
  subjects: string[];
  homeLanguage: string;
  // Parent / Guardian
  parentId?: string;
  parentName: string;
  parentEmail: string;
  parentPhone: string;
  parentRelationship: string;
  // Address & Medical
  address: string;
  city: string;
  province: string;
  postalCode: string;
  medicalAid: string;
  allergies: string;
  // Photo & card customisation
  photoUrl?: string;
  cardColor?: string;
}

export interface Teacher {
  id: string;
  schoolId?: string;
  name: string;
  subject: string;
  email: string;
  status: 'active' | 'inactive';
  classes: number;
  employeeType: 'teacher' | 'admin' | 'support' | 'principal' | 'counselor' | 'librarian' | 'security' | 'maintenance' | 'other';
  department: string;
  // Personal
  dateOfBirth: string;
  gender: string;
  idNumber: string;
  phone: string;
  // Qualifications
  qualification: string;
  institution: string;
  yearsExperience: number;
  saceNumber: string;
  subjects: string[];
  grades: string[];
  // Emergency Contact
  emergencyName: string;
  emergencyRelationship: string;
  emergencyPhone: string;
  // Address
  address: string;
  city: string;
  province: string;
  postalCode: string;
}

export interface Announcement {
  id: string;
  schoolId?: string;
  title: string;
  content: string;
  date: string;
  author: string;
  priority: 'high' | 'medium' | 'low';
}

export interface Assignment {
  id: string;
  studentId?: string;
  studentName?: string;
  targetGrade?: string;
  term?: string;
  title: string;
  course: string;
  dueDate: string;
  status: 'pending' | 'submitted' | 'graded';
  grade?: number;
  description?: string;
  totalMarks?: number;
  attachmentUrl?: string;
  attachmentName?: string;
}

/* ── Online Homework ── */

export interface HomeworkQuestion {
  id: string;
  homeworkId: string;
  order: number;
  type: 'multiple_choice' | 'true_false' | 'short_answer' | 'essay';
  questionText: string;
  options?: { label: string; value: string }[];
  correctAnswer?: string;
  marks: number;
}

export interface Homework {
  id: string;
  schoolId?: string;
  title: string;
  subject: string;
  targetGrade: string;
  term: string;
  dueDate?: string;
  timeLimitMinutes?: number;
  instructions?: string;
  status: 'draft' | 'active' | 'closed';
  totalMarks: number;
  questionCount: number;
  createdBy?: string;
  createdAt: string;
  questions?: HomeworkQuestion[];
}

export interface HomeworkSubmission {
  id: string;
  homeworkId: string;
  studentId: string;
  studentName?: string;
  schoolId?: string;
  answers: Record<string, string>;
  autoScore?: number;
  maxScore?: number;
  percentage?: number;
  status: 'in_progress' | 'submitted' | 'marked';
  submittedAt: string;
  createdAt: string;
}

export interface QuizQuestion {
  id: string;
  courseId?: string;
  courseName?: string;
  subject?: string;
  targetGrade?: string;
  question: string;
  options: string[];
  correctAnswer: number;
  sortOrder?: number;
}

export interface Lesson {
  id: string;
  title: string;
  duration: string;
  completed: boolean;
  type: 'video' | 'reading' | 'quiz';
}

export interface Payment {
  id: string;
  schoolId?: string;
  studentId?: string;
  studentName?: string;
  description: string;
  amount: number;
  date: string;
  status: 'paid' | 'pending' | 'overdue';
  billingPeriod?: string;
  paymentMethod?: string;
  referenceNumber?: string;
  notes?: string;
  discount?: number;
}

export interface StudentFee {
  id: string;
  schoolId?: string;
  studentId: string;
  studentName?: string;
  description: string;
  totalAmount: number;
  billingPeriod?: string;
  dueDate?: string;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface AttendanceRecord {
  id: string;
  schoolId?: string;
  studentId: string;
  date: string;
  status: 'present' | 'absent' | 'late' | 'excused';
  note: string;
  markedBy?: string;
}

export interface Notification {
  id: string;
  title: string;
  message: string;
  time: string;
  read: boolean;
  type: 'info' | 'warning' | 'success';
}

export interface AcademicRecord {
  id: string;
  schoolId?: string;
  studentId: string;
  studentName?: string;
  subject: string;
  assessmentType: 'test' | 'exam' | 'assignment' | 'project' | 'practical' | 'oral' | 'investigation';
  title: string;
  term: 'Term 1' | 'Term 2' | 'Term 3' | 'Term 4' | 'Semester 1' | 'Semester 2' | 'Trimester 1' | 'Trimester 2' | 'Trimester 3';
  marksObtained: number;
  totalMarks: number;
  percentage: number;
  achievementLevel: number;
  weight: number;
  date: string;
  notes?: string;
  recordedBy?: string;
}

export interface SchoolApplication {
  id: string;
  schoolId: string;
  schoolName?: string;
  status: 'pending' | 'approved' | 'rejected';
  name: string;
  email: string;
  grade: string;
  dateOfBirth: string;
  gender: string;
  idNumber: string;
  phone: string;
  subjects: string[];
  homeLanguage: string;
  parentName: string;
  parentEmail: string;
  parentPhone: string;
  parentRelationship: string;
  address: string;
  city: string;
  province: string;
  postalCode: string;
  medicalAid: string;
  allergies: string;
  docIdCopy: string;
  docAcademicRecords: string;
  docParentId: string;
  docProofOfAddress: string;
  docOther: string;
  reviewedBy?: string;
  reviewedAt?: string;
  rejectionReason?: string;
  createdAt: string;
}

export interface Timetable {
  id: string;
  schoolId?: string;
  grade: string;
  subject: string;
  teacherName?: string;
  dayOfWeek: 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday';
  startTime: string;
  endTime: string;
  room?: string;
  color?: string;
}

export interface Message {
  id: string;
  schoolId?: string;
  senderId: string;
  senderName: string;
  senderRole: string;
  recipientId?: string;
  content: string;
  messageType: 'text' | 'voice';
  voiceUrl?: string;
  voiceDuration?: number;
  reactions: Record<string, string[]>; // emoji -> userId[]
  read: boolean;
  createdAt: string;
}

export interface AbuseReport {
  id: string;
  schoolId: string;
  studentId: string;
  studentName: string;
  reportType: 'bullying' | 'physical_abuse' | 'verbal_abuse' | 'cyberbullying' | 'sexual_harassment' | 'discrimination' | 'other';
  description: string;
  location: string;
  dateOfIncident: string;
  personsInvolved: string;
  anonymous: boolean;
  status: 'pending' | 'investigating' | 'resolved' | 'dismissed';
  adminNotes: string;
  resolvedBy?: string;
  resolvedAt?: string;
  createdAt: string;
}

export interface InventoryCategory {
  id: string;
  schoolId?: string;
  name: string;
  description: string;
  icon: string;
  createdAt: string;
}

export interface InventoryItem {
  id: string;
  schoolId?: string;
  categoryId?: string;
  categoryName?: string;
  name: string;
  description: string;
  sku: string;
  location: string;
  quantity: number;
  minQuantity: number;
  unit: string;
  unitCost: number;
  supplier: string;
  condition: 'new' | 'good' | 'fair' | 'poor' | 'damaged' | 'disposed';
  status: 'available' | 'in_use' | 'maintenance' | 'disposed';
  acquiredDate: string;
  warrantyExpiry: string;
  assignedTo: string;
  notes: string;
  imageUrl: string;
  createdAt: string;
  updatedAt: string;
}

export interface InventoryMovement {
  id: string;
  schoolId?: string;
  itemId: string;
  itemName?: string;
  movementType: 'stock_in' | 'stock_out' | 'adjustment' | 'transfer' | 'disposed' | 'returned';
  quantity: number;
  previousQuantity: number;
  newQuantity: number;
  reason: string;
  performedBy?: string;
  reference: string;
  createdAt: string;
}

/* ── Payroll ── */

export interface PayrollStaff {
  id: string;
  schoolId?: string;
  name: string;
  email: string;
  phone: string;
  idNumber: string;
  employeeNumber: string;
  staffType: 'teacher' | 'admin' | 'support' | 'freelancer' | 'sales' | 'contractor';
  employmentType: 'permanent' | 'contract' | 'part_time' | 'freelancer';
  department: string;
  jobTitle: string;
  payFrequency: 'monthly' | 'bi_weekly' | 'weekly' | 'hourly' | 'commission';
  basicSalary: number;
  hourlyRate: number;
  commissionRate: number;
  bankName: string;
  bankAccount: string;
  bankBranchCode: string;
  accountType: 'cheque' | 'savings' | 'transmission';
  taxNumber: string;
  taxStatus: 'standard' | 'fixed' | 'exempt';
  fixedTaxAmount: number;
  uifExempt: boolean;
  pensionRate: number;
  medicalAidAmount: number;
  startDate: string;
  endDate: string;
  status: 'active' | 'inactive' | 'on_leave' | 'terminated';
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface PayrollRun {
  id: string;
  schoolId?: string;
  payPeriodLabel: string;
  periodStart: string;
  periodEnd: string;
  payDate: string;
  status: 'draft' | 'processing' | 'completed' | 'cancelled';
  totalGross: number;
  totalDeductions: number;
  totalNet: number;
  employeeCount: number;
  notes: string;
  createdBy?: string;
  processedAt?: string;
  createdAt: string;
}

export interface PayrollPayslip {
  id: string;
  schoolId?: string;
  runId: string;
  staffId: string;
  staffName?: string;
  runLabel?: string;
  basicSalary: number;
  overtimeHours: number;
  overtimeRate: number;
  overtimeAmount: number;
  commissionAmount: number;
  allowances: { name: string; amount: number }[];
  bonus: number;
  grossPay: number;
  paye: number;
  uifEmployee: number;
  uifEmployer: number;
  pensionEmployee: number;
  pensionEmployer: number;
  medicalAid: number;
  otherDeductions: { name: string; amount: number }[];
  totalDeductions: number;
  netPay: number;
  leaveDaysTaken: number;
  leaveDaysBalance: number;
  status: 'draft' | 'approved' | 'paid' | 'disputed';
  paymentReference: string;
  notes: string;
  createdAt: string;
}

export interface PayrollLineItem {
  id: string;
  schoolId?: string;
  staffId: string;
  staffName?: string;
  itemType: 'allowance' | 'deduction';
  name: string;
  amount: number;
  isPercentage: boolean;
  recurring: boolean;
  active: boolean;
  createdAt: string;
}

export interface DrawStroke {
  id: string;
  tool: 'pen' | 'eraser' | 'line' | 'rect' | 'circle' | 'text';
  color: string;
  size: number;
  points: { x: number; y: number }[];
  text?: string;
}

export interface ClassroomSession {
  id: string;
  schoolId?: string;
  teacherId?: string;
  teacherName: string;
  grade: string;
  subject: string;
  title: string;
  description?: string;
  status: 'scheduled' | 'live' | 'ended';
  scheduledAt?: string;
  startedAt?: string;
  endedAt?: string;
  boardState: DrawStroke[];
  createdAt: string;
}

export interface VideoMeeting {
  id: string;
  schoolId?: string;
  title: string;
  description: string;
  meetingMode: 'parent_learner' | 'all_parents';
  provider: 'jinx' | 'google_meet' | 'zoom' | 'teams' | 'custom';
  meetingUrl: string;
  meetingCode?: string;
  status: 'scheduled' | 'live' | 'ended' | 'cancelled';
  startsAt: string;
  durationMinutes: number;
  learnerStudentId?: string;
  parentProfileId?: string;
  allowLearnerJoin: boolean;
  createdBy?: string;
  createdByRole: 'admin' | 'teacher' | 'system_engineer';
  endedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AbsenceRequest {
  id: string;
  schoolId?: string;
  studentId: string;
  studentName?: string;
  parentId: string;
  parentName?: string;
  startDate: string;
  endDate: string;
  reason: string;
  supportingDocs?: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewedBy?: string;
  reviewNotes?: string;
  reviewedAt?: string;
  createdAt: string;
}

export interface AssetLoan {
  id: string;
  schoolId?: string;
  studentId: string;
  assetName: string;
  assetType: 'textbook' | 'tablet' | 'laptop' | 'calculator' | 'lab_equipment' | 'sports_equipment' | 'other';
  serialNumber: string;
  borrowedDate: string;
  dueDate: string;
  returnedDate: string;
  conditionOut: 'new' | 'good' | 'fair' | 'damaged';
  conditionIn: string;
  notes: string;
  createdBy?: string;
  createdAt: string;
}

export interface StaffLeave {
  id: string;
  schoolId?: string;
  teacherId: string;
  leaveType: 'sick' | 'annual' | 'family' | 'study' | 'unpaid' | 'maternity' | 'paternity' | 'other';
  startDate: string;
  endDate: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected' | 'cancelled';
  substituteId?: string;
  reviewedBy?: string;
  reviewNotes: string;
  reviewedAt?: string;
  createdAt: string;
}

export interface LibraryItem {
  id: string;
  schoolId?: string;
  title: string;
  category: 'ebook' | 'past_paper' | 'study_guide' | 'worksheet' | 'notes' | 'other';
  subject: string;
  grade: string;
  description: string;
  fileUrl: string;
  fileName: string;
  fileSize: number;
  uploadedBy?: string;
  downloads: number;
  createdAt: string;
}

/* ── Discipline / Incident Log ── */
export interface DisciplineIncident {
  id: string;
  schoolId?: string;
  studentId: string;
  studentName?: string;
  incidentType: 'late_coming' | 'bunking' | 'fighting' | 'bullying' | 'vandalism' | 'dress_code' | 'disruptive' | 'substance' | 'theft' | 'cheating' | 'other';
  severity: 'minor' | 'moderate' | 'major' | 'critical';
  description: string;
  location: string;
  dateOfIncident: string;
  witnesses: string;
  actionTaken: 'verbal_warning' | 'written_warning' | 'detention' | 'community_service' | 'parent_meeting' | 'suspension' | 'expulsion_referral' | 'counseling' | 'none';
  demeritPoints: number;
  parentNotified: boolean;
  parentNotifiedDate?: string;
  followUpDate?: string;
  followUpNotes?: string;
  status: 'open' | 'resolved' | 'escalated' | 'dismissed';
  reportedBy?: string;
  resolvedBy?: string;
  resolvedAt?: string;
  createdAt: string;
}

/* ── Extracurricular / Clubs ── */
export interface Extracurricular {
  id: string;
  schoolId?: string;
  name: string;
  category: 'sport' | 'cultural' | 'academic' | 'community_service' | 'arts' | 'technology' | 'other';
  description: string;
  coachId?: string;
  coachName?: string;
  meetingDay: string;
  meetingTime: string;
  venue: string;
  maxMembers: number;
  currentMembers: number;
  status: 'active' | 'inactive' | 'seasonal';
  season?: string;
  createdAt: string;
}

export interface ClubMember {
  id: string;
  schoolId?: string;
  clubId: string;
  studentId: string;
  studentName?: string;
  role: 'member' | 'captain' | 'vice_captain' | 'secretary' | 'treasurer';
  joinedDate: string;
  status: 'active' | 'inactive';
  createdAt: string;
}

export interface ClubEvent {
  id: string;
  schoolId?: string;
  clubId: string;
  title: string;
  eventType: 'practice' | 'match' | 'competition' | 'performance' | 'meeting' | 'trip' | 'other';
  date: string;
  startTime: string;
  endTime: string;
  venue: string;
  opponent?: string;
  result?: string;
  notes: string;
  status: 'scheduled' | 'completed' | 'cancelled';
  createdAt: string;
}

/* ── ICASS Configuration ── */
export interface IcassConfig {
  id: string;
  schoolId?: string;
  grade: string;
  subject: string;
  term: string;
  assessmentType: string;
  taskNumber: number;
  weight: number;
  description: string;
  createdAt: string;
}

/* ── CAPS Curriculum Topic ── */
export interface CapsTopic {
  id: string;
  schoolId?: string;
  subject: string;
  grade: string;
  term: number;
  topic: string;
  subtopic: string;
  hoursAllocated: number;
  hoursCompleted: number;
  status: 'not_started' | 'in_progress' | 'completed' | 'behind';
  teacherId?: string;
  notes: string;
  createdAt: string;
}

/* ── SBA Task ── */
export interface SbaTask {
  id: string;
  schoolId?: string;
  subject: string;
  grade: string;
  term: number;
  taskName: string;
  taskType: 'test' | 'exam' | 'assignment' | 'project' | 'practical' | 'oral' | 'investigation' | 'pat' | 'case_study';
  weighting: number;
  maxMarks: number;
  dueDate: string;
  status: 'upcoming' | 'in_progress' | 'completed' | 'overdue';
  teacherId?: string;
  phase: 'foundation' | 'intermediate' | 'senior' | 'fet';
  createdAt: string;
}

export interface SbaMark {
  id: string;
  sbaTaskId: string;
  studentId: string;
  marksObtained: number;
  comment: string;
  createdAt: string;
}

/* ── Term Calendar ── */
export interface TermCalendar {
  id: string;
  schoolId?: string;
  year: number;
  term: number;
  startDate: string;
  endDate: string;
  examStart: string;
  examEnd: string;
  createdAt: string;
}

export interface SchoolEvent {
  id: string;
  schoolId?: string;
  title: string;
  date: string;
  endDate: string;
  eventType: 'public_holiday' | 'school_holiday' | 'exam' | 'meeting' | 'sports' | 'cultural' | 'general' | 'parent_meeting';
  description: string;
  createdAt: string;
}

/* ── NSNP (Feeding Scheme) ── */
export interface NsnpRecord {
  id: string;
  schoolId?: string;
  date: string;
  mealType: 'breakfast' | 'lunch' | 'snack';
  learnersFed: number;
  menuItem: string;
  supplier: string;
  cost: number;
  notes: string;
  recordedBy?: string;
  createdAt: string;
}

/* ── Scholar Transport ── */
export interface TransportRoute {
  id: string;
  schoolId?: string;
  routeName: string;
  operatorName: string;
  operatorPhone: string;
  vehicleReg: string;
  capacity: number;
  status: 'active' | 'inactive' | 'maintenance';
  pickupTime: string;
  dropoffTime: string;
  createdAt: string;
}

export interface TransportPassenger {
  id: string;
  routeId: string;
  studentId: string;
  pickupPoint: string;
  emergencyContact: string;
  emergencyPhone: string;
  notes: string;
  createdAt: string;
}

/* ── Subject Choice (Grade 9→10) ── */
export interface SubjectChoice {
  id: string;
  schoolId?: string;
  studentId: string;
  year: number;
  stream: 'science' | 'commerce' | 'general' | 'technology' | 'arts';
  compulsorySubjects: string[];
  electiveSubjects: string[];
  parentConsent: boolean;
  parentConsentDate: string;
  status: 'pending' | 'approved' | 'rejected' | 'locked';
  counselorNotes: string;
  createdAt: string;
}

/* ── Career Assessment ── */
export interface CareerAssessment {
  id: string;
  schoolId?: string;
  studentId: string;
  assessmentType: 'aptitude' | 'interest' | 'personality' | 'skills';
  results: Record<string, unknown>;
  recommendedCareers: string[];
  recommendedProgrammes: string[];
  counselorId?: string;
  notes: string;
  createdAt: string;
}

/* ── TVET Programme ── */
export interface TvetProgramme {
  id: string;
  schoolId?: string;
  programmeName: string;
  programmeType: 'ncv' | 'nated' | 'skills' | 'learnerships' | 'occupational';
  nqfLevel: number;
  durationMonths: number;
  department: string;
  status: 'active' | 'inactive' | 'phasing_out';
  createdAt: string;
}

export interface TvetEnrolment {
  id: string;
  schoolId?: string;
  programmeId: string;
  studentId: string;
  level: string;
  startDate: string;
  expectedEnd: string;
  status: 'active' | 'completed' | 'withdrawn' | 'failed' | 'repeating';
  modulesCompleted: number;
  modulesTotal: number;
  createdAt: string;
}

/* ── WIL (Work Integrated Learning) ── */
export interface WilPlacement {
  id: string;
  schoolId?: string;
  studentId: string;
  companyName: string;
  companyAddress: string;
  supervisorName: string;
  supervisorPhone: string;
  supervisorEmail: string;
  startDate: string;
  endDate: string;
  totalHoursRequired: number;
  status: 'pending' | 'active' | 'completed' | 'withdrawn';
  createdAt: string;
}

export interface WilLogEntry {
  id: string;
  schoolId?: string;
  placementId: string;
  date: string;
  hours: number;
  tasksPerformed: string;
  skillsPracticed: string[];
  supervisorSigned: boolean;
  studentReflection: string;
  createdAt: string;
}

/* ── Bursary / NSFAS ── */
export interface BursaryApplication {
  id: string;
  schoolId?: string;
  studentId: string;
  bursaryType: 'nsfas' | 'funza_lushaka' | 'provincial' | 'private' | 'corporate' | 'nrf' | 'other';
  providerName: string;
  referenceNumber: string;
  amount: number;
  year: number;
  status: 'applied' | 'documents_pending' | 'under_review' | 'approved' | 'rejected' | 'disbursed' | 'cancelled';
  documentsSubmitted: string[];
  documentsRequired: string[];
  notes: string;
  createdAt: string;
}
