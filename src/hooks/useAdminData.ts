import { useCallback, useMemo } from 'react';
import { useRealtimeTable } from './useRealtimeTable';
import { useAuth } from '@/contexts/AuthContext';
import type { Student, Teacher, Course, Announcement, Payment, StudentFee, Assignment, Lesson, Notification, QuizQuestion, Message, AttendanceRecord, AcademicRecord, Timetable, SchoolApplication, InventoryCategory, InventoryItem, InventoryMovement, PayrollStaff, PayrollRun, PayrollPayslip, PayrollLineItem, ClassroomSession, DrawStroke, AbsenceRequest, AssetLoan, StaffLeave, LibraryItem, DisciplineIncident, Extracurricular, ClubMember, ClubEvent, IcassConfig, CapsTopic, SbaTask, SbaMark, TermCalendar, SchoolEvent, NsnpRecord, TransportRoute, TransportPassenger, SubjectChoice, CareerAssessment, TvetProgramme, TvetEnrolment, WilPlacement, WilLogEntry, BursaryApplication } from '@/types';

// Supabase uses snake_case columns → map to camelCase TS types

function useSchoolFilter() {
  const { school, realRole } = useAuth();
  // System engineers see all schools — no filter
  // All other roles MUST have a school — use impossible id to block data if missing
  return useMemo(() => {
    if (realRole === 'system_engineer') return undefined;
    return { school_id: school?.id ?? '00000000-0000-0000-0000-000000000000' };
  }, [school?.id, realRole]);
}

export function useStudents() {
  const filters = useSchoolFilter();
  const map = useCallback((r: Record<string, unknown>): Student => ({
    id: String(r.id),
    schoolId: r.school_id ? String(r.school_id) : undefined,
    name: String(r.name),
    email: String(r.email),
    grade: String(r.grade ?? ''),
    status: r.status as Student['status'],
    attendance: Number(r.attendance),
    averageGrade: Number(r.average_grade),
    lastLogin: String(r.last_login ?? 'Never'),
    dateOfBirth: String(r.date_of_birth ?? ''),
    gender: String(r.gender ?? ''),
    idNumber: String(r.id_number ?? ''),
    phone: String(r.phone ?? ''),
    subjects: Array.isArray(r.subjects) ? (r.subjects as string[]) : [],
    homeLanguage: String(r.home_language ?? ''),
    parentId: r.parent_id ? String(r.parent_id) : undefined,
    parentName: String(r.parent_name ?? ''),
    parentEmail: String(r.parent_email ?? ''),
    parentPhone: String(r.parent_phone ?? ''),
    parentRelationship: String(r.parent_relationship ?? ''),
    address: String(r.address ?? ''),
    city: String(r.city ?? ''),
    province: String(r.province ?? ''),
    postalCode: String(r.postal_code ?? ''),
    medicalAid: String(r.medical_aid ?? ''),
    allergies: String(r.allergies ?? ''),
    photoUrl: r.photo_url ? String(r.photo_url) : undefined,
    cardColor: r.card_color ? String(r.card_color) : undefined,
  }), []);
  return useRealtimeTable<Student>('students', map, filters);
}

export function useTeachers() {
  const filters = useSchoolFilter();
  const map = useCallback((r: Record<string, unknown>): Teacher => ({
    id: String(r.id),
    name: String(r.name),
    email: String(r.email),
    subject: String(r.subject),
    status: r.status as Teacher['status'],
    classes: Number(r.classes),
    employeeType: (r.employee_type as Teacher['employeeType']) ?? 'teacher',
    department: String(r.department ?? ''),
    dateOfBirth: String(r.date_of_birth ?? ''),
    gender: String(r.gender ?? ''),
    idNumber: String(r.id_number ?? ''),
    phone: String(r.phone ?? ''),
    qualification: String(r.qualification ?? ''),
    institution: String(r.institution ?? ''),
    yearsExperience: Number(r.years_experience ?? 0),
    saceNumber: String(r.sace_number ?? ''),
    subjects: Array.isArray(r.subjects) ? r.subjects.map(String) : [],
    grades: Array.isArray(r.grades) ? r.grades.map(String) : [],
    emergencyName: String(r.emergency_name ?? ''),
    emergencyRelationship: String(r.emergency_relationship ?? ''),
    emergencyPhone: String(r.emergency_phone ?? ''),
    address: String(r.address ?? ''),
    city: String(r.city ?? ''),
    province: String(r.province ?? ''),
    postalCode: String(r.postal_code ?? ''),
  }), []);
  return useRealtimeTable<Teacher>('teachers', map, filters);
}

export function useCourses() {
  const filters = useSchoolFilter();
  const map = useCallback((r: Record<string, unknown>): Course => ({
    id: String(r.id),
    title: String(r.title),
    subject: String(r.subject),
    grade: String(r.grade ?? ''),
    progress: Number(r.progress),
    totalLessons: Number(r.total_lessons),
    completedLessons: Number(r.completed_lessons),
    thumbnail: String(r.thumbnail ?? ''),
    description: String(r.description ?? ''),
    enrolled: Boolean(r.enrolled),
  }), []);
  return useRealtimeTable<Course>('courses', map, filters);
}

export function useAnnouncements() {
  const filters = useSchoolFilter();
  const map = useCallback((r: Record<string, unknown>): Announcement => ({
    id: String(r.id),
    title: String(r.title),
    content: String(r.content),
    date: String(r.date),
    author: String(r.author),
    priority: r.priority as Announcement['priority'],
  }), []);
  return useRealtimeTable<Announcement>('announcements', map, filters);
}

export function usePayments() {
  const filters = useSchoolFilter();
  const map = useCallback((r: Record<string, unknown>): Payment => ({
    id: String(r.id),
    studentId: r.student_id ? String(r.student_id) : undefined,
    studentName: r.student_name ? String(r.student_name) : undefined,
    description: String(r.description),
    amount: Number(r.amount),
    date: String(r.date),
    status: r.status as Payment['status'],
    billingPeriod: r.billing_period ? String(r.billing_period) : undefined,
    paymentMethod: r.payment_method ? String(r.payment_method) : undefined,
    referenceNumber: r.reference_number ? String(r.reference_number) : undefined,
    notes: r.notes ? String(r.notes) : undefined,
    discount: r.discount ? Number(r.discount) : 0,
  }), []);
  return useRealtimeTable<Payment>('payments', map, filters);
}

