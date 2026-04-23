/**
 * DHET TVET Examination Results File Parser
 *
 * Parses fixed-width text files distributed by the South African
 * Department of Higher Education and Training (DHET) to TVET colleges.
 *
 * File structure:
 *   Record type 1 = Header    (institution details)
 *   Record type 2 = Detail    (one subject result per line)
 *   Record type 9 = Footer    (record count for validation)
 *
 * Detail record layout (0-indexed):
 *   [0]      Record type           1 char
 *   [1-13]   Student ID number    13 chars
 *   [14-20]  Exam number           7 chars
 *   [21-22]  Unknown               2 chars
 *   [23-26]  Centre number         4 chars
 *   [27-32]  Provider code         6 chars
 *   [33-36]  Centre (repeat)       4 chars
 *   [37-38]  Assessment level      2 chars
 *   [39-45]  Qualification code    7 chars
 *   [46-47]  Curriculum year       2 chars
 *   [48-54]  Subject code          7 chars
 *   [55]     Paper / component     1 char
 *   [56-58]  Session code          3 chars
 *   [59-62]  Mark (0-padded)       4 chars   (0999 = absent)
 *   [63-64]  Result code           2 chars
 */

// ---------------------------------------------------------------------------
// Subject code → human-readable name (best-effort mapping, can be extended)
// ---------------------------------------------------------------------------
export const SUBJECT_MAP: Record<string, string> = {
  // ── 7-digit codes (full subject codes from result files) ──
  // Mathematics / Mathematical Literacy
  '0808008': 'Mathematics N2',
  '0808017': 'Mathematical Literacy L2',
  '0808060': 'Mathematical Literacy L2',
  '0808061': 'Mathematical Literacy L3',
  '0808038': 'Mathematical Literacy L4',
  '0808037': 'Mathematics L4',
  '0808006': 'Mathematics L3',
  '0808009': 'Mathematics L4',
  '0808003': 'Mathematics L2',
  '0808001': 'Mathematics L3',
  '0808800': 'Mathematics',
  '0808801': 'Mathematical Literacy',
  '0080060': 'Mathematical Literacy',
  '0809001': 'Mathematical Literacy L3',
  '0809002': 'Quantitative Literacy',

  // Languages
  '0819003': 'English FAL L2',
  '0806000': 'English FAL L3',
  '0806003': 'English FAL L4',
  '0250000': 'isiZulu FAL',
  '0020500': 'Second Additional Language',

  // Life Orientation
  '1603016': 'Life Orientation L2',
  '1603017': 'Life Orientation L3',
  '1603018': 'Life Orientation L4',
  '1603019': 'Life Orientation L2',

  // IT & Computer Science
  '1104187': 'Systems Analysis & Design L2',
  '1507040': 'Data Communication & Networking L2',
  '1101010': 'Applied IT L2',
  '0411051': 'Information Processing L2',
  '0411052': 'Information Processing L3',
  '1102203': 'Electronic Control & Digital Electronics',

  // Office Administration
  '0409003': 'Office Practice L2',
  '0409005': 'Office Data Processing L2',

  // Hospitality & Tourism
  '1507001': 'Hospitality Generics',
  '1507043': 'Client Services & Human Relations',
  '0040900': 'Hospitality Theory',
  '0408078': 'Tourism Operations',
  '1507004': 'Hospitality L4',

  // Engineering
  '1104041': 'Engineering Fundamentals L2',
  '1104043': 'Engineering Systems L2',
  '1108848': 'Electrical Principles & Practice L2',
  '1108849': 'Electrical Principles & Practice L3',
  '1150704': 'Engineering Drawing',

  // Other
  '0890272': 'Ancillary Health Care',
  '0805000': 'Physical Science',
  '0310032': 'Policing',
  '0311003': 'Safety in Society Programme',
  '0311880': 'Safety in Society',

  // ── 6-digit prefix fallbacks (matched when 7-digit not found) ──
  '080800': 'Mathematics',
  '080801': 'Mathematical Literacy',
  '080806': 'Mathematical Literacy',
  '080803': 'Mathematics',
  '081900': 'English FAL',
  '081901': 'Communication Skills',
  '160301': 'Life Orientation',
  '160302': 'Life Orientation',
  '041105': 'Information Processing',
  '041104': 'Applied IT',
  '110418': 'Systems Analysis & Design',
  '150704': 'Data Comm & Networking',
  '110101': 'Applied IT',
  '110404': 'Engineering Fundamentals',
  '110884': 'Electrical Principles & Practice',
  '150700': 'Hospitality',
  '040900': 'Office Practice / Tourism',
  '080600': 'English',
  '025000': 'African Language FAL',
  '080500': 'Physical Science',
  '080902': 'Computer Practice',
  '080900': 'Quantitative Literacy',
  '089027': 'Ancillary Health Care',
  '031100': 'Safety in Society',
  '031188': 'Security Operations',
  '110220': 'Workshop Practice',
  '150401': 'Education & Development',
};

export const QUAL_MAP: Record<string, string> = {
  '0211880': 'NCV: IT & Computer Science',
  '0508079': 'NCV: Office Administration',
  '0608080': 'NCV: Tourism',
  '0408078': 'NCV: Hospitality',
  '1108848': 'NC: Electrical Infrastructure Construction',
  '1108849': 'NC: Electrical Infrastructure Construction',
  '0311003': 'NCV: Safety in Society',
  '0311880': 'NCV: Safety in Society',
  '0408082': 'NCV: Hospitality',
};

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface DhetHeader {
  centreNumber: string;
  fileType: string;
  institutionName: string;
  providerCode: string;
  province: string;
  generationDate: string;
  examDate: string;
}

