-- ============================================================
-- Snet Learning Hub — Supabase Schema
-- Run this in the Supabase SQL Editor (Dashboard > SQL Editor)
-- ============================================================

-- 0. SCHOOLS (multi-tenant)
create table if not exists schools (
  id uuid default gen_random_uuid() primary key,
  name text not null,
  code text not null unique,
  type text not null default 'combined' check (type in ('primary', 'high_school', 'tvet', 'combined')),
  province text default '',
  city text default '',
  logo text default '',
  created_at timestamptz default now()
);

-- 0b. PROFILES (linked to auth.users)
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '',
  email text not null default '',
  phone text default '',
  role text not null default 'learner' check (role in ('admin', 'parent', 'learner', 'teacher', 'system_engineer')),
  school_id uuid references schools(id),
  avatar text default '',
  created_at timestamptz default now()
);

-- 1. STUDENTS
create table if not exists students (
  id uuid default gen_random_uuid() primary key,
  school_id uuid references schools(id),
  name text not null,
  email text not null,
  grade text not null default '',
  status text not null default 'active' check (status in ('active', 'suspended', 'inactive')),
  attendance numeric not null default 0 check (attendance between 0 and 100),
  average_grade numeric not null default 0 check (average_grade between 0 and 100),
  last_login text default 'Never',
  -- Step 1: Personal
  date_of_birth text default '',
  gender text default '' check (gender in ('', 'male', 'female', 'other')),
  id_number text default '',
  phone text default '',
  -- Step 2: Subjects
  subjects text[] default '{}',
  home_language text default '',
  -- Step 3: Parent / Guardian
  parent_name text default '',
  parent_email text default '',
  parent_phone text default '',
  parent_relationship text default '' check (parent_relationship in ('', 'mother', 'father', 'guardian', 'other')),
  -- Step 4: Address & Medical
  address text default '',
  city text default '',
  province text default '',
  postal_code text default '',
  medical_aid text default '',
  allergies text default '',
  created_at timestamptz default now()
);

-- 2. TEACHERS
create table if not exists teachers (
  id uuid default gen_random_uuid() primary key,
  school_id uuid references schools(id),
  name text not null,
  email text not null,
  subject text not null,
  status text not null default 'active' check (status in ('active', 'inactive')),
  classes int not null default 0,
  -- Personal
  date_of_birth date,
  gender text,
  id_number text,
  phone text,
  -- Qualifications
  qualification text,
  institution text,
  years_experience int default 0,
  sace_number text,
  subjects text[] default '{}',
  grades text[] default '{}',
  -- Emergency Contact
  emergency_name text,
  emergency_relationship text,
  emergency_phone text,
  -- Address
  address text,
  city text,
  province text,
  postal_code text,
  created_at timestamptz default now()
);

-- 3. COURSES
create table if not exists courses (
  id uuid default gen_random_uuid() primary key,
  school_id uuid references schools(id),
  title text not null,
  subject text not null,
  grade text not null default '',
  progress numeric not null default 0,
  total_lessons int not null default 0,
  completed_lessons int not null default 0,
  thumbnail text default '',
  description text default '',
  enrolled boolean not null default false,
  created_at timestamptz default now()
);

-- 4. ANNOUNCEMENTS
create table if not exists announcements (
  id uuid default gen_random_uuid() primary key,
  school_id uuid references schools(id),
  title text not null,
  content text not null,
  date text not null,
  author text not null,
  priority text not null default 'medium' check (priority in ('high', 'medium', 'low')),
  created_at timestamptz default now()
);

-- 5. PAYMENTS
create table if not exists payments (
  id uuid default gen_random_uuid() primary key,
  school_id uuid references schools(id),
  description text not null,
  amount numeric not null,
  date text not null,
  status text not null default 'pending' check (status in ('paid', 'pending', 'overdue')),
  created_at timestamptz default now()
);

-- ============================================================
-- ROW LEVEL SECURITY — allow anon read/write for the admin MVP
-- Tighten these policies before going to production.
-- ============================================================

alter table schools    enable row level security;
alter table profiles   enable row level security;
alter table students   enable row level security;
alter table teachers   enable row level security;
alter table courses    enable row level security;
alter table announcements enable row level security;
alter table payments   enable row level security;

-- Proper RLS policies are applied by rls-policies.sql, rls-data-isolation.sql, and lock-down-open-policies.sql
-- Run those files after this schema to enable role-based access control.

-- ============================================================
-- ENABLE REALTIME on all tables (safe / idempotent)
-- ============================================================

DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['schools','profiles','students','teachers','courses','announcements','payments']
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND tablename = tbl
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE %I', tbl);
    END IF;
  END LOOP;
END $$;