export function useStudentFees() {
  const filters = useSchoolFilter();
  const map = useCallback((r: Record<string, unknown>): StudentFee => ({
    id: String(r.id),
    schoolId: r.school_id ? String(r.school_id) : undefined,
    studentId: String(r.student_id),
    studentName: r.student_name ? String(r.student_name) : undefined,
    description: String(r.description ?? 'School Fees'),
    totalAmount: Number(r.total_amount ?? 0),
    billingPeriod: r.billing_period ? String(r.billing_period) : undefined,
    dueDate: r.due_date ? String(r.due_date) : undefined,
    notes: r.notes ? String(r.notes) : undefined,
    createdAt: r.created_at ? String(r.created_at) : undefined,
    updatedAt: r.updated_at ? String(r.updated_at) : undefined,
  }), []);
  return useRealtimeTable<StudentFee>('student_fees', map, filters);
}

export function useAttendance(dateFilter?: string) {
  const filters = useSchoolFilter();
  const combined = useMemo(() => {
    const f: Record<string, string> = {};
    if (filters) Object.entries(filters).forEach(([k, v]) => { f[k] = v; });
    if (dateFilter) f.date = dateFilter;
    return Object.keys(f).length > 0 ? f : undefined;
  }, [filters, dateFilter]);
  const map = useCallback((r: Record<string, unknown>): AttendanceRecord => ({
    id: String(r.id),
    schoolId: r.school_id ? String(r.school_id) : undefined,
    studentId: String(r.student_id),
    date: String(r.date),
    status: r.status as AttendanceRecord['status'],
    note: String(r.note ?? ''),
    markedBy: r.marked_by ? String(r.marked_by) : undefined,
  }), []);
  return useRealtimeTable<AttendanceRecord>('attendance_records', map, combined);
}

export function useAssignments(studentId?: string, targetGrade?: string) {
  const schoolFilter = useSchoolFilter();
  const filters = useMemo(() => {
    if (studentId) return { student_id: studentId };
    if (targetGrade) return { ...schoolFilter, target_grade: targetGrade };
    return schoolFilter;
  }, [studentId, targetGrade, schoolFilter]);
  const map = useCallback((r: Record<string, unknown>): Assignment => ({
    id: String(r.id),
    studentId: r.student_id ? String(r.student_id) : undefined,
    targetGrade: r.target_grade ? String(r.target_grade) : undefined,
    term: r.term ? String(r.term) : undefined,
    title: String(r.title),
    course: String(r.course ?? ''),
    dueDate: String(r.due_date ?? ''),
    status: r.status as Assignment['status'],
    grade: r.grade != null ? Number(r.grade) : undefined,
    description: r.description ? String(r.description) : undefined,
    totalMarks: r.total_marks != null ? Number(r.total_marks) : undefined,
    attachmentUrl: r.attachment_url ? String(r.attachment_url) : undefined,
    attachmentName: r.attachment_name ? String(r.attachment_name) : undefined,
  }), []);
  return useRealtimeTable<Assignment>('assignments', map, filters);
}

export function useLessons(courseId?: string) {
  const filters = useMemo(() => courseId ? { course_id: courseId } : undefined, [courseId]);
  const map = useCallback((r: Record<string, unknown>): Lesson => ({
    id: String(r.id),
    title: String(r.title),
    duration: String(r.duration ?? ''),
    completed: Boolean(r.completed),
    type: r.type as Lesson['type'],
  }), []);
  return useRealtimeTable<Lesson>('lessons', map, filters);
}

export function useNotifications(userId?: string) {
  const filters = useMemo(() => userId ? { user_id: userId } : undefined, [userId]);
  const map = useCallback((r: Record<string, unknown>): Notification => ({
    id: String(r.id),
    title: String(r.title),
    message: String(r.message ?? ''),
    time: String(r.time ?? ''),
    read: Boolean(r.read),
    type: r.type as Notification['type'],
  }), []);
  return useRealtimeTable<Notification>('notifications', map, filters);
}

export function useQuizQuestions(subject?: string) {
  const filters = useMemo(() => {
    if (subject) return { subject };
    return undefined;
  }, [subject]);
  const map = useCallback((r: Record<string, unknown>): QuizQuestion => ({
    id: String(r.id),
    courseId: r.course_id ? String(r.course_id) : undefined,
    subject: r.subject ? String(r.subject) : undefined,
    targetGrade: r.target_grade ? String(r.target_grade) : undefined,
    question: String(r.question),
    options: Array.isArray(r.options) ? (r.options as string[]) : [],
    correctAnswer: Number(r.correct_answer ?? 0),
    sortOrder: r.sort_order != null ? Number(r.sort_order) : undefined,
  }), []);
  return useRealtimeTable<QuizQuestion>('quiz_questions', map, filters);
}

export function useAcademicRecords(studentId?: string, subject?: string) {
  const schoolFilter = useSchoolFilter();
  const filters = useMemo(() => {
    const f: Record<string, string> = {};
    if (studentId) f.student_id = studentId;
    else if (schoolFilter) Object.entries(schoolFilter).forEach(([k, v]) => { f[k] = v; });
    if (subject) f.subject = subject;
    return Object.keys(f).length > 0 ? f : undefined;
  }, [studentId, subject, schoolFilter]);
  const map = useCallback((r: Record<string, unknown>): AcademicRecord => ({
    id: String(r.id),
    schoolId: r.school_id ? String(r.school_id) : undefined,
    studentId: String(r.student_id),
    subject: String(r.subject),
    assessmentType: r.assessment_type as AcademicRecord['assessmentType'],
    title: String(r.title),
    term: r.term as AcademicRecord['term'],
    marksObtained: Number(r.marks_obtained ?? 0),
    totalMarks: Number(r.total_marks ?? 100),
    percentage: Number(r.percentage ?? 0),
    achievementLevel: Number(r.achievement_level ?? 1),
    weight: Number(r.weight ?? 1),
    date: String(r.date ?? ''),
    notes: r.notes ? String(r.notes) : undefined,
    recordedBy: r.recorded_by ? String(r.recorded_by) : undefined,
  }), []);
  return useRealtimeTable<AcademicRecord>('academic_records', map, filters);
}

