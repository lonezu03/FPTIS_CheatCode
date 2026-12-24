CREATE TABLE push_subscriptions (
    id varchar(255) PRIMARY KEY,
    user_id varchar(255) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    endpoint varchar(1000) NOT NULL,
    p256dh varchar(120) NOT NULL,
    auth_secret varchar(60) NOT NULL,
    created_at timestamp(6) NOT NULL,
    CONSTRAINT uk_push_subscription_endpoint UNIQUE (endpoint)
);

CREATE INDEX idx_push_subscription_user ON push_subscriptions (user_id);

-- No row means every category is enabled.
CREATE TABLE push_preferences (
    user_id varchar(255) PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    muted_categories varchar(200) NOT NULL
);
