-- A monthly rule due on the 31st used to become the 28th after February and stay there.
ALTER TABLE finance_recurring_rules ADD COLUMN due_day integer;
UPDATE finance_recurring_rules SET due_day = extract(day FROM next_due_date)::integer;