export function useMessages(schoolId?: string) {
  const filters = useMemo(() => schoolId ? { school_id: schoolId } : undefined, [schoolId]);
  const map = useCallback((r: Record<string, unknown>): Message => ({
    id: String(r.id),
    schoolId: r.school_id ? String(r.school_id) : undefined,
    senderId: String(r.sender_id ?? ''),
    senderName: String(r.sender_name ?? ''),
    senderRole: String(r.sender_role ?? ''),
    recipientId: r.recipient_id ? String(r.recipient_id) : undefined,
    content: String(r.content ?? ''),
    messageType: (r.message_type === 'voice' ? 'voice' : 'text') as Message['messageType'],
    voiceUrl: r.voice_url ? String(r.voice_url) : undefined,
    voiceDuration: r.voice_duration ? Number(r.voice_duration) : undefined,
    reactions: (r.reactions && typeof r.reactions === 'object' && !Array.isArray(r.reactions)) ? r.reactions as Record<string, string[]> : {},
    read: Boolean(r.read),
    createdAt: String(r.created_at ?? ''),
  }), []);
  return useRealtimeTable<Message>('messages', map, filters);
}

export function useTimetables(grade?: string) {
  const schoolFilter = useSchoolFilter();
  const filters = useMemo(() => {
    const f: Record<string, string> = {};
    if (schoolFilter) Object.entries(schoolFilter).forEach(([k, v]) => { f[k] = v; });
    if (grade) f.grade = grade;
    return Object.keys(f).length > 0 ? f : undefined;
  }, [grade, schoolFilter]);
  const map = useCallback((r: Record<string, unknown>): Timetable => ({
    id: String(r.id),
    schoolId: r.school_id ? String(r.school_id) : undefined,
    grade: String(r.grade ?? ''),
    subject: String(r.subject ?? ''),
    teacherName: r.teacher_name ? String(r.teacher_name) : undefined,
    dayOfWeek: r.day_of_week as Timetable['dayOfWeek'],
    startTime: String(r.start_time ?? ''),
    endTime: String(r.end_time ?? ''),
    room: r.room ? String(r.room) : undefined,
    color: r.color ? String(r.color) : undefined,
  }), []);
  return useRealtimeTable<Timetable>('timetables', map, filters);
}

export function useApplications() {
  const filters = useSchoolFilter();
  const map = useCallback((r: Record<string, unknown>): SchoolApplication => ({
    id: String(r.id),
    schoolId: String(r.school_id ?? ''),
    status: r.status as SchoolApplication['status'],
    name: String(r.name ?? ''),
    email: String(r.email ?? ''),
    grade: String(r.grade ?? ''),
    dateOfBirth: String(r.date_of_birth ?? ''),
    gender: String(r.gender ?? ''),
    idNumber: String(r.id_number ?? ''),
    phone: String(r.phone ?? ''),
    subjects: Array.isArray(r.subjects) ? (r.subjects as string[]) : [],
    homeLanguage: String(r.home_language ?? ''),
    parentName: String(r.parent_name ?? ''),
    parentEmail: String(r.parent_email ?? ''),
    parentPhone: String(r.parent_phone ?? ''),
    parentRelationship: String(r.parent_relationship ?? ''),
    address: String(r.address ?? ''),
    city: String(r.city ?? ''),
    province: String(r.province ?? ''),
    postalCode: String(r.postal_code ?? ''),
    medicalAid: String(r.medical_aid ?? ''),
    allergies: String(r.allergies ?? ''),
    docIdCopy: String(r.doc_id_copy ?? ''),
    docAcademicRecords: String(r.doc_academic_records ?? ''),
    docParentId: String(r.doc_parent_id ?? ''),
    docProofOfAddress: String(r.doc_proof_of_address ?? ''),
    docOther: String(r.doc_other ?? ''),
    reviewedBy: r.reviewed_by ? String(r.reviewed_by) : undefined,
    reviewedAt: r.reviewed_at ? String(r.reviewed_at) : undefined,
    rejectionReason: r.rejection_reason ? String(r.rejection_reason) : undefined,
    createdAt: String(r.created_at ?? ''),
  }), []);
  return useRealtimeTable<SchoolApplication>('school_applications', map, filters);
}

export function useInventoryCategories() {
  const filters = useSchoolFilter();
  const map = useCallback((r: Record<string, unknown>): InventoryCategory => ({
    id: String(r.id),
    schoolId: r.school_id ? String(r.school_id) : undefined,
    name: String(r.name ?? ''),
    description: String(r.description ?? ''),
    icon: String(r.icon ?? 'Package'),
    createdAt: String(r.created_at ?? ''),
  }), []);
  return useRealtimeTable<InventoryCategory>('inventory_categories', map, filters);
}

export function useInventoryItems() {
  const filters = useSchoolFilter();
  const map = useCallback((r: Record<string, unknown>): InventoryItem => ({
    id: String(r.id),
    schoolId: r.school_id ? String(r.school_id) : undefined,
    categoryId: r.category_id ? String(r.category_id) : undefined,
    name: String(r.name ?? ''),
    description: String(r.description ?? ''),
    sku: String(r.sku ?? ''),
    location: String(r.location ?? ''),
    quantity: Number(r.quantity ?? 0),
    minQuantity: Number(r.min_quantity ?? 0),
    unit: String(r.unit ?? 'units'),
    unitCost: Number(r.unit_cost ?? 0),
    supplier: String(r.supplier ?? ''),
    condition: (r.condition as InventoryItem['condition']) ?? 'good',
    status: (r.status as InventoryItem['status']) ?? 'available',
    acquiredDate: String(r.acquired_date ?? ''),
    warrantyExpiry: String(r.warranty_expiry ?? ''),
    assignedTo: String(r.assigned_to ?? ''),
    notes: String(r.notes ?? ''),
    imageUrl: String(r.image_url ?? ''),
    createdAt: String(r.created_at ?? ''),
    updatedAt: String(r.updated_at ?? ''),
  }), []);
  return useRealtimeTable<InventoryItem>('inventory_items', map, filters);
}

export function useInventoryMovements() {
  const filters = useSchoolFilter();
  const map = useCallback((r: Record<string, unknown>): InventoryMovement => ({
    id: String(r.id),
    schoolId: r.school_id ? String(r.school_id) : undefined,
    itemId: String(r.item_id ?? ''),
    movementType: (r.movement_type as InventoryMovement['movementType']) ?? 'stock_in',
    quantity: Number(r.quantity ?? 0),
    previousQuantity: Number(r.previous_quantity ?? 0),
    newQuantity: Number(r.new_quantity ?? 0),
    reason: String(r.reason ?? ''),
    performedBy: r.performed_by ? String(r.performed_by) : undefined,
    reference: String(r.reference ?? ''),
    createdAt: String(r.created_at ?? ''),
  }), []);
  return useRealtimeTable<InventoryMovement>('inventory_movements', map, filters);
}

