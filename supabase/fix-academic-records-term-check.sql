-- Fix: Update term check constraint to include TVET semesters and trimesters
ALTER TABLE academic_records DROP CONSTRAINT IF EXISTS academic_records_term_check;
ALTER TABLE academic_records ADD CONSTRAINT academic_records_term_check
  CHECK (term IN ('Term 1', 'Term 2', 'Term 3', 'Term 4', 'Semester 1', 'Semester 2', 'Trimester 1', 'Trimester 2', 'Trimester 3'));
