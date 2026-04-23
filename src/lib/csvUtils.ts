import type { Student, AcademicRecord } from '@/types';

/* ── CSV column definitions ──────────────────────────── */

const CSV_COLUMNS = [
  { header: 'Name',              field: 'name' },
  { header: 'Email',             field: 'email' },
  { header: 'Grade',             field: 'grade' },
  { header: 'Status',            field: 'status' },
  { header: 'Date of Birth',     field: 'dateOfBirth' },
  { header: 'Gender',            field: 'gender' },
  { header: 'ID Number',         field: 'idNumber' },
  { header: 'Phone',             field: 'phone' },
  { header: 'Subjects',          field: 'subjects' },
  { header: 'Home Language',     field: 'homeLanguage' },
  { header: 'Parent Name',       field: 'parentName' },
  { header: 'Parent Email',      field: 'parentEmail' },
  { header: 'Parent Phone',      field: 'parentPhone' },
  { header: 'Parent Relationship', field: 'parentRelationship' },
  { header: 'Address',           field: 'address' },
  { header: 'City',              field: 'city' },
  { header: 'Province',          field: 'province' },
  { header: 'Postal Code',       field: 'postalCode' },
  { header: 'Medical Aid',       field: 'medicalAid' },
  { header: 'Allergies',         field: 'allergies' },
] as const;

/* ── helpers ─────────────────────────────────────────── */

function escapeCsv(val: string): string {
  if (val.includes(',') || val.includes('"') || val.includes('\n')) {
    return `"${val.replace(/"/g, '""')}"`;
  }
  return val;
}

function cellValue(student: Student, field: string): string {
  const v = (student as unknown as Record<string, unknown>)[field];
  if (Array.isArray(v)) return v.join('; ');
  return v != null ? String(v) : '';
}

/* ── Export ───────────────────────────────────────────── */