export function usePayrollStaff() {
  const filters = useSchoolFilter();
  const map = useCallback((r: Record<string, unknown>): PayrollStaff => ({
    id: String(r.id),
    schoolId: r.school_id ? String(r.school_id) : undefined,
    name: String(r.name ?? ''),
    email: String(r.email ?? ''),
    phone: String(r.phone ?? ''),
    idNumber: String(r.id_number ?? ''),
    employeeNumber: String(r.employee_number ?? ''),
    staffType: (r.staff_type as PayrollStaff['staffType']) ?? 'teacher',
    employmentType: (r.employment_type as PayrollStaff['employmentType']) ?? 'permanent',
    department: String(r.department ?? ''),
    jobTitle: String(r.job_title ?? ''),
    payFrequency: (r.pay_frequency as PayrollStaff['payFrequency']) ?? 'monthly',
    basicSalary: Number(r.basic_salary ?? 0),
    hourlyRate: Number(r.hourly_rate ?? 0),
    commissionRate: Number(r.commission_rate ?? 0),
    bankName: String(r.bank_name ?? ''),
    bankAccount: String(r.bank_account ?? ''),
    bankBranchCode: String(r.bank_branch_code ?? ''),
    accountType: (r.account_type as PayrollStaff['accountType']) ?? 'cheque',
    taxNumber: String(r.tax_number ?? ''),
    taxStatus: (r.tax_status as PayrollStaff['taxStatus']) ?? 'standard',
    fixedTaxAmount: Number(r.fixed_tax_amount ?? 0),
    uifExempt: Boolean(r.uif_exempt ?? false),
    pensionRate: Number(r.pension_rate ?? 7.5),
    medicalAidAmount: Number(r.medical_aid_amount ?? 0),
    startDate: String(r.start_date ?? ''),
    endDate: String(r.end_date ?? ''),
    status: (r.status as PayrollStaff['status']) ?? 'active',
    notes: String(r.notes ?? ''),
    createdAt: String(r.created_at ?? ''),
    updatedAt: String(r.updated_at ?? ''),
  }), []);
  return useRealtimeTable<PayrollStaff>('payroll_staff', map, filters);
}

export function usePayrollRuns() {
  const filters = useSchoolFilter();
  const map = useCallback((r: Record<string, unknown>): PayrollRun => ({
    id: String(r.id),
    schoolId: r.school_id ? String(r.school_id) : undefined,
    payPeriodLabel: String(r.pay_period_label ?? ''),
    periodStart: String(r.period_start ?? ''),
    periodEnd: String(r.period_end ?? ''),
    payDate: String(r.pay_date ?? ''),
    status: (r.status as PayrollRun['status']) ?? 'draft',
    totalGross: Number(r.total_gross ?? 0),
    totalDeductions: Number(r.total_deductions ?? 0),
    totalNet: Number(r.total_net ?? 0),
    employeeCount: Number(r.employee_count ?? 0),
    notes: String(r.notes ?? ''),
    createdBy: r.created_by ? String(r.created_by) : undefined,
    processedAt: r.processed_at ? String(r.processed_at) : undefined,
    createdAt: String(r.created_at ?? ''),
  }), []);
  return useRealtimeTable<PayrollRun>('payroll_runs', map, filters);
}

export function usePayrollPayslips() {
  const filters = useSchoolFilter();
  const map = useCallback((r: Record<string, unknown>): PayrollPayslip => ({
    id: String(r.id),
    schoolId: r.school_id ? String(r.school_id) : undefined,
    runId: String(r.run_id ?? ''),
    staffId: String(r.staff_id ?? ''),
    basicSalary: Number(r.basic_salary ?? 0),
    overtimeHours: Number(r.overtime_hours ?? 0),
    overtimeRate: Number(r.overtime_rate ?? 0),
    overtimeAmount: Number(r.overtime_amount ?? 0),
    commissionAmount: Number(r.commission_amount ?? 0),
    allowances: Array.isArray(r.allowances) ? (r.allowances as { name: string; amount: number }[]) : [],
    bonus: Number(r.bonus ?? 0),
    grossPay: Number(r.gross_pay ?? 0),
    paye: Number(r.paye ?? 0),
    uifEmployee: Number(r.uif_employee ?? 0),
    uifEmployer: Number(r.uif_employer ?? 0),
    pensionEmployee: Number(r.pension_employee ?? 0),
    pensionEmployer: Number(r.pension_employer ?? 0),
    medicalAid: Number(r.medical_aid ?? 0),
    otherDeductions: Array.isArray(r.other_deductions) ? (r.other_deductions as { name: string; amount: number }[]) : [],
    totalDeductions: Number(r.total_deductions ?? 0),
    netPay: Number(r.net_pay ?? 0),
    leaveDaysTaken: Number(r.leave_days_taken ?? 0),
    leaveDaysBalance: Number(r.leave_days_balance ?? 0),
    status: (r.status as PayrollPayslip['status']) ?? 'draft',
    paymentReference: String(r.payment_reference ?? ''),
    notes: String(r.notes ?? ''),
    createdAt: String(r.created_at ?? ''),
  }), []);
  return useRealtimeTable<PayrollPayslip>('payroll_payslips', map, filters);
}

export function usePayrollLineItems() {
  const filters = useSchoolFilter();
  const map = useCallback((r: Record<string, unknown>): PayrollLineItem => ({
    id: String(r.id),
    schoolId: r.school_id ? String(r.school_id) : undefined,
    staffId: String(r.staff_id ?? ''),
    itemType: (r.item_type as PayrollLineItem['itemType']) ?? 'allowance',
    name: String(r.name ?? ''),
    amount: Number(r.amount ?? 0),
    isPercentage: Boolean(r.is_percentage ?? false),
    recurring: Boolean(r.recurring ?? true),
    active: Boolean(r.active ?? true),
    createdAt: String(r.created_at ?? ''),
  }), []);
  return useRealtimeTable<PayrollLineItem>('payroll_line_items', map, filters);
}

export function useClassroomSessions() {
  const filters = useSchoolFilter();
  const map = useCallback((r: Record<string, unknown>): ClassroomSession => ({
    id: String(r.id),
    schoolId: r.school_id ? String(r.school_id) : undefined,
    teacherId: r.teacher_id ? String(r.teacher_id) : undefined,
    teacherName: String(r.teacher_name ?? ''),
    grade: String(r.grade ?? ''),
    subject: String(r.subject ?? ''),
    title: String(r.title ?? ''),
    description: r.description ? String(r.description) : undefined,
    status: (r.status as ClassroomSession['status']) ?? 'scheduled',
    scheduledAt: r.scheduled_at ? String(r.scheduled_at) : undefined,
    startedAt: r.started_at ? String(r.started_at) : undefined,
    endedAt: r.ended_at ? String(r.ended_at) : undefined,
    boardState: Array.isArray(r.board_state) ? (r.board_state as DrawStroke[]) : [],
    createdAt: String(r.created_at ?? ''),
  }), []);
  return useRealtimeTable<ClassroomSession>('classroom_sessions', map, filters);
}

