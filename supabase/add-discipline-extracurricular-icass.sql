-- Discipline Incidents, Extracurricular Activities, and ICASS Config
-- Run in Supabase SQL Editor

/* ── Discipline Incidents ── */
CREATE TABLE IF NOT EXISTS discipline_incidents (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  school_id uuid REFERENCES schools(id) ON DELETE CASCADE NOT NULL,
  student_id uuid NOT NULL,
  incident_type text NOT NULL CHECK (incident_type IN ('late_coming','bunking','fighting','bullying','vandalism','dress_code','disruptive','substance','theft','cheating','other')),
  severity text NOT NULL DEFAULT 'minor' CHECK (severity IN ('minor','moderate','major','critical')),
  description text NOT NULL DEFAULT '',
  location text DEFAULT '',
  date_of_incident date NOT NULL DEFAULT CURRENT_DATE,
  witnesses text DEFAULT '',
  action_taken text DEFAULT 'none' CHECK (action_taken IN ('verbal_warning','written_warning','detention','community_service','parent_meeting','suspension','expulsion_referral','counseling','none')),
  demerit_points integer DEFAULT 0,
  parent_notified boolean DEFAULT false,
  parent_notified_date date,
  follow_up_date date,
  follow_up_notes text DEFAULT '',
  status text DEFAULT 'open' CHECK (status IN ('open','resolved','escalated','dismissed')),
  reported_by uuid REFERENCES auth.users(id),
  resolved_by uuid REFERENCES auth.users(id),
  resolved_at timestamptz,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_discipline_school ON discipline_incidents(school_id);
CREATE INDEX IF NOT EXISTS idx_discipline_student ON discipline_incidents(student_id);
CREATE INDEX IF NOT EXISTS idx_discipline_date ON discipline_incidents(date_of_incident);

ALTER TABLE discipline_incidents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS discipline_staff_all ON discipline_incidents;
CREATE POLICY discipline_staff_all ON discipline_incidents FOR ALL TO authenticated
  USING (
    school_id IN (SELECT school_id FROM profiles WHERE id = auth.uid() AND role IN ('admin','teacher'))
  );

DROP POLICY IF EXISTS discipline_se_all ON discipline_incidents;
CREATE POLICY discipline_se_all ON discipline_incidents FOR ALL TO authenticated
  USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'system_engineer')
  );

-- Parents can view their child's incidents
DROP POLICY IF EXISTS discipline_parent_view ON discipline_incidents;
CREATE POLICY discipline_parent_view ON discipline_incidents FOR SELECT TO authenticated
  USING (
    student_id IN (
      SELECT id FROM students WHERE parent_id = auth.uid()
    )
  );

-- Learners can view their own incidents
DROP POLICY IF EXISTS discipline_learner_view ON discipline_incidents;
CREATE POLICY discipline_learner_view ON discipline_incidents FOR SELECT TO authenticated
  USING (
    student_id IN (
      SELECT id FROM students WHERE email = (SELECT email FROM profiles WHERE id = auth.uid())
    )
    AND EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'learner')
  );

/* ── Extracurricular Clubs/Teams ── */
CREATE TABLE IF NOT EXISTS extracurriculars (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  school_id uuid REFERENCES schools(id) ON DELETE CASCADE NOT NULL,
  name text NOT NULL,
  category text NOT NULL CHECK (category IN ('sport','cultural','academic','community_service','arts','technology','other')),
  description text DEFAULT '',
  coach_id uuid,
  coach_name text DEFAULT '',
  meeting_day text DEFAULT 'Monday',
  meeting_time text DEFAULT '14:00',
  venue text DEFAULT '',
  max_members integer DEFAULT 30,
  current_members integer DEFAULT 0,
  status text DEFAULT 'active' CHECK (status IN ('active','inactive','seasonal')),
  season text DEFAULT '',
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_extracurriculars_school ON extracurriculars(school_id);

ALTER TABLE extracurriculars ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS extracurriculars_staff_all ON extracurriculars;
CREATE POLICY extracurriculars_staff_all ON extracurriculars FOR ALL TO authenticated
  USING (
    school_id IN (SELECT school_id FROM profiles WHERE id = auth.uid() AND role IN ('admin','teacher'))
  );

DROP POLICY IF EXISTS extracurriculars_se_all ON extracurriculars;
CREATE POLICY extracurriculars_se_all ON extracurriculars FOR ALL TO authenticated
  USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'system_engineer')
  );

DROP POLICY IF EXISTS extracurriculars_read_all ON extracurriculars;
CREATE POLICY extracurriculars_read_all ON extracurriculars FOR SELECT TO authenticated
  USING (
    school_id IN (SELECT school_id FROM profiles WHERE id = auth.uid())
  );