export function exportStudentsCsv(students: Student[], filename?: string) {
  const header = CSV_COLUMNS.map(c => escapeCsv(c.header)).join(',');
  const rows = students.map(s =>
    CSV_COLUMNS.map(c => escapeCsv(cellValue(s, c.field))).join(',')
  );
  const csv = [header, ...rows].join('\r\n');

  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' }); // BOM for Excel
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename ?? `students-export-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/* ── Import / Parse ──────────────────────────────────── */

// Header name → DB column mapping (snake_case)
// Multiple aliases per column so user CSVs are more likely to match
const HEADER_TO_DB: Record<string, string> = {
  'name':                 'name',
  'student name':         'name',
  'full name':            'name',
  'learner name':         'name',
  'email':                'email',
  'email address':        'email',
  'student email':        'email',
  'grade':                'grade',
  'class':                'grade',
  'level':                'grade',
  'status':               'status',
  'date of birth':        'date_of_birth',
  'dob':                  'date_of_birth',
  'birth date':           'date_of_birth',
  'date_of_birth':        'date_of_birth',
  'gender':               'gender',
  'sex':                  'gender',
  'id number':            'id_number',
  'id_number':            'id_number',
  'sa id':                'id_number',
  'identity number':      'id_number',
  'phone':                'phone',
  'phone number':         'phone',
  'cell':                 'phone',
  'cellphone':            'phone',
  'mobile':               'phone',
  'subjects':             'subjects',
  'home language':        'home_language',
  'home_language':        'home_language',
  'language':             'home_language',
  'parent name':          'parent_name',
  'parent_name':          'parent_name',
  'guardian name':        'parent_name',
  'parent email':         'parent_email',
  'parent_email':         'parent_email',
  'guardian email':       'parent_email',
  'parent phone':         'parent_phone',
  'parent_phone':         'parent_phone',
  'guardian phone':       'parent_phone',
  'parent relationship':  'parent_relationship',
  'parent_relationship':  'parent_relationship',
  'relationship':         'parent_relationship',
  'address':              'address',
  'street address':       'address',
  'city':                 'city',
  'town':                 'city',
  'province':             'province',
  'state':                'province',
  'postal code':          'postal_code',
  'postal_code':          'postal_code',
  'zip code':             'postal_code',
  'zip':                  'postal_code',
  'medical aid':          'medical_aid',
  'medical_aid':          'medical_aid',
  'medical scheme':       'medical_aid',
  'allergies':            'allergies',
};

export interface ParsedImportRow {
  rowNum: number;
  data: Record<string, unknown>;
  errors: string[];
}

export interface CsvParseResult {
  rows: ParsedImportRow[];
  headers: string[];
  totalValid: number;
  totalInvalid: number;
}

function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') { current += '"'; i++; }
      else if (ch === '"') inQuotes = false;
      else current += ch;
    } else {
      if (ch === '"') inQuotes = true;
      else if (ch === ',') { cells.push(current.trim()); current = ''; }
      else current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

export function parseCsvFile(text: string): CsvParseResult {
  // Strip BOM and detect delimiter (comma vs semicolon vs tab)
  const clean = text.replace(/^\uFEFF/, '');
  const firstLine = clean.split(/\r?\n/)[0] ?? '';
  const commaCount = (firstLine.match(/,/g) || []).length;
  const semiCount = (firstLine.match(/;/g) || []).length;
  const tabCount = (firstLine.match(/\t/g) || []).length;
  // If semicolons or tabs are more common than commas in the header, convert them
  let normalized = clean;
  if (semiCount > commaCount && semiCount >= tabCount) {
    normalized = clean.replace(/;/g, ',');
  } else if (tabCount > commaCount && tabCount >= semiCount) {
    normalized = clean.replace(/\t/g, ',');
  }

  const lines = normalized.split(/\r?\n/).filter(l => l.trim());
  if (lines.length < 2) return { rows: [], headers: [], totalValid: 0, totalInvalid: 0 };

  const rawHeaders = parseCsvLine(lines[0]);
  const headers = rawHeaders.map(h => h.toLowerCase().trim());

  // Map header indexes to DB column names
  const colMap: { idx: number; dbCol: string }[] = [];
  headers.forEach((h, idx) => {
    const dbCol = HEADER_TO_DB[h];
    if (dbCol) colMap.push({ idx, dbCol });
  });

  const rows: ParsedImportRow[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cells = parseCsvLine(lines[i]);
    const data: Record<string, unknown> = {};
    const errors: string[] = [];

    colMap.forEach(({ idx, dbCol }) => {
      let val: unknown = cells[idx] ?? '';
      if (dbCol === 'subjects' && typeof val === 'string' && val) {
        val = (val as string).split(/;\s*/).filter(Boolean);
      }
      data[dbCol] = val;
    });

    // Validations
    if (!data.name || !(data.name as string).trim()) errors.push('Name is required');
    if (!data.email || !(data.email as string).trim()) errors.push('Email is required');
    if (!data.grade || !(data.grade as string).trim()) errors.push('Grade is required');

    // Default status & normalise to lowercase
    if (!data.status || !(data.status as string).trim()) data.status = 'active';
    const st = (data.status as string).toLowerCase();
    if (!['active', 'suspended', 'inactive'].includes(st)) {
      errors.push(`Invalid status "${data.status}"`);
    } else {
      data.status = st;
    }

    // Normalise gender to lowercase (CHECK constraint)
    if (data.gender && typeof data.gender === 'string') {
      data.gender = data.gender.toLowerCase();
      if (!['', 'male', 'female', 'other'].includes(data.gender as string)) data.gender = '';
    }
    // Normalise parent_relationship to lowercase (CHECK constraint)
    if (data.parent_relationship && typeof data.parent_relationship === 'string') {
      data.parent_relationship = data.parent_relationship.toLowerCase();
      if (!['', 'mother', 'father', 'guardian', 'other'].includes(data.parent_relationship as string)) data.parent_relationship = '';
    }
    // Ensure subjects is a proper array
    if (!data.subjects) data.subjects = [];
    if (typeof data.subjects === 'string') {
      data.subjects = (data.subjects as string).split(/;\s*/).filter(Boolean);
    }

    rows.push({ rowNum: i + 1, data, errors });
  }

  const totalValid = rows.filter(r => r.errors.length === 0).length;
  const totalInvalid = rows.filter(r => r.errors.length > 0).length;
  return { rows, headers: rawHeaders, totalValid, totalInvalid };
}

/* ── Generate template CSV ───────────────────────────── */

export function downloadImportTemplate() {
  const header = CSV_COLUMNS.map(c => escapeCsv(c.header)).join(',');
  const example = [
    'John Doe', 'john@example.com', '10', 'active',
    '2008-05-15', 'Male', '0805151234083', '0712345678',
    'Mathematics; English; Science', 'English',
    'Jane Doe', 'jane@example.com', '0719876543', 'Mother',
    '123 Main Street', 'Johannesburg', 'Gauteng', '2000',
    'Discovery', 'None',
  ].map(escapeCsv).join(',');
  const csv = [header, example].join('\r\n');

  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'student-import-template.csv';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/* ═══════════════════════════════════════════════════════
   MARKS / ACADEMIC RECORDS  CSV  utilities
   ═══════════════════════════════════════════════════════ */

const MARKS_CSV_COLUMNS = [
  { header: 'Student Name',    field: 'studentName'     },
  { header: 'Subject',         field: 'subject'         },
  { header: 'Assessment Type', field: 'assessmentType'  },
  { header: 'Title',           field: 'title'           },
  { header: 'Term',            field: 'term'            },
  { header: 'Date',            field: 'date'            },
  { header: 'Marks Obtained',  field: 'marksObtained'   },
  { header: 'Total Marks',     field: 'totalMarks'      },
  { header: 'Percentage',      field: 'percentage'      },
  { header: 'Achievement Level', field: 'achievementLevel' },
  { header: 'Weight',          field: 'weight'          },
  { header: 'Notes',           field: 'notes'           },
] as const;

/* ── Export marks to CSV ─────────────────────────────── */
export function exportMarksCsv(
  records: (AcademicRecord & { studentName?: string })[],
  filename?: string,
) {
  const header = MARKS_CSV_COLUMNS.map(c => escapeCsv(c.header)).join(',');
  const rows = records.map(r =>
    MARKS_CSV_COLUMNS.map(c => {
      const v = (r as unknown as Record<string, unknown>)[c.field];
      return escapeCsv(v != null ? String(v) : '');
    }).join(','),
  );
  const csv = [header, ...rows].join('\r\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename ?? `marks-export-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/* ── Download blank marks import template ─────────────── */
export function downloadMarksImportTemplate() {
  const header = [
    'Student Name', 'Subject', 'Assessment Type', 'Title',
    'Term', 'Date', 'Marks Obtained', 'Total Marks', 'Weight', 'Notes',
  ].map(escapeCsv).join(',');
  const example = [
    'John Doe', 'Mathematics', 'test', 'Test 1',
    'Term 1', new Date().toISOString().slice(0, 10),
    '72', '100', '1', '',
  ].map(escapeCsv).join(',');
  const csv = [header, example].join('\r\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'marks-import-template.csv';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/* ── Header aliases for import ──────────────────────── */
const MARKS_HEADER_MAP: Record<string, string> = {
  'student name':    'student_name',
  'studentsname':    'student_name',
  'name':            'student_name',
  'learner':         'student_name',
  'learner name':    'student_name',
  'subject':         'subject',
  'assessment type': 'assessment_type',
  'assessment_type': 'assessment_type',
  'type':            'assessment_type',
  'title':           'title',
  'assessment title':'title',
  'term':            'term',
  'date':            'date',
  'marks obtained':  'marks_obtained',
  'marks_obtained':  'marks_obtained',
  'obtained':        'marks_obtained',
  'mark':            'marks_obtained',
  'marks':           'marks_obtained',
  'total marks':     'total_marks',
  'total_marks':     'total_marks',
  'total':           'total_marks',
  'out of':          'total_marks',
  'weight':          'weight',
  'weighting':       'weight',
  'notes':           'notes',
  'comment':         'notes',
  'comments':        'notes',
};

export interface ParsedMarkRow {
  rowNum: number;
  data: Record<string, unknown>;
  errors: string[];
}

export interface MarksCsvParseResult {
  rows: ParsedMarkRow[];
  headers: string[];
  totalValid: number;
  totalInvalid: number;
}

export function parseMarksCsvFile(text: string): MarksCsvParseResult {
  const clean = text.replace(/^\uFEFF/, '');
  const firstLine = clean.split(/\r?\n/)[0] ?? '';
  const commaCount = (firstLine.match(/,/g) || []).length;
  const semiCount  = (firstLine.match(/;/g) || []).length;
  const tabCount   = (firstLine.match(/\t/g) || []).length;
  let normalized = clean;
  if (semiCount > commaCount && semiCount >= tabCount) normalized = clean.replace(/;/g, ',');
  else if (tabCount > commaCount && tabCount >= semiCount) normalized = clean.replace(/\t/g, ',');

  const lines = normalized.split(/\r?\n/).filter(l => l.trim());
  if (lines.length < 2) return { rows: [], headers: [], totalValid: 0, totalInvalid: 0 };

  const rawHeaders = parseCsvLine(lines[0]);
  const headers = rawHeaders.map(h => h.toLowerCase().trim());

  const colMap: { idx: number; dbCol: string }[] = [];
  headers.forEach((h, idx) => {
    const dbCol = MARKS_HEADER_MAP[h];
    if (dbCol) colMap.push({ idx, dbCol });
  });

  const validAssessmentTypes = ['test','exam','assignment','project','practical','oral','investigation'];
  const validTerms = [
    'Term 1','Term 2','Term 3','Term 4',
    'Semester 1','Semester 2',
    'Trimester 1','Trimester 2','Trimester 3',
  ];

  const rows: ParsedMarkRow[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cells = parseCsvLine(lines[i]);
    const data: Record<string, unknown> = {};
    const errors: string[] = [];

    colMap.forEach(({ idx, dbCol }) => {
      data[dbCol] = cells[idx] ?? '';
    });

    // Validations
    if (!data.student_name || !(data.student_name as string).trim()) errors.push('Student Name is required');
    if (!data.subject || !(data.subject as string).trim()) errors.push('Subject is required');
    if (!data.title || !(data.title as string).trim()) errors.push('Title is required');

    // assessment_type normalisation
    const atype = ((data.assessment_type as string) ?? '').toLowerCase().trim();
    if (atype && !validAssessmentTypes.includes(atype)) {
      errors.push(`Invalid assessment type "${atype}". Use: ${validAssessmentTypes.join(', ')}`);
    } else {
      data.assessment_type = atype || 'test';
    }

    // term normalisation – try title-case "term 1" → "Term 1"
    if (data.term && typeof data.term === 'string') {
      const termRaw = (data.term as string).trim();
      const matched = validTerms.find(t => t.toLowerCase() === termRaw.toLowerCase());
      if (matched) data.term = matched;
      else if (termRaw) errors.push(`Invalid term "${termRaw}"`);
      else data.term = 'Term 1';
    } else {
      data.term = 'Term 1';
    }

    // numeric fields
    const marksObtained = parseFloat(data.marks_obtained as string);
    const totalMarks    = parseFloat(data.total_marks    as string);
    const weight        = parseFloat(data.weight         as string);

    if (isNaN(marksObtained)) errors.push('Marks Obtained must be a number');
    else data.marks_obtained = marksObtained;

    if (isNaN(totalMarks) || totalMarks <= 0) errors.push('Total Marks must be a positive number');
    else data.total_marks = totalMarks;

    data.weight = isNaN(weight) ? 1 : weight;

    rows.push({ rowNum: i + 1, data, errors });
  }

  const totalValid   = rows.filter(r => r.errors.length === 0).length;
  const totalInvalid = rows.filter(r => r.errors.length > 0).length;
  return { rows, headers: rawHeaders, totalValid, totalInvalid };
}