export interface DhetSubjectResult {
  subjectCode: string;
  subjectName: string;
  qualificationCode: string;
  qualificationName: string;
  mark: number;
  isAbsent: boolean;
  passed: boolean;
  resultCode: string;
  paper: string;
  session: string;
}

export interface DhetStudentResult {
  idNumber: string;
  examNumber: string;
  centreNumber: string;
  subjects: DhetSubjectResult[];
  totalSubjects: number;
  subjectsPassed: number;
  subjectsFailed: number;
  subjectsAbsent: number;
  averageMark: number;
}

export interface DhetParseResult {
  header: DhetHeader;
  students: DhetStudentResult[];
  totalRecords: number;
  expectedRecords: number;
  parseErrors: string[];
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function resolveSubjectName(code: string): string {
  if (SUBJECT_MAP[code]) return SUBJECT_MAP[code];
  const prefix = code.slice(0, 6);
  if (SUBJECT_MAP[prefix]) return SUBJECT_MAP[prefix];
  return `Subject ${code}`;
}

function resolveQualName(code: string): string {
  return QUAL_MAP[code] || `Qualification ${code}`;
}

function parseDate(yyyymmdd: string): string {
  if (yyyymmdd.length < 8) return yyyymmdd;
  return `${yyyymmdd.slice(0, 4)}-${yyyymmdd.slice(4, 6)}-${yyyymmdd.slice(6, 8)}`;
}

const PASS_MARK = 40;

// ---------------------------------------------------------------------------
// Parser
// ---------------------------------------------------------------------------

export function parseDhetResults(rawText: string): DhetParseResult {
  const lines = rawText.split(/\r?\n/).filter(l => l.trim().length > 0);
  const errors: string[] = [];
  let header: DhetHeader = {
    centreNumber: '', fileType: '', institutionName: '',
    providerCode: '', province: '', generationDate: '', examDate: '',
  };
  let expectedRecords = 0;
  const studentMap = new Map<string, DhetStudentResult>();

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const recType = line[0];

    if (recType === '1') {
      // Header
      header = {
        centreNumber: line.slice(1, 5).trim(),
        fileType: line.slice(5, 13).trim(),
        institutionName: line.slice(13, 43).trim(),
        providerCode: line.slice(43, 49).trim(),
        province: line.slice(51, 53).trim(),
        generationDate: parseDate(line.slice(53, 61).trim()),
        examDate: parseDate(line.slice(61, 69).trim()),
      };
      continue;
    }

    if (recType === '9') {
      // Footer
      const countStr = line.slice(13, 19).trim();
      expectedRecords = parseInt(countStr, 10) || 0;
      continue;
    }

    if (recType !== '2') {
      errors.push(`Line ${i + 1}: Unknown record type '${recType}'`);
      continue;
    }

    // Detail record
    if (line.length < 65) {
      errors.push(`Line ${i + 1}: Too short (${line.length} chars, need 65)`);
      continue;
    }

    const idNumber = line.slice(1, 14);
    const examNumber = line.slice(14, 21);
    const centreNumber = line.slice(23, 27);
    const qualCode = line.slice(39, 46);
    const subjectCode = line.slice(48, 55);
    const paper = line.slice(55, 56);
    const session = line.slice(56, 59);
    const markStr = line.slice(59, 63);
    const resultCode = line.slice(63, 65).trim();

    const mark = parseInt(markStr, 10);
    const isAbsent = mark >= 999 || isNaN(mark);
    const actualMark = isAbsent ? 0 : mark;
    const passed = !isAbsent && actualMark >= PASS_MARK;

    const subject: DhetSubjectResult = {
      subjectCode,
      subjectName: resolveSubjectName(subjectCode),
      qualificationCode: qualCode,
      qualificationName: resolveQualName(qualCode),
      mark: actualMark,
      isAbsent,
      passed,
      resultCode,
      paper,
      session,
    };

    if (!studentMap.has(idNumber)) {
      studentMap.set(idNumber, {
        idNumber,
        examNumber,
        centreNumber,
        subjects: [],
        totalSubjects: 0,
        subjectsPassed: 0,
        subjectsFailed: 0,
        subjectsAbsent: 0,
        averageMark: 0,
      });
    }

    studentMap.get(idNumber)!.subjects.push(subject);
  }

  // Aggregate per-student stats
  const students = Array.from(studentMap.values()).map(s => {
    s.totalSubjects = s.subjects.length;
    s.subjectsAbsent = s.subjects.filter(r => r.isAbsent).length;
    s.subjectsPassed = s.subjects.filter(r => r.passed).length;
    s.subjectsFailed = s.totalSubjects - s.subjectsPassed - s.subjectsAbsent;
    const graded = s.subjects.filter(r => !r.isAbsent);
    s.averageMark = graded.length > 0
      ? Math.round(graded.reduce((sum, r) => sum + r.mark, 0) / graded.length)
      : 0;
    return s;
  });

  return {
    header,
    students,
    totalRecords: students.reduce((s, st) => s + st.totalSubjects, 0),
    expectedRecords,
    parseErrors: errors,
  };
}
