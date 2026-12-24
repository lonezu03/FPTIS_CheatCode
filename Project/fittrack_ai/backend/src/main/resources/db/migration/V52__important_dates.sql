-- Birthdays, anniversaries, memorial days (often by the lunar calendar) and document expiry dates.
CREATE TABLE important_dates (
    id varchar(255) PRIMARY KEY,
    user_id varchar(255) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title varchar(180) NOT NULL,
    kind varchar(20) NOT NULL,
    calendar varchar(10) NOT NULL,
    repeat_rule varchar(10) NOT NULL,
    day_of_month integer NOT NULL,
    month_of_year integer,
    year_value integer,
    remind_days varchar(40) NOT NULL,
    note varchar(500),
    created_at timestamp(6) NOT NULL,
    updated_at timestamp(6) NOT NULL,
    CONSTRAINT important_dates_kind_check CHECK (kind IN ('BIRTHDAY', 'ANNIVERSARY', 'MEMORIAL', 'DOCUMENT', 'OTHER')),
    CONSTRAINT important_dates_calendar_check CHECK (calendar IN ('SOLAR', 'LUNAR')),
    CONSTRAINT important_dates_repeat_check CHECK (repeat_rule IN ('NONE', 'YEARLY', 'MONTHLY')),
    CONSTRAINT important_dates_day_check CHECK (day_of_month BETWEEN 1 AND 31),
    CONSTRAINT important_dates_month_check CHECK (month_of_year IS NULL OR month_of_year BETWEEN 1 AND 12),
    CONSTRAINT important_dates_year_check CHECK (year_value IS NULL OR year_value BETWEEN 1900 AND 2100),
    CONSTRAINT important_dates_parts_check CHECK (
        (repeat_rule = 'MONTHLY')
        OR (repeat_rule = 'YEARLY' AND month_of_year IS NOT NULL)
        OR (repeat_rule = 'NONE' AND month_of_year IS NOT NULL AND year_value IS NOT NULL)
    )
);

CREATE INDEX idx_important_dates_user ON important_dates (user_id);
