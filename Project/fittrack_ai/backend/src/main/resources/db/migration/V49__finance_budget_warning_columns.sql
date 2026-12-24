-- FinanceBudget used to map to warned80_at/warned100_at while V25 created warned_80_at/warned_100_at,
-- so a new database failed schema validation. The entity now uses the V25 names; this keeps databases
-- whose table predates V25 working. Any old columns are left alone, and alerts are deduplicated by key.
ALTER TABLE finance_budgets ADD COLUMN IF NOT EXISTS warned_80_at timestamp(6);
ALTER TABLE finance_budgets ADD COLUMN IF NOT EXISTS warned_100_at timestamp(6);