/* ─── Homework hooks ─── */
import type { Homework, HomeworkSubmission } from '@/types';

export function useHomework(targetGrade?: string) {
  const schoolFilter = useSchoolFilter();
  const filters = useMemo(() => targetGrade
    ? { ...schoolFilter, target_grade: targetGrade }
    : schoolFilter,
  [schoolFilter, targetGrade]);
  const map = useCallback((r: Record<string, unknown>): Homework => ({
    id: String(r.id),
    schoolId: r.school_id ? String(r.school_id) : undefined,
    title: String(r.title ?? ''),
    subject: String(r.subject ?? ''),
    targetGrade: String(r.target_grade ?? ''),
    term: String(r.term ?? ''),
    dueDate: r.due_date ? String(r.due_date) : undefined,
    timeLimitMinutes: r.time_limit_minutes != null ? Number(r.time_limit_minutes) : undefined,
    instructions: r.instructions ? String(r.instructions) : undefined,
    status: (r.status as Homework['status']) ?? 'draft',
    totalMarks: Number(r.total_marks ?? 0),
    questionCount: Number(r.question_count ?? 0),
    createdBy: r.created_by ? String(r.created_by) : undefined,
    createdAt: String(r.created_at ?? ''),
  }), []);
  return useRealtimeTable<Homework>('homework', map, filters);
}

export function useHomeworkSubmissions(homeworkId?: string, studentId?: string) {
  const schoolFilter = useSchoolFilter();
  const filters = useMemo(() => {
    if (homeworkId && studentId) return { homework_id: homeworkId, student_id: studentId };
    if (studentId) return { student_id: studentId };
    if (homeworkId) return { homework_id: homeworkId };
    return schoolFilter;
  }, [homeworkId, studentId, schoolFilter]);
  const map = useCallback((r: Record<string, unknown>): HomeworkSubmission => ({
    id: String(r.id),
    homeworkId: String(r.homework_id),
    studentId: String(r.student_id),
    schoolId: r.school_id ? String(r.school_id) : undefined,
    answers: (r.answers as Record<string, string>) ?? {},
    autoScore: r.auto_score != null ? Number(r.auto_score) : undefined,
    maxScore: r.max_score != null ? Number(r.max_score) : undefined,
    percentage: r.percentage != null ? Number(r.percentage) : undefined,
    status: (r.status as HomeworkSubmission['status']) ?? 'submitted',
    submittedAt: String(r.submitted_at ?? ''),
    createdAt: String(r.created_at ?? ''),
  }), []);
  return useRealtimeTable<HomeworkSubmission>('homework_submissions', map, filters);
}

export function useAbsenceRequests() {
  const filters = useSchoolFilter();
  const map = useCallback((r: Record<string, unknown>): AbsenceRequest => ({
    id: String(r.id),
    schoolId: r.school_id ? String(r.school_id) : undefined,
    studentId: String(r.student_id ?? ''),
    parentId: String(r.parent_id ?? ''),
    startDate: String(r.start_date ?? ''),
    endDate: String(r.end_date ?? ''),
    reason: String(r.reason ?? ''),
    supportingDocs: r.supporting_docs ? String(r.supporting_docs) : undefined,
    status: (r.status as AbsenceRequest['status']) ?? 'pending',
    reviewedBy: r.reviewed_by ? String(r.reviewed_by) : undefined,
    reviewNotes: r.review_notes ? String(r.review_notes) : undefined,
    reviewedAt: r.reviewed_at ? String(r.reviewed_at) : undefined,
    createdAt: String(r.created_at ?? ''),
  }), []);
  return useRealtimeTable<AbsenceRequest>('absence_requests', map, filters);
}

export function useAssetLoans() {
  const filters = useSchoolFilter();
  const map = useCallback((r: Record<string, unknown>): AssetLoan => ({
    id: String(r.id),
    schoolId: r.school_id ? String(r.school_id) : undefined,
    studentId: String(r.student_id ?? ''),
    assetName: String(r.asset_name ?? ''),
    assetType: (r.asset_type as AssetLoan['assetType']) ?? 'other',
    serialNumber: String(r.serial_number ?? ''),
    borrowedDate: String(r.borrowed_date ?? ''),
    dueDate: String(r.due_date ?? ''),
    returnedDate: String(r.returned_date ?? ''),
    conditionOut: (r.condition_out as AssetLoan['conditionOut']) ?? 'good',
    conditionIn: r.condition_in ? String(r.condition_in) : '',
    notes: String(r.notes ?? ''),
    createdBy: r.created_by ? String(r.created_by) : undefined,
    createdAt: String(r.created_at ?? ''),
  }), []);
  return useRealtimeTable<AssetLoan>('asset_loans', map, filters);
}

export function useStaffLeave() {
  const filters = useSchoolFilter();
  const map = useCallback((r: Record<string, unknown>): StaffLeave => ({
    id: String(r.id),
    schoolId: r.school_id ? String(r.school_id) : undefined,
    teacherId: String(r.teacher_id ?? ''),
    leaveType: (r.leave_type as StaffLeave['leaveType']) ?? 'other',
    startDate: String(r.start_date ?? ''),
    endDate: String(r.end_date ?? ''),
    reason: String(r.reason ?? ''),
    status: (r.status as StaffLeave['status']) ?? 'pending',
    substituteId: r.substitute_id ? String(r.substitute_id) : undefined,
    reviewedBy: r.reviewed_by ? String(r.reviewed_by) : undefined,
    reviewNotes: String(r.review_notes ?? ''),
    reviewedAt: r.reviewed_at ? String(r.reviewed_at) : undefined,
    createdAt: String(r.created_at ?? ''),
  }), []);
  return useRealtimeTable<StaffLeave>('staff_leave', map, filters);
}