/* ── Club Members ── */
CREATE TABLE IF NOT EXISTS club_members (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  school_id uuid REFERENCES schools(id) ON DELETE CASCADE NOT NULL,
  club_id uuid REFERENCES extracurriculars(id) ON DELETE CASCADE NOT NULL,
  student_id uuid NOT NULL,
  role text DEFAULT 'member' CHECK (role IN ('member','captain','vice_captain','secretary','treasurer')),
  joined_date date DEFAULT CURRENT_DATE,
  status text DEFAULT 'active' CHECK (status IN ('active','inactive')),
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_club_members_club ON club_members(club_id);
CREATE INDEX IF NOT EXISTS idx_club_members_student ON club_members(student_id);

ALTER TABLE club_members ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS club_members_staff_all ON club_members;
CREATE POLICY club_members_staff_all ON club_members FOR ALL TO authenticated
  USING (
    school_id IN (SELECT school_id FROM profiles WHERE id = auth.uid() AND role IN ('admin','teacher'))
  );

DROP POLICY IF EXISTS club_members_se_all ON club_members;
CREATE POLICY club_members_se_all ON club_members FOR ALL TO authenticated
  USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'system_engineer')
  );

DROP POLICY IF EXISTS club_members_read_all ON club_members;
CREATE POLICY club_members_read_all ON club_members FOR SELECT TO authenticated
  USING (
    school_id IN (SELECT school_id FROM profiles WHERE id = auth.uid())
  );

/* ── Club Events ── */
CREATE TABLE IF NOT EXISTS club_events (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  school_id uuid REFERENCES schools(id) ON DELETE CASCADE NOT NULL,
  club_id uuid REFERENCES extracurriculars(id) ON DELETE CASCADE NOT NULL,
  title text NOT NULL,
  event_type text DEFAULT 'practice' CHECK (event_type IN ('practice','match','competition','performance','meeting','trip','other')),
  date date NOT NULL DEFAULT CURRENT_DATE,
  start_time text DEFAULT '',
  end_time text DEFAULT '',
  venue text DEFAULT '',
  opponent text,
  result text,
  notes text DEFAULT '',
  status text DEFAULT 'scheduled' CHECK (status IN ('scheduled','completed','cancelled')),
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_club_events_club ON club_events(club_id);
CREATE INDEX IF NOT EXISTS idx_club_events_date ON club_events(date);

ALTER TABLE club_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS club_events_staff_all ON club_events;
CREATE POLICY club_events_staff_all ON club_events FOR ALL TO authenticated
  USING (
    school_id IN (SELECT school_id FROM profiles WHERE id = auth.uid() AND role IN ('admin','teacher'))
  );

DROP POLICY IF EXISTS club_events_se_all ON club_events;
CREATE POLICY club_events_se_all ON club_events FOR ALL TO authenticated
  USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'system_engineer')
  );

DROP POLICY IF EXISTS club_events_read_all ON club_events;
CREATE POLICY club_events_read_all ON club_events FOR SELECT TO authenticated
  USING (
    school_id IN (SELECT school_id FROM profiles WHERE id = auth.uid())
  );

/* ── ICASS Configuration (adjustable weighting per grade+subject) ── */
CREATE TABLE IF NOT EXISTS icass_configs (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  school_id uuid REFERENCES schools(id) ON DELETE CASCADE NOT NULL,
  grade text NOT NULL,
  subject text NOT NULL,
  term text NOT NULL,
  assessment_type text NOT NULL,
  task_number integer DEFAULT 1,
  weight numeric(5,2) DEFAULT 0,
  description text DEFAULT '',
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_icass_configs_school ON icass_configs(school_id);
CREATE INDEX IF NOT EXISTS idx_icass_configs_gs ON icass_configs(grade, subject);

ALTER TABLE icass_configs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS icass_configs_staff_all ON icass_configs;
CREATE POLICY icass_configs_staff_all ON icass_configs FOR ALL TO authenticated
  USING (
    school_id IN (SELECT school_id FROM profiles WHERE id = auth.uid() AND role IN ('admin','teacher'))
  );

DROP POLICY IF EXISTS icass_configs_se_all ON icass_configs;
CREATE POLICY icass_configs_se_all ON icass_configs FOR ALL TO authenticated
  USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'system_engineer')
  );

DROP POLICY IF EXISTS icass_configs_read_all ON icass_configs;
CREATE POLICY icass_configs_read_all ON icass_configs FOR SELECT TO authenticated
  USING (
    school_id IN (SELECT school_id FROM profiles WHERE id = auth.uid())
  );

/* ── Realtime ── */
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'discipline_incidents') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE discipline_incidents;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'extracurriculars') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE extracurriculars;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'club_members') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE club_members;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'club_events') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE club_events;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'icass_configs') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE icass_configs;
  END IF;
END $$;
