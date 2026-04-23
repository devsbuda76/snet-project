-- ════════════════════════════════════════════════════════════
-- Online Homework System
-- homework + homework_questions + homework_submissions tables
-- ════════════════════════════════════════════════════════════

-- Main homework table (admin creates one per grade/subject)
CREATE TABLE IF NOT EXISTS homework (
  id                  uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  school_id           uuid REFERENCES schools(id) ON DELETE CASCADE,
  title               text NOT NULL DEFAULT '',
  subject             text NOT NULL DEFAULT '',
  target_grade        text NOT NULL DEFAULT '',
  term                text NOT NULL DEFAULT '',
  due_date            date,
  time_limit_minutes  int DEFAULT NULL,
  instructions        text DEFAULT '',
  status              text NOT NULL DEFAULT 'draft'
                        CHECK (status IN ('draft', 'active', 'closed')),
  total_marks         int NOT NULL DEFAULT 0,
  question_count      int NOT NULL DEFAULT 0,
  created_by          uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at          timestamptz DEFAULT now()
);

-- Individual questions for each homework
CREATE TABLE IF NOT EXISTS homework_questions (
  id              uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  homework_id     uuid REFERENCES homework(id) ON DELETE CASCADE NOT NULL,
  question_order  int NOT NULL DEFAULT 0,
  question_type   text NOT NULL
                    CHECK (question_type IN ('multiple_choice','true_false','short_answer','essay')),
  question_text   text NOT NULL DEFAULT '',
  options         jsonb DEFAULT NULL,   -- [{label:"A",value:"a"}, ...] for MCQ
  correct_answer  text DEFAULT NULL,    -- for auto-marking MCQ / true_false
  marks           int NOT NULL DEFAULT 1
);

-- Student submissions (one per student per homework)
CREATE TABLE IF NOT EXISTS homework_submissions (
  id           uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  homework_id  uuid REFERENCES homework(id) ON DELETE CASCADE NOT NULL,
  student_id   uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  school_id    uuid REFERENCES schools(id) ON DELETE CASCADE,
  student_name text DEFAULT NULL,
  answers      jsonb NOT NULL DEFAULT '{}',   -- { "question_id": "answer_text" }
  auto_score   int DEFAULT NULL,
  max_score    int DEFAULT NULL,
  percentage   int DEFAULT NULL,
  status       text NOT NULL DEFAULT 'submitted'
                 CHECK (status IN ('in_progress','submitted','marked')),
  submitted_at timestamptz DEFAULT now(),
  created_at   timestamptz DEFAULT now(),
  UNIQUE (homework_id, student_id)
);

-- ── Row Level Security ───────────────────────────────────────

ALTER TABLE homework              ENABLE ROW LEVEL SECURITY;
ALTER TABLE homework_questions    ENABLE ROW LEVEL SECURITY;
ALTER TABLE homework_submissions  ENABLE ROW LEVEL SECURITY;

-- homework: school members see their school; system_engineer sees all
CREATE POLICY "View homework"
ON homework FOR SELECT
USING (
  school_id = (SELECT school_id FROM profiles WHERE id = auth.uid())
  OR (SELECT role FROM profiles WHERE id = auth.uid()) = 'system_engineer'
);

CREATE POLICY "Manage homework"
ON homework FOR ALL
USING (
  (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin','system_engineer')
);

-- homework_questions: follow parent homework visibility
CREATE POLICY "View homework questions"
ON homework_questions FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM homework h
    WHERE h.id = homework_id
      AND (
        h.school_id = (SELECT school_id FROM profiles WHERE id = auth.uid())
        OR (SELECT role FROM profiles WHERE id = auth.uid()) = 'system_engineer'
      )
  )
);

CREATE POLICY "Manage homework questions"
ON homework_questions FOR ALL
USING (
  (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin','system_engineer')
);

-- homework_submissions: student sees own; admin/SE/parent sees all in school
CREATE POLICY "View homework submissions"
ON homework_submissions FOR SELECT
USING (
  student_id = auth.uid()
  OR school_id = (SELECT school_id FROM profiles WHERE id = auth.uid())
  OR (SELECT role FROM profiles WHERE id = auth.uid()) = 'system_engineer'
);

CREATE POLICY "Insert homework submissions"
ON homework_submissions FOR INSERT
WITH CHECK (
  student_id = auth.uid()
  OR (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin','system_engineer','learner')
);

CREATE POLICY "Update homework submissions"
ON homework_submissions FOR UPDATE
USING (
  student_id = auth.uid()
  OR (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin','system_engineer')
);

CREATE POLICY "Delete homework submissions"
ON homework_submissions FOR DELETE
USING (
  (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin','system_engineer')
);

-- Enable realtime
ALTER PUBLICATION supabase_realtime ADD TABLE homework;
ALTER PUBLICATION supabase_realtime ADD TABLE homework_submissions;