export function useDigitalLibrary() {
  const filters = useSchoolFilter();
  const map = useCallback((r: Record<string, unknown>): LibraryItem => ({
    id: String(r.id),
    schoolId: r.school_id ? String(r.school_id) : undefined,
    title: String(r.title ?? ''),
    category: (r.category as LibraryItem['category']) ?? 'other',
    subject: String(r.subject ?? ''),
    grade: String(r.grade ?? ''),
    description: String(r.description ?? ''),
    fileUrl: String(r.file_url ?? ''),
    fileName: String(r.file_name ?? ''),
    fileSize: Number(r.file_size ?? 0),
    uploadedBy: r.uploaded_by ? String(r.uploaded_by) : undefined,
    downloads: Number(r.downloads ?? 0),
    createdAt: String(r.created_at ?? ''),
  }), []);
  return useRealtimeTable<LibraryItem>('digital_library', map, filters);
}

/* ─── Discipline / Incident hooks ─── */

export function useDisciplineIncidents() {
  const filters = useSchoolFilter();
  const map = useCallback((r: Record<string, unknown>): DisciplineIncident => ({
    id: String(r.id),
    schoolId: r.school_id ? String(r.school_id) : undefined,
    studentId: String(r.student_id ?? ''),
    incidentType: (r.incident_type as DisciplineIncident['incidentType']) ?? 'other',
    severity: (r.severity as DisciplineIncident['severity']) ?? 'minor',
    description: String(r.description ?? ''),
    location: String(r.location ?? ''),
    dateOfIncident: String(r.date_of_incident ?? ''),
    witnesses: String(r.witnesses ?? ''),
    actionTaken: (r.action_taken as DisciplineIncident['actionTaken']) ?? 'none',
    demeritPoints: Number(r.demerit_points ?? 0),
    parentNotified: Boolean(r.parent_notified),
    parentNotifiedDate: r.parent_notified_date ? String(r.parent_notified_date) : undefined,
    followUpDate: r.follow_up_date ? String(r.follow_up_date) : undefined,
    followUpNotes: r.follow_up_notes ? String(r.follow_up_notes) : undefined,
    status: (r.status as DisciplineIncident['status']) ?? 'open',
    reportedBy: r.reported_by ? String(r.reported_by) : undefined,
    resolvedBy: r.resolved_by ? String(r.resolved_by) : undefined,
    resolvedAt: r.resolved_at ? String(r.resolved_at) : undefined,
    createdAt: String(r.created_at ?? ''),
  }), []);
  return useRealtimeTable<DisciplineIncident>('discipline_incidents', map, filters);
}

/* ─── Extracurricular / Club hooks ─── */

export function useExtracurriculars() {
  const filters = useSchoolFilter();
  const map = useCallback((r: Record<string, unknown>): Extracurricular => ({
    id: String(r.id),
    schoolId: r.school_id ? String(r.school_id) : undefined,
    name: String(r.name ?? ''),
    category: (r.category as Extracurricular['category']) ?? 'other',
    description: String(r.description ?? ''),
    coachId: r.coach_id ? String(r.coach_id) : undefined,
    coachName: r.coach_name ? String(r.coach_name) : undefined,
    meetingDay: String(r.meeting_day ?? ''),
    meetingTime: String(r.meeting_time ?? ''),
    venue: String(r.venue ?? ''),
    maxMembers: Number(r.max_members ?? 30),
    currentMembers: Number(r.current_members ?? 0),
    status: (r.status as Extracurricular['status']) ?? 'active',
    season: r.season ? String(r.season) : undefined,
    createdAt: String(r.created_at ?? ''),
  }), []);
  return useRealtimeTable<Extracurricular>('extracurriculars', map, filters);
}

export function useClubMembers(clubId?: string) {
  const schoolFilter = useSchoolFilter();
  const filters = useMemo(() => {
    if (clubId) return { club_id: clubId };
    return schoolFilter;
  }, [clubId, schoolFilter]);
  const map = useCallback((r: Record<string, unknown>): ClubMember => ({
    id: String(r.id),
    schoolId: r.school_id ? String(r.school_id) : undefined,
    clubId: String(r.club_id ?? ''),
    studentId: String(r.student_id ?? ''),
    role: (r.role as ClubMember['role']) ?? 'member',
    joinedDate: String(r.joined_date ?? ''),
    status: (r.status as ClubMember['status']) ?? 'active',
    createdAt: String(r.created_at ?? ''),
  }), []);
  return useRealtimeTable<ClubMember>('club_members', map, filters);
}

export function useClubEvents(clubId?: string) {
  const schoolFilter = useSchoolFilter();
  const filters = useMemo(() => {
    if (clubId) return { club_id: clubId };
    return schoolFilter;
  }, [clubId, schoolFilter]);
  const map = useCallback((r: Record<string, unknown>): ClubEvent => ({
    id: String(r.id),
    schoolId: r.school_id ? String(r.school_id) : undefined,
    clubId: String(r.club_id ?? ''),
    title: String(r.title ?? ''),
    eventType: (r.event_type as ClubEvent['eventType']) ?? 'other',
    date: String(r.date ?? ''),
    startTime: String(r.start_time ?? ''),
    endTime: String(r.end_time ?? ''),
    venue: String(r.venue ?? ''),
    opponent: r.opponent ? String(r.opponent) : undefined,
    result: r.result ? String(r.result) : undefined,
    notes: String(r.notes ?? ''),
    status: (r.status as ClubEvent['status']) ?? 'scheduled',
    createdAt: String(r.created_at ?? ''),
  }), []);
  return useRealtimeTable<ClubEvent>('club_events', map, filters);
}

/* ─── ICASS Config hook ─── */

export function useIcassConfigs(grade?: string, subject?: string) {
  const schoolFilter = useSchoolFilter();
  const filters = useMemo(() => {
    const f: Record<string, string> = {};
    if (schoolFilter) Object.entries(schoolFilter).forEach(([k, v]) => { f[k] = v; });
    if (grade) f.grade = grade;
    if (subject) f.subject = subject;
    return Object.keys(f).length > 0 ? f : undefined;
  }, [grade, subject, schoolFilter]);
  const map = useCallback((r: Record<string, unknown>): IcassConfig => ({
    id: String(r.id),
    schoolId: r.school_id ? String(r.school_id) : undefined,
    grade: String(r.grade ?? ''),
    subject: String(r.subject ?? ''),
    term: String(r.term ?? ''),
    assessmentType: String(r.assessment_type ?? ''),
    taskNumber: Number(r.task_number ?? 1),
    weight: Number(r.weight ?? 0),
    description: String(r.description ?? ''),
    createdAt: String(r.created_at ?? ''),
  }), []);
  return useRealtimeTable<IcassConfig>('icass_configs', map, filters);
}

