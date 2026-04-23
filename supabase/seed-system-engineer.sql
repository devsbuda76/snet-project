-- ============================================================
-- Snet Learning Hub — Seed System Engineer Account (FIXED v2)
--
-- INSTRUCTIONS:
-- 1. Do NOT commit this file with a real password.
-- 2. Preferred: Create the user via Supabase Dashboard > Authentication > Add User,
--    then run ONLY the profile upsert below.
-- 3. If you must use SQL, replace 'CHANGE_ME_BEFORE_RUNNING' with a strong password
--    in the SQL Editor (never commit it).
-- ============================================================

-- ── Password placeholder — MUST be changed before running ──
-- Replace 'CHANGE_ME_BEFORE_RUNNING' inside the DO block below
-- in the SQL Editor before executing.
-- DO NOT commit a real password to version control.

-- Step 0: Ensure the profiles table exists
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '',
  email text not null default '',
  phone text default '',
  role text not null default 'learner' check (role in ('admin', 'parent', 'learner', 'teacher', 'system_engineer')),
  school_id uuid,
  avatar text default '',
  created_at timestamptz default now()
);

alter table profiles enable row level security;

-- RLS policies are managed by rls-policies.sql and lock-down-open-policies.sql
-- The seed script only creates the system engineer account.

-- Step 1: Create or update auth user (safe approach)
DO $$
DECLARE
  new_user_id uuid;
  user_exists boolean;
  syseng_password text := 'CHANGE_ME_BEFORE_RUNNING';  -- ← Replace this with a strong password before running
BEGIN
  -- Check if user already exists
  SELECT id INTO new_user_id
  FROM auth.users
  WHERE email = 'raymondndimande571@gmail.com';

  user_exists := new_user_id IS NOT NULL;

  -- If user doesn't exist, create it
  IF NOT user_exists THEN
    new_user_id := gen_random_uuid();

    -- Insert into auth.users
    INSERT INTO auth.users (
      instance_id,
      id,
      aud,
      role,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      confirmation_token,
      recovery_token,
      email_change_token_new,
      email_change
    ) VALUES (
      '00000000-0000-0000-0000-000000000000',
      new_user_id,
      'authenticated',
      'authenticated',
      'raymondndimande571@gmail.com',
      crypt(syseng_password, gen_salt('bf')),
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"name":"Raymond Ndimande"}'::jsonb,
      now(),
      now(),
      '',
      '',
      '',
      ''
    );

    -- Insert into auth.identities (required by Supabase v2+)
    INSERT INTO auth.identities (
      id,
      user_id,
      provider_id,
      identity_data,
      provider,
      last_sign_in_at,
      created_at,
      updated_at
    ) VALUES (
      gen_random_uuid(),
      new_user_id,
      'raymondndimande571@gmail.com',
      jsonb_build_object('sub', new_user_id::text, 'email', 'raymondndimande571@gmail.com'),
      'email',
      now(),
      now(),
      now()
    );

    RAISE NOTICE 'Auth user created with id: %', new_user_id;
  ELSE
    -- User exists — update password and ensure email is confirmed
    UPDATE auth.users
    SET encrypted_password = crypt(syseng_password, gen_salt('bf')),
        email_confirmed_at = COALESCE(email_confirmed_at, now()),
        updated_at = now()
    WHERE id = new_user_id;

    RAISE NOTICE 'Auth user already exists — password reset for id: %', new_user_id;
  END IF;

  -- Upsert profile as system_engineer
  INSERT INTO profiles (id, name, email, role, phone)
  VALUES (
    new_user_id,
    'Raymond Ndimande',
    'raymondndimande571@gmail.com',
    'system_engineer',
    ''
  )
  ON CONFLICT (id) DO UPDATE SET
    role = 'system_engineer',
    name = 'Raymond Ndimande',
    email = 'raymondndimande571@gmail.com';

  RAISE NOTICE 'Profile set as system_engineer for id: %', new_user_id;
END $$;
