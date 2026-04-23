-- ============================================================
-- Snet Learning Hub — Advanced Payroll Management System
-- Run in Supabase SQL Editor
-- ============================================================

-- ── Payroll staff/employees ──
CREATE TABLE IF NOT EXISTS payroll_staff (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  school_id uuid REFERENCES schools(id) ON DELETE CASCADE,
  name text NOT NULL,
  email text DEFAULT '',
  phone text DEFAULT '',
  id_number text DEFAULT '',
  employee_number text DEFAULT '',
  staff_type text NOT NULL DEFAULT 'teacher'
    CHECK (staff_type IN ('teacher','admin','support','freelancer','sales','contractor')),
  employment_type text NOT NULL DEFAULT 'permanent'
    CHECK (employment_type IN ('permanent','contract','part_time','freelancer')),
  department text DEFAULT '',
  job_title text DEFAULT '',
  pay_frequency text NOT NULL DEFAULT 'monthly'
    CHECK (pay_frequency IN ('monthly','bi_weekly','weekly','hourly','commission')),
  basic_salary numeric DEFAULT 0,        -- monthly basic (ZAR)
  hourly_rate numeric DEFAULT 0,         -- for hourly workers
  commission_rate numeric DEFAULT 0,     -- percentage of sales
  -- Bank details
  bank_name text DEFAULT '',
  bank_account text DEFAULT '',
  bank_branch_code text DEFAULT '',
  account_type text DEFAULT 'cheque'
    CHECK (account_type IN ('cheque','savings','transmission')),
  -- Tax / statutory
  tax_number text DEFAULT '',
  tax_status text DEFAULT 'standard'
    CHECK (tax_status IN ('standard','fixed','exempt')),
  fixed_tax_amount numeric DEFAULT 0,    -- for fixed tax status
  uif_exempt boolean DEFAULT false,
  pension_rate numeric DEFAULT 7.5,      -- % of basic (employee contribution)
  medical_aid_amount numeric DEFAULT 0,  -- fixed monthly deduction
  -- Dates / status
  start_date date,
  end_date date,
  status text DEFAULT 'active'
    CHECK (status IN ('active','inactive','on_leave','terminated')),
  notes text DEFAULT '',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- ── Pay runs (pay periods) ──
CREATE TABLE IF NOT EXISTS payroll_runs (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  school_id uuid REFERENCES schools(id) ON DELETE CASCADE,
  pay_period_label text NOT NULL,        -- e.g. "March 2026"
  period_start date NOT NULL,
  period_end date NOT NULL,
  pay_date date NOT NULL,
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft','processing','completed','cancelled')),
  total_gross numeric DEFAULT 0,
  total_deductions numeric DEFAULT 0,
  total_net numeric DEFAULT 0,
  employee_count int DEFAULT 0,
  notes text DEFAULT '',
  created_by uuid REFERENCES auth.users(id),
  processed_at timestamptz,
  created_at timestamptz DEFAULT now()
);

-- ── Individual payslips ──
CREATE TABLE IF NOT EXISTS payroll_payslips (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  school_id uuid REFERENCES schools(id) ON DELETE CASCADE,
  run_id uuid REFERENCES payroll_runs(id) ON DELETE CASCADE NOT NULL,
  staff_id uuid REFERENCES payroll_staff(id) ON DELETE CASCADE NOT NULL,
  -- Earnings
  basic_salary numeric DEFAULT 0,
  overtime_hours numeric DEFAULT 0,
  overtime_rate numeric DEFAULT 0,
  overtime_amount numeric DEFAULT 0,
  commission_amount numeric DEFAULT 0,
  allowances jsonb DEFAULT '[]',         -- [{name, amount}]
  bonus numeric DEFAULT 0,
  gross_pay numeric DEFAULT 0,
  -- Deductions
  paye numeric DEFAULT 0,               -- Income tax
  uif_employee numeric DEFAULT 0,       -- 1% of gross, max R177.12
  uif_employer numeric DEFAULT 0,       -- employer's portion
  pension_employee numeric DEFAULT 0,
  pension_employer numeric DEFAULT 0,
  medical_aid numeric DEFAULT 0,
  other_deductions jsonb DEFAULT '[]',   -- [{name, amount}]
  total_deductions numeric DEFAULT 0,
  -- Net
  net_pay numeric DEFAULT 0,
  -- Leave
  leave_days_taken numeric DEFAULT 0,
  leave_days_balance numeric DEFAULT 0,
  -- Status
  status text DEFAULT 'draft'
    CHECK (status IN ('draft','approved','paid','disputed')),
  payment_reference text DEFAULT '',
  notes text DEFAULT '',
  created_at timestamptz DEFAULT now()
);

-- ── Recurring allowances/deductions per employee ──
CREATE TABLE IF NOT EXISTS payroll_line_items (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  school_id uuid REFERENCES schools(id) ON DELETE CASCADE,
  staff_id uuid REFERENCES payroll_staff(id) ON DELETE CASCADE NOT NULL,
  item_type text NOT NULL CHECK (item_type IN ('allowance','deduction')),
  name text NOT NULL,
  amount numeric DEFAULT 0,
  is_percentage boolean DEFAULT false,   -- if true, amount = % of basic salary
  recurring boolean DEFAULT true,
  active boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

-- ── Indexes ──
CREATE INDEX IF NOT EXISTS idx_payroll_staff_school ON payroll_staff(school_id);
CREATE INDEX IF NOT EXISTS idx_payroll_staff_type ON payroll_staff(staff_type);
CREATE INDEX IF NOT EXISTS idx_payroll_staff_status ON payroll_staff(status);
CREATE INDEX IF NOT EXISTS idx_payroll_runs_school ON payroll_runs(school_id);
CREATE INDEX IF NOT EXISTS idx_payroll_runs_status ON payroll_runs(status);
CREATE INDEX IF NOT EXISTS idx_payroll_payslips_run ON payroll_payslips(run_id);
CREATE INDEX IF NOT EXISTS idx_payroll_payslips_staff ON payroll_payslips(staff_id);
CREATE INDEX IF NOT EXISTS idx_payroll_line_items_staff ON payroll_line_items(staff_id);

-- ── Auto-update updated_at ──
CREATE OR REPLACE FUNCTION update_payroll_staff_updated_at()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_payroll_staff_updated_at ON payroll_staff;
CREATE TRIGGER trg_payroll_staff_updated_at
  BEFORE UPDATE ON payroll_staff
  FOR EACH ROW EXECUTE FUNCTION update_payroll_staff_updated_at();

-- ── Row Level Security ──
ALTER TABLE payroll_staff ENABLE ROW LEVEL SECURITY;
ALTER TABLE payroll_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE payroll_payslips ENABLE ROW LEVEL SECURITY;
ALTER TABLE payroll_line_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "payroll_staff_school_policy" ON payroll_staff
  FOR ALL USING (school_id = get_my_school_id() OR get_my_role() = 'system_engineer');

CREATE POLICY "payroll_runs_school_policy" ON payroll_runs
  FOR ALL USING (school_id = get_my_school_id() OR get_my_role() = 'system_engineer');

CREATE POLICY "payroll_payslips_school_policy" ON payroll_payslips
  FOR ALL USING (school_id = get_my_school_id() OR get_my_role() = 'system_engineer');

CREATE POLICY "payroll_line_items_school_policy" ON payroll_line_items
  FOR ALL USING (school_id = get_my_school_id() OR get_my_role() = 'system_engineer');

-- ── Realtime ──
ALTER PUBLICATION supabase_realtime ADD TABLE payroll_staff;
ALTER PUBLICATION supabase_realtime ADD TABLE payroll_runs;
ALTER PUBLICATION supabase_realtime ADD TABLE payroll_payslips;
ALTER PUBLICATION supabase_realtime ADD TABLE payroll_line_items;
