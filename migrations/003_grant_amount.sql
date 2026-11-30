-- Grant amount the applicant is requesting, in whole US dollars.
-- Nullable only because applications made before this field existed don't have one;
-- the intake API requires it for every new application.
ALTER TABLE applications
  ADD COLUMN amount_requested_usd INTEGER
  CHECK (amount_requested_usd BETWEEN 2000 AND 400000);
