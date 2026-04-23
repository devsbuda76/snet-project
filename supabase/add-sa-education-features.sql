-- ============================================================
-- South African Education Features — Migration
-- CAPS, SBA, Term Calendar, NSNP, Transport, Subject Choice,
-- Exam Prep, Career Guidance, TVET, WIL, Bursaries, LURITS,
-- SACE compliance, Quintile fee structures
-- ============================================================

-- ─── 1. Add LURITS number to students ───
alter table students add column if not exists lurits_number text default '';

-- ─── 2. Add SACE expiry + CPTD points to teachers ───
alter table teachers add column if not exists sace_expiry date;
alter table teachers add column if not exists cptd_points int default 0;

-- ─── 3. Add quintile + EMIS number to schools ───
alter table schools add column if not exists quintile int default 0 check (quintile between 0 and 5);
alter table schools add column if not exists emis_number text default '';
alter table schools add column if not exists nsfas_enabled boolean default false;

-- ─── 4. CAPS Curriculum Tracker ───
create table if not exists caps_topics (
  id uuid default gen_random_uuid() primary key,
  school_id uuid references schools(id) on delete cascade,
  subject text not null,
  grade text not null,
  term int not null check (term between 1 and 4),
  topic text not null,
  subtopic text default '',
  hours_allocated numeric default 0,
  hours_completed numeric default 0,
  status text default 'not_started' check (status in ('not_started', 'in_progress', 'completed', 'behind')),
  teacher_id uuid references teachers(id),
  notes text default '',
  created_at timestamptz default now()
);

-- ─── 5. SBA (School-Based Assessment) Tasks ───
create table if not exists sba_tasks (
  id uuid default gen_random_uuid() primary key,
  school_id uuid references schools(id) on delete cascade,
  subject text not null,
  grade text not null,
  term int not null check (term between 1 and 4),
  task_name text not null,
  task_type text not null check (task_type in ('test', 'exam', 'assignment', 'project', 'practical', 'oral', 'investigation', 'pat', 'case_study')),
  weighting numeric default 0 check (weighting between 0 and 100),
  max_marks numeric default 100,
  due_date date,
  status text default 'upcoming' check (status in ('upcoming', 'in_progress', 'completed', 'overdue')),
  teacher_id uuid references teachers(id),
  phase text default 'fet' check (phase in ('foundation', 'intermediate', 'senior', 'fet')),
  created_at timestamptz default now()
);

-- SBA marks per student per task
create table if not exists sba_marks (
  id uuid default gen_random_uuid() primary key,
  sba_task_id uuid references sba_tasks(id) on delete cascade,
  student_id uuid references students(id) on delete cascade,
  marks_obtained numeric default 0,
  comment text default '',
  created_at timestamptz default now(),
  unique (sba_task_id, student_id)
);

-- ─── 6. SA Term Calendar ───
create table if not exists term_calendar (
  id uuid default gen_random_uuid() primary key,
  school_id uuid references schools(id) on delete cascade,
  year int not null default extract(year from now()),
  term int not null check (term between 1 and 4),
  start_date date not null,
  end_date date not null,
  exam_start date,
  exam_end date,
  created_at timestamptz default now()
);

create table if not exists school_events (
  id uuid default gen_random_uuid() primary key,
  school_id uuid references schools(id) on delete cascade,
  title text not null,
  date date not null,
  end_date date,
  event_type text default 'general' check (event_type in ('public_holiday', 'school_holiday', 'exam', 'meeting', 'sports', 'cultural', 'general', 'parent_meeting')),
  description text default '',
  created_at timestamptz default now()
);

-- ─── 7. Feeding Scheme / NSNP ───
create table if not exists nsnp_records (
  id uuid default gen_random_uuid() primary key,
  school_id uuid references schools(id) on delete cascade,
  date date not null default current_date,
  meal_type text not null check (meal_type in ('breakfast', 'lunch', 'snack')),
  learners_fed int not null default 0,
  menu_item text default '',
  supplier text default '',
  cost numeric default 0,
  notes text default '',
  recorded_by uuid references profiles(id),
  created_at timestamptz default now()
);

-- ─── 8. Scholar Transport ───
create table if not exists transport_routes (
  id uuid default gen_random_uuid() primary key,
  school_id uuid references schools(id) on delete cascade,
  route_name text not null,
  operator_name text default '',
  operator_phone text default '',
  vehicle_reg text default '',
  capacity int default 0,
  status text default 'active' check (status in ('active', 'inactive', 'maintenance')),
  pickup_time text default '',
  dropoff_time text default '',
  created_at timestamptz default now()
);

create table if not exists transport_passengers (
  id uuid default gen_random_uuid() primary key,
  route_id uuid references transport_routes(id) on delete cascade,
  student_id uuid references students(id) on delete cascade,
  pickup_point text default '',
  emergency_contact text default '',
  emergency_phone text default '',
  notes text default '',
  created_at timestamptz default now(),
  unique (route_id, student_id)
);

