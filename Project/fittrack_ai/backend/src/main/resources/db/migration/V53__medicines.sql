-- Medicines and vitamins with their daily times, the doses that were recorded and the stock left.
CREATE TABLE medicines (
    id varchar(255) PRIMARY KEY,
    user_id varchar(255) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name varchar(120) NOT NULL,
    amount numeric(8, 2) NOT NULL,
    unit varchar(20) NOT NULL,
    dose_times varchar(80) NOT NULL,
    days_of_week varchar(80) NOT NULL,
    start_date date NOT NULL,
    end_date date,
    stock numeric(8, 2),
    note varchar(300),
    reminder_enabled boolean NOT NULL,
    schedule_since timestamp(6) NOT NULL,
    next_run_at timestamp(6),
    created_at timestamp(6) NOT NULL,
    CONSTRAINT medicines_amount_check CHECK (amount > 0),
    CONSTRAINT medicines_stock_check CHECK (stock IS NULL OR stock >= 0),
    CONSTRAINT medicines_dates_check CHECK (end_date IS NULL OR end_date >= start_date)
);

CREATE INDEX idx_medicines_user ON medicines (user_id);
CREATE INDEX idx_medicines_next_run ON medicines (next_run_at);

CREATE TABLE medicine_doses (
    id varchar(255) PRIMARY KEY,
    medicine_id varchar(255) NOT NULL REFERENCES medicines(id) ON DELETE CASCADE,
    dose_date date NOT NULL,
    dose_time time(6) NOT NULL,
    status varchar(10) NOT NULL,
    stock_used numeric(8, 2) NOT NULL,
    recorded_at timestamp(6) NOT NULL,
    CONSTRAINT medicine_doses_status_check CHECK (status IN ('TAKEN', 'SKIPPED')),
    CONSTRAINT uk_medicine_doses_slot UNIQUE (medicine_id, dose_date, dose_time)
);