/* ─── CAPS Topics hook ─── */
export function useCapsTopics() {
  const filters = useSchoolFilter();
  const map = useCallback((r: Record<string, unknown>): CapsTopic => ({
    id: String(r.id),
    schoolId: r.school_id ? String(r.school_id) : undefined,
    subject: String(r.subject ?? ''),
    grade: String(r.grade ?? ''),
    term: Number(r.term ?? 1),
    topic: String(r.topic ?? ''),
    subtopic: String(r.subtopic ?? ''),
    hoursAllocated: Number(r.hours_allocated ?? 0),
    hoursCompleted: Number(r.hours_completed ?? 0),
    status: (r.status as CapsTopic['status']) ?? 'not_started',
    teacherId: r.teacher_id ? String(r.teacher_id) : undefined,
    notes: String(r.notes ?? ''),
    createdAt: String(r.created_at ?? ''),
  }), []);
  return useRealtimeTable<CapsTopic>('caps_topics', map, filters);
}

/* ─── SBA Tasks hook ─── */
export function useSbaTasks() {
  const filters = useSchoolFilter();
  const map = useCallback((r: Record<string, unknown>): SbaTask => ({
    id: String(r.id),
    schoolId: r.school_id ? String(r.school_id) : undefined,
    subject: String(r.subject ?? ''),
    grade: String(r.grade ?? ''),
    term: Number(r.term ?? 1),
    taskName: String(r.task_name ?? ''),
    taskType: (r.task_type as SbaTask['taskType']) ?? 'test',
    weighting: Number(r.weighting ?? 0),
    maxMarks: Number(r.max_marks ?? 100),
    dueDate: String(r.due_date ?? ''),
    status: (r.status as SbaTask['status']) ?? 'upcoming',
    teacherId: r.teacher_id ? String(r.teacher_id) : undefined,
    phase: (r.phase as SbaTask['phase']) ?? 'fet',
    createdAt: String(r.created_at ?? ''),
  }), []);
  return useRealtimeTable<SbaTask>('sba_tasks', map, filters);
}

/* ─── SBA Marks hook ─── */
export function useSbaMarks() {
  const map = useCallback((r: Record<string, unknown>): SbaMark => ({
    id: String(r.id),
    sbaTaskId: String(r.sba_task_id ?? ''),
    studentId: String(r.student_id ?? ''),
    marksObtained: Number(r.marks_obtained ?? 0),
    comment: String(r.comment ?? ''),
    createdAt: String(r.created_at ?? ''),
  }), []);
  return useRealtimeTable<SbaMark>('sba_marks', map);
}

/* ─── Term Calendar hook ─── */
export function useTermCalendar() {
  const filters = useSchoolFilter();
  const map = useCallback((r: Record<string, unknown>): TermCalendar => ({
    id: String(r.id),
    schoolId: r.school_id ? String(r.school_id) : undefined,
    year: Number(r.year ?? new Date().getFullYear()),
    term: Number(r.term ?? 1),
    startDate: String(r.start_date ?? ''),
    endDate: String(r.end_date ?? ''),
    examStart: String(r.exam_start ?? ''),
    examEnd: String(r.exam_end ?? ''),
    createdAt: String(r.created_at ?? ''),
  }), []);
  return useRealtimeTable<TermCalendar>('term_calendar', map, filters);
}

/* ─── School Events hook ─── */
export function useSchoolEvents() {
  const filters = useSchoolFilter();
  const map = useCallback((r: Record<string, unknown>): SchoolEvent => ({
    id: String(r.id),
    schoolId: r.school_id ? String(r.school_id) : undefined,
    title: String(r.title ?? ''),
    date: String(r.date ?? ''),
    endDate: String(r.end_date ?? ''),
    eventType: (r.event_type as SchoolEvent['eventType']) ?? 'general',
    description: String(r.description ?? ''),
    createdAt: String(r.created_at ?? ''),
  }), []);
  return useRealtimeTable<SchoolEvent>('school_events', map, filters);
}

/* ─── NSNP Records hook ─── */
export function useNsnpRecords() {
  const filters = useSchoolFilter();
  const map = useCallback((r: Record<string, unknown>): NsnpRecord => ({
    id: String(r.id),
    schoolId: r.school_id ? String(r.school_id) : undefined,
    date: String(r.date ?? ''),
    mealType: (r.meal_type as NsnpRecord['mealType']) ?? 'lunch',
    learnersFed: Number(r.learners_fed ?? 0),
    menuItem: String(r.menu_item ?? ''),
    supplier: String(r.supplier ?? ''),
    cost: Number(r.cost ?? 0),
    notes: String(r.notes ?? ''),
    recordedBy: r.recorded_by ? String(r.recorded_by) : undefined,
    createdAt: String(r.created_at ?? ''),
  }), []);
  return useRealtimeTable<NsnpRecord>('nsnp_records', map, filters);
}

/* ─── Transport Routes hook ─── */
export function useTransportRoutes() {
  const filters = useSchoolFilter();
  const map = useCallback((r: Record<string, unknown>): TransportRoute => ({
    id: String(r.id),
    schoolId: r.school_id ? String(r.school_id) : undefined,
    routeName: String(r.route_name ?? ''),
    operatorName: String(r.operator_name ?? ''),
    operatorPhone: String(r.operator_phone ?? ''),
    vehicleReg: String(r.vehicle_reg ?? ''),
    capacity: Number(r.capacity ?? 0),
    status: (r.status as TransportRoute['status']) ?? 'active',
    pickupTime: String(r.pickup_time ?? ''),
    dropoffTime: String(r.dropoff_time ?? ''),
    createdAt: String(r.created_at ?? ''),
  }), []);
  return useRealtimeTable<TransportRoute>('transport_routes', map, filters);
}

/* ─── Transport Passengers hook ─── */
export function useTransportPassengers() {
  const map = useCallback((r: Record<string, unknown>): TransportPassenger => ({
    id: String(r.id),
    routeId: String(r.route_id ?? ''),
    studentId: String(r.student_id ?? ''),
    pickupPoint: String(r.pickup_point ?? ''),
    emergencyContact: String(r.emergency_contact ?? ''),
    emergencyPhone: String(r.emergency_phone ?? ''),
    notes: String(r.notes ?? ''),
    createdAt: String(r.created_at ?? ''),
  }), []);
  return useRealtimeTable<TransportPassenger>('transport_passengers', map);
}

