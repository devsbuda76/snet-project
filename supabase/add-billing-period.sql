-- Add billing_period column to payments table
-- Tracks which term/semester/trimester a payment belongs to
-- Values: term_1, term_2, term_3, term_4, semester_1, semester_2,
--         trimester_1, trimester_2, trimester_3, annual

ALTER TABLE payments ADD COLUMN IF NOT EXISTS billing_period text;
