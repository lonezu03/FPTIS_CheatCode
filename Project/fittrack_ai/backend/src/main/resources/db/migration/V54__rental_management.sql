-- One opt-in module. No import, linking by email or change to existing module grants.
ALTER TABLE users ADD COLUMN rental_enabled boolean NOT NULL DEFAULT false;

CREATE TABLE rental_properties (
    id varchar(255) PRIMARY KEY,
    version bigint NOT NULL DEFAULT 0,
    owner_id varchar(255) NOT NULL REFERENCES users(id),
    name varchar(120) NOT NULL,
    address varchar(300),
    bank_name varchar(120),
    account_number varchar(60),
    account_name varchar(120),
    qr_url varchar(500)
);
CREATE INDEX idx_rental_properties_owner ON rental_properties(owner_id);

CREATE TABLE rental_staff (
    id varchar(255) PRIMARY KEY,
    version bigint NOT NULL DEFAULT 0,
    property_id varchar(255) NOT NULL REFERENCES rental_properties(id),
    user_id varchar(255) NOT NULL REFERENCES users(id),
    permissions varchar(120) NOT NULL,
    UNIQUE (property_id, user_id)
);
CREATE INDEX idx_rental_staff_user ON rental_staff(user_id);

CREATE TABLE rental_rooms (
    id varchar(255) PRIMARY KEY,
    version bigint NOT NULL DEFAULT 0,
    property_id varchar(255) NOT NULL REFERENCES rental_properties(id),
    name varchar(80) NOT NULL,
    rent bigint NOT NULL CHECK (rent >= 0),
    maintenance boolean NOT NULL,
    note varchar(500),
    UNIQUE (property_id, name)
);

CREATE TABLE rental_tenants (
    id varchar(255) PRIMARY KEY,
    version bigint NOT NULL DEFAULT 0,
    property_id varchar(255) NOT NULL REFERENCES rental_properties(id),
    user_id varchar(255) REFERENCES users(id),
    name varchar(120) NOT NULL,
    phone varchar(32),
    note varchar(500),
    UNIQUE (property_id, user_id)
);
CREATE INDEX idx_rental_tenants_user ON rental_tenants(user_id);

CREATE TABLE rental_contracts (
    id varchar(255) PRIMARY KEY,
    version bigint NOT NULL DEFAULT 0,
    property_id varchar(255) NOT NULL REFERENCES rental_properties(id),
    room_id varchar(255) NOT NULL REFERENCES rental_rooms(id),
    tenant_id varchar(255) NOT NULL REFERENCES rental_tenants(id),
    start_date date NOT NULL,
    end_date date,
    rent bigint NOT NULL CHECK (rent >= 0),
    deposit bigint NOT NULL CHECK (deposit >= 0),
    note varchar(500),
    CHECK (end_date IS NULL OR start_date <= end_date)
);
CREATE INDEX idx_rental_contracts_property ON rental_contracts(property_id, start_date);
CREATE INDEX idx_rental_contracts_room ON rental_contracts(room_id, start_date, end_date);
CREATE INDEX idx_rental_contracts_tenant ON rental_contracts(tenant_id);

CREATE TABLE rental_readings (
    id varchar(255) PRIMARY KEY,
    version bigint NOT NULL DEFAULT 0,
    property_id varchar(255) NOT NULL REFERENCES rental_properties(id),
    room_id varchar(255) NOT NULL REFERENCES rental_rooms(id),
    period varchar(7) NOT NULL,
    electric_previous numeric(13,3) NOT NULL CHECK (electric_previous >= 0),
    electric_current numeric(13,3) NOT NULL CHECK (electric_current >= electric_previous),
    electric_rate bigint NOT NULL CHECK (electric_rate >= 0),
    water_previous numeric(13,3) NOT NULL CHECK (water_previous >= 0),
    water_current numeric(13,3) NOT NULL CHECK (water_current >= water_previous),
    water_rate bigint NOT NULL CHECK (water_rate >= 0),
    UNIQUE (room_id, period)
);
CREATE INDEX idx_rental_readings_property ON rental_readings(property_id, period);

CREATE TABLE rental_invoices (
    id varchar(255) PRIMARY KEY,
    version bigint NOT NULL DEFAULT 0,
    property_id varchar(255) NOT NULL REFERENCES rental_properties(id),
    room_id varchar(255) NOT NULL REFERENCES rental_rooms(id),
    contract_id varchar(255) NOT NULL REFERENCES rental_contracts(id),
    reading_id varchar(255) NOT NULL REFERENCES rental_readings(id) UNIQUE,
    period varchar(7) NOT NULL,
    due_date date,
    rent bigint NOT NULL CHECK (rent >= 0),
    electric_amount bigint NOT NULL CHECK (electric_amount >= 0),
    water_amount bigint NOT NULL CHECK (water_amount >= 0),
    service_amount bigint NOT NULL CHECK (service_amount >= 0),
    discount bigint NOT NULL CHECK (discount >= 0),
    total bigint NOT NULL CHECK (total >= 0),
    note varchar(500),
    CHECK (total = rent + electric_amount + water_amount + service_amount - discount),
    UNIQUE (room_id, period)
);
CREATE INDEX idx_rental_invoices_period ON rental_invoices(property_id, period);
CREATE INDEX idx_rental_invoices_contract ON rental_invoices(contract_id);

-- A submitted transfer becomes a receipt only once the reviewer approves it.
CREATE TABLE rental_payments (
    id varchar(255) PRIMARY KEY,
    version bigint NOT NULL DEFAULT 0,
    property_id varchar(255) NOT NULL REFERENCES rental_properties(id),
    invoice_id varchar(255) NOT NULL REFERENCES rental_invoices(id),
    created_by varchar(255) NOT NULL REFERENCES users(id),
    operation_id varchar(80) NOT NULL,
    amount bigint NOT NULL CHECK (amount > 0),
    paid_at date NOT NULL,
    method varchar(20) NOT NULL CHECK (method IN ('CASH','BANK_TRANSFER')),
    component varchar(20) CHECK (component IN ('RENT','ELECTRIC','WATER','SERVICE')),
    note varchar(500),
    status varchar(20) NOT NULL CHECK (status IN ('RECORDED','PENDING','APPROVED','REJECTED')),
    created_at timestamp(6) NOT NULL,
    reviewed_by varchar(255) REFERENCES users(id),
    reviewed_at timestamp(6),
    reason varchar(500),
    UNIQUE (created_by, operation_id)
);
CREATE INDEX idx_rental_payments_invoice ON rental_payments(invoice_id, status);
CREATE INDEX idx_rental_payments_property ON rental_payments(property_id, status);

CREATE TABLE rental_notices (
    id varchar(255) PRIMARY KEY,
    version bigint NOT NULL DEFAULT 0,
    property_id varchar(255) NOT NULL REFERENCES rental_properties(id) ON DELETE CASCADE,
    recipient_id varchar(255) NOT NULL REFERENCES users(id),
    title varchar(160) NOT NULL,
    message varchar(1000) NOT NULL,
    created_at timestamp(6) NOT NULL,
    read_at timestamp(6)
);
CREATE INDEX idx_rental_notices_recipient ON rental_notices(property_id, recipient_id, created_at);