/* ─── Subject Choices hook ─── */
export function useSubjectChoices() {
  const filters = useSchoolFilter();
  const map = useCallback((r: Record<string, unknown>): SubjectChoice => ({
    id: String(r.id),
    schoolId: r.school_id ? String(r.school_id) : undefined,
    studentId: String(r.student_id ?? ''),
    year: Number(r.year ?? new Date().getFullYear()),
    stream: (r.stream as SubjectChoice['stream']) ?? 'general',
    compulsorySubjects: Array.isArray(r.compulsory_subjects) ? (r.compulsory_subjects as string[]) : [],
    electiveSubjects: Array.isArray(r.elective_subjects) ? (r.elective_subjects as string[]) : [],
    parentConsent: Boolean(r.parent_consent),
    parentConsentDate: String(r.parent_consent_date ?? ''),
    status: (r.status as SubjectChoice['status']) ?? 'pending',
    counselorNotes: String(r.counselor_notes ?? ''),
    createdAt: String(r.created_at ?? ''),
  }), []);
  return useRealtimeTable<SubjectChoice>('subject_choices', map, filters);
}

/* ─── Career Assessments hook ─── */
export function useCareerAssessments() {
  const filters = useSchoolFilter();
  const map = useCallback((r: Record<string, unknown>): CareerAssessment => ({
    id: String(r.id),
    schoolId: r.school_id ? String(r.school_id) : undefined,
    studentId: String(r.student_id ?? ''),
    assessmentType: (r.assessment_type as CareerAssessment['assessmentType']) ?? 'aptitude',
    results: (r.results as Record<string, unknown>) ?? {},
    recommendedCareers: Array.isArray(r.recommended_careers) ? (r.recommended_careers as string[]) : [],
    recommendedProgrammes: Array.isArray(r.recommended_programmes) ? (r.recommended_programmes as string[]) : [],
    counselorId: r.counselor_id ? String(r.counselor_id) : undefined,
    notes: String(r.notes ?? ''),
    createdAt: String(r.created_at ?? ''),
  }), []);
  return useRealtimeTable<CareerAssessment>('career_assessments', map, filters);
}

/* ─── TVET Programmes hook ─── */
export function useTvetProgrammes() {
  const filters = useSchoolFilter();
  const map = useCallback((r: Record<string, unknown>): TvetProgramme => ({
    id: String(r.id),
    schoolId: r.school_id ? String(r.school_id) : undefined,
    programmeName: String(r.programme_name ?? ''),
    programmeType: (r.programme_type as TvetProgramme['programmeType']) ?? 'ncv',
    nqfLevel: Number(r.nqf_level ?? 0),
    durationMonths: Number(r.duration_months ?? 12),
    department: String(r.department ?? ''),
    status: (r.status as TvetProgramme['status']) ?? 'active',
    createdAt: String(r.created_at ?? ''),
  }), []);
  return useRealtimeTable<TvetProgramme>('tvet_programmes', map, filters);
}

/* ─── TVET Enrolments hook ─── */
export function useTvetEnrolments() {
  const filters = useSchoolFilter();
  const map = useCallback((r: Record<string, unknown>): TvetEnrolment => ({
    id: String(r.id),
    schoolId: r.school_id ? String(r.school_id) : undefined,
    programmeId: String(r.programme_id ?? ''),
    studentId: String(r.student_id ?? ''),
    level: String(r.level ?? ''),
    startDate: String(r.start_date ?? ''),
    expectedEnd: String(r.expected_end ?? ''),
    status: (r.status as TvetEnrolment['status']) ?? 'active',
    modulesCompleted: Number(r.modules_completed ?? 0),
    modulesTotal: Number(r.modules_total ?? 0),
    createdAt: String(r.created_at ?? ''),
  }), []);
  return useRealtimeTable<TvetEnrolment>('tvet_enrolments', map, filters);
}

/* ─── WIL Placements hook ─── */
export function useWilPlacements() {
  const filters = useSchoolFilter();
  const map = useCallback((r: Record<string, unknown>): WilPlacement => ({
    id: String(r.id),
    schoolId: r.school_id ? String(r.school_id) : undefined,
    studentId: String(r.student_id ?? ''),
    companyName: String(r.company_name ?? ''),
    companyAddress: String(r.company_address ?? ''),
    supervisorName: String(r.supervisor_name ?? ''),
    supervisorPhone: String(r.supervisor_phone ?? ''),
    supervisorEmail: String(r.supervisor_email ?? ''),
    startDate: String(r.start_date ?? ''),
    endDate: String(r.end_date ?? ''),
    totalHoursRequired: Number(r.total_hours_required ?? 0),
    status: (r.status as WilPlacement['status']) ?? 'pending',
    createdAt: String(r.created_at ?? ''),
  }), []);
  return useRealtimeTable<WilPlacement>('wil_placements', map, filters);
}

/* ─── WIL Log Entries hook ─── */
export function useWilLogEntries() {
  const filters = useSchoolFilter();
  const map = useCallback((r: Record<string, unknown>): WilLogEntry => ({
    id: String(r.id),
    schoolId: r.school_id ? String(r.school_id) : undefined,
    placementId: String(r.placement_id ?? ''),
    date: String(r.date ?? ''),
    hours: Number(r.hours ?? 0),
    tasksPerformed: String(r.tasks_performed ?? ''),
    skillsPracticed: Array.isArray(r.skills_practiced) ? (r.skills_practiced as string[]) : [],
    supervisorSigned: Boolean(r.supervisor_signed),
    studentReflection: String(r.student_reflection ?? ''),
    createdAt: String(r.created_at ?? ''),
  }), []);
  return useRealtimeTable<WilLogEntry>('wil_log_entries', map, filters);
}

/* ─── Bursary Applications hook ─── */
export function useBursaryApplications() {
  const filters = useSchoolFilter();
  const map = useCallback((r: Record<string, unknown>): BursaryApplication => ({
    id: String(r.id),
    schoolId: r.school_id ? String(r.school_id) : undefined,
    studentId: String(r.student_id ?? ''),
    bursaryType: (r.bursary_type as BursaryApplication['bursaryType']) ?? 'other',
    providerName: String(r.provider_name ?? ''),
    referenceNumber: String(r.reference_number ?? ''),
    amount: Number(r.amount ?? 0),
    year: Number(r.year ?? new Date().getFullYear()),
    status: (r.status as BursaryApplication['status']) ?? 'applied',
    documentsSubmitted: Array.isArray(r.documents_submitted) ? (r.documents_submitted as string[]) : [],
    documentsRequired: Array.isArray(r.documents_required) ? (r.documents_required as string[]) : [],
    notes: String(r.notes ?? ''),
    createdAt: String(r.created_at ?? ''),
  }), []);
  return useRealtimeTable<BursaryApplication>('bursary_applications', map, filters);
}
