-- Migration: Academic Records (Marks) — SA education standards
-- Tracks tests, exams, assignments, projects, practicals, orals per student per subject per term

CREATE TABLE IF NOT EXISTS academic_records (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  school_id uuid REFERENCES schools(id) ON DELETE CASCADE,
  student_id uuid REFERENCES students(id) ON DELETE CASCADE NOT NULL,
  subject text NOT NULL,
  assessment_type text NOT NULL CHECK (assessment_type IN (
    'test', 'exam', 'assignment', 'project', 'practical', 'oral', 'investigation'
  )),
  title text NOT NULL,                     -- e.g. "Term 1 Test 1", "Mid-Year Exam"
  term text NOT NULL CHECK (term IN ('Term 1', 'Term 2', 'Term 3', 'Term 4', 'Semester 1', 'Semester 2', 'Trimester 1', 'Trimester 2', 'Trimester 3')),
  marks_obtained numeric NOT NULL DEFAULT 0,
  total_marks numeric NOT NULL DEFAULT 100,
  percentage numeric GENERATED ALWAYS AS (
    CASE WHEN total_marks > 0 THEN ROUND((marks_obtained / total_marks) * 100, 1) ELSE 0 END
  ) STORED,
  -- SA Achievement Levels (1-7)
  achievement_level int GENERATED ALWAYS AS (
    CASE
      WHEN total_marks = 0 THEN 1
      WHEN ROUND((marks_obtained / total_marks) * 100) >= 80 THEN 7  -- Outstanding
      WHEN ROUND((marks_obtained / total_marks) * 100) >= 70 THEN 6  -- Meritorious
      WHEN ROUND((marks_obtained / total_marks) * 100) >= 60 THEN 5  -- Substantial
      WHEN ROUND((marks_obtained / total_marks) * 100) >= 50 THEN 4  -- Adequate
      WHEN ROUND((marks_obtained / total_marks) * 100) >= 40 THEN 3  -- Moderate
      WHEN ROUND((marks_obtained / total_marks) * 100) >= 30 THEN 2  -- Elementary
      ELSE 1                                                          -- Not Achieved
    END
  ) STORED,
  weight numeric NOT NULL DEFAULT 1,       -- weighting (e.g. exam = 2, test = 1)
  date date NOT NULL DEFAULT CURRENT_DATE,
  notes text,
  recorded_by uuid,                        -- teacher/admin who recorded
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_academic_records_student ON academic_records(student_id);
CREATE INDEX IF NOT EXISTS idx_academic_records_school ON academic_records(school_id);
CREATE INDEX IF NOT EXISTS idx_academic_records_subject ON academic_records(subject, term);

-- RLS
ALTER TABLE academic_records ENABLE ROW LEVEL SECURITY;

-- Proper RLS policies are applied by lock-down-open-policies.sql
