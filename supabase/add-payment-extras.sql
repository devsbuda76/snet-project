-- Add extra columns to payments table for enhanced features
-- payment_method: cash, eft, card, debit_order, bank_deposit, other
-- reference_number: receipt or transaction reference
-- notes: admin notes on the payment
-- discount: discount applied (in Rands)

ALTER TABLE payments ADD COLUMN IF NOT EXISTS payment_method text DEFAULT 'cash';
ALTER TABLE payments ADD COLUMN IF NOT EXISTS reference_number text;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS notes text;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS discount numeric DEFAULT 0;

-- ─── Student Fees: total expected fee per student per billing period ───
-- Admin sets the total fee (e.g. R15000 for the year).
-- As the student pays (via the payments table), the balance decreases.

CREATE TABLE IF NOT EXISTS student_fees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid REFERENCES schools(id) ON DELETE CASCADE,
  student_id uuid REFERENCES students(id) ON DELETE CASCADE,
  student_name text,
  description text NOT NULL DEFAULT 'School Fees',
  total_amount numeric NOT NULL DEFAULT 0,
  billing_period text,
  due_date date,
  notes text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE student_fees ENABLE ROW LEVEL SECURITY;

-- RLS: school-scoped access
CREATE POLICY "School members can view student_fees"
  ON student_fees FOR SELECT
  USING (
    school_id IN (SELECT school_id FROM profiles WHERE id = auth.uid())
    OR EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'system_engineer')
  );

CREATE POLICY "Admins can manage student_fees"
  ON student_fees FOR ALL
  USING (
    school_id IN (SELECT school_id FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'system_engineer'))
  );