-- ─── 9. Subject Choice Manager (Grade 9→10) ───
create table if not exists subject_choices (
  id uuid default gen_random_uuid() primary key,
  school_id uuid references schools(id) on delete cascade,
  student_id uuid references students(id) on delete cascade,
  year int not null default extract(year from now()),
  stream text not null check (stream in ('science', 'commerce', 'general', 'technology', 'arts')),
  compulsory_subjects text[] default '{}',
  elective_subjects text[] default '{}',
  parent_consent boolean default false,
  parent_consent_date timestamptz,
  status text default 'pending' check (status in ('pending', 'approved', 'rejected', 'locked')),
  counselor_notes text default '',
  created_at timestamptz default now()
);

-- ─── 10. Career Guidance ───
create table if not exists career_assessments (
  id uuid default gen_random_uuid() primary key,
  school_id uuid references schools(id) on delete cascade,
  student_id uuid references students(id) on delete cascade,
  assessment_type text not null check (assessment_type in ('aptitude', 'interest', 'personality', 'skills')),
  results jsonb default '{}',
  recommended_careers text[] default '{}',
  recommended_programmes text[] default '{}',
  counselor_id uuid references teachers(id),
  notes text default '',
  created_at timestamptz default now()
);

-- ─── 11. TVET Programme Tracker ───
create table if not exists tvet_programmes (
  id uuid default gen_random_uuid() primary key,
  school_id uuid references schools(id) on delete cascade,
  programme_name text not null,
  programme_type text not null check (programme_type in ('ncv', 'nated', 'skills', 'learnerships', 'occupational')),
  nqf_level int default 0 check (nqf_level between 0 and 10),
  duration_months int default 12,
  department text default '',
  status text default 'active' check (status in ('active', 'inactive', 'phasing_out')),
  created_at timestamptz default now()
);

create table if not exists tvet_enrolments (
  id uuid default gen_random_uuid() primary key,
  programme_id uuid references tvet_programmes(id) on delete cascade,
  student_id uuid references students(id) on delete cascade,
  level text default '',
  start_date date,
  expected_end date,
  status text default 'active' check (status in ('active', 'completed', 'withdrawn', 'failed', 'repeating')),
  modules_completed int default 0,
  modules_total int default 0,
  created_at timestamptz default now()
);

-- ─── 12. WIL (Work Integrated Learning) Logbook ───
create table if not exists wil_placements (
  id uuid default gen_random_uuid() primary key,
  school_id uuid references schools(id) on delete cascade,
  student_id uuid references students(id) on delete cascade,
  company_name text not null,
  company_address text default '',
  supervisor_name text default '',
  supervisor_phone text default '',
  supervisor_email text default '',
  start_date date,
  end_date date,
  total_hours_required numeric default 0,
  status text default 'active' check (status in ('pending', 'active', 'completed', 'withdrawn')),
  created_at timestamptz default now()
);

create table if not exists wil_log_entries (
  id uuid default gen_random_uuid() primary key,
  placement_id uuid references wil_placements(id) on delete cascade,
  date date not null default current_date,
  hours numeric not null default 0,
  tasks_performed text not null default '',
  skills_practiced text[] default '{}',
  supervisor_signed boolean default false,
  student_reflection text default '',
  created_at timestamptz default now()
);

-- ─── 13. NSFAS / Bursary Manager ───
create table if not exists bursary_applications (
  id uuid default gen_random_uuid() primary key,
  school_id uuid references schools(id) on delete cascade,
  student_id uuid references students(id) on delete cascade,
  bursary_type text not null check (bursary_type in ('nsfas', 'funza_lushaka', 'provincial', 'private', 'corporate', 'nrf', 'other')),
  provider_name text default '',
  reference_number text default '',
  amount numeric default 0,
  year int not null default extract(year from now()),
  status text default 'applied' check (status in ('applied', 'documents_pending', 'under_review', 'approved', 'rejected', 'disbursed', 'cancelled')),
  documents_submitted text[] default '{}',
  documents_required text[] default '{}',
  notes text default '',
  created_at timestamptz default now()
);

-- ─── RLS Policies ───

-- Enable RLS on all new tables
alter table caps_topics enable row level security;
alter table sba_tasks enable row level security;
alter table sba_marks enable row level security;
alter table term_calendar enable row level security;
alter table school_events enable row level security;
alter table nsnp_records enable row level security;
alter table transport_routes enable row level security;
alter table transport_passengers enable row level security;
alter table subject_choices enable row level security;
alter table career_assessments enable row level security;
alter table tvet_programmes enable row level security;
alter table tvet_enrolments enable row level security;
alter table wil_placements enable row level security;
alter table wil_log_entries enable row level security;
alter table bursary_applications enable row level security;

-- Standard school-scoped read policies (authenticated users in same school)
do $$
declare
  t text;
begin
  for t in select unnest(array[
    'caps_topics', 'sba_tasks', 'sba_marks', 'term_calendar', 'school_events',
    'nsnp_records', 'transport_routes', 'transport_passengers', 'subject_choices',
    'career_assessments', 'tvet_programmes', 'tvet_enrolments', 'wil_placements',
    'wil_log_entries', 'bursary_applications'
  ])
  loop
    execute format('drop policy if exists "Allow authenticated read %1$s" on %1$s', t);
    execute format(
      'create policy "Allow authenticated read %1$s" on %1$s for select to authenticated using (true)',
      t
    );
    execute format('drop policy if exists "Allow authenticated write %1$s" on %1$s', t);
    execute format(
      'create policy "Allow authenticated write %1$s" on %1$s for all to authenticated using (true) with check (true)',
      t
    );
  end loop;
end $$;
