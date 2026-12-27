package com.fittrack.database;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

@Testcontainers(disabledWithoutDocker = true)
class FlywayPostgresMigrationTest {

    @Container
    static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:16-alpine")
            .withDatabaseName("fittrack_migration_test")
            .withUsername("fittrack")
            .withPassword("fittrack");

    @Test
    void appliesEveryMigrationToRealPostgresAndCreatesCriticalSchema() throws Exception {
        Flyway flyway = Flyway.configure()
                .dataSource(POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword())
                .locations("classpath:db/migration")
                .baselineOnMigrate(true)
                .baselineVersion("0")
                .load();

        MigrationFiles expected = MigrationFiles.read();
        var result = flyway.migrate();

        assertEquals(expected.count(), result.migrationsExecuted);
        assertEquals(expected.latestVersion(), flyway.info().current().getVersion().getVersion());
        try (Connection connection = DriverManager.getConnection(
                POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword()
        )) {
            assertTrue(exists(connection,
                    "select 1 from information_schema.tables where table_name = 'lunch_payment_requests'"));
            assertTrue(exists(connection,
                    "select 1 from information_schema.columns where table_name = 'users' and column_name = 'rental_enabled' and is_nullable = 'NO'"));
            assertTrue(exists(connection,
                    "select 1 from pg_indexes where indexname = 'idx_rental_payments_invoice'"));
            assertTrue(exists(connection,
                    "select 1 from pg_indexes where indexname = 'idx_todos_calendar_owner_anchor'"));
            assertTrue(exists(connection,
                    "select 1 from pg_indexes where indexname = 'idx_schedule_calendar_owner_repeat'"));
            assertTrue(exists(connection,
                    "select 1 from information_schema.columns where table_name = 'users' and column_name = 'token_version'"));
            assertTrue(exists(connection,
                    "select 1 from information_schema.columns where table_name = 'health_reminders' and column_name = 'next_run_at'"));
            assertTrue(exists(connection,
                    "select 1 from information_schema.columns where table_name = 'users' and column_name = 'email_notifications_enabled'"));
            assertTrue(exists(connection,
                    "select 1 from information_schema.columns where table_name = 'user_auth_tokens' and column_name = 'failed_attempts'"));
            assertTrue(exists(connection,
                    "select 1 from pg_indexes where indexname = 'idx_meal_logs_user_date'"));
            assertTrue(exists(connection,
                    "select 1 from information_schema.columns where table_name = 'workout_sets' and column_name = 'set_type'"));
            assertTrue(exists(connection,
                    "select 1 from information_schema.columns where table_name = 'workout_sets' and column_name = 'exercise_order'"));
            assertTrue(exists(connection,
                    "select 1 from information_schema.tables where table_name = 'nutrition_day_states'"));
            assertTrue(exists(connection,
                    "select 1 from information_schema.tables where table_name = 'water_logs'"));
            assertTrue(exists(connection,
                    "select 1 from information_schema.columns where table_name = 'meal_items' and column_name = 'serving_unit'"));
            assertTrue(exists(connection,
                    "select 1 from information_schema.tables where table_name = 'favorite_quotes'"));
            assertTrue(exists(connection,
                    "select 1 from information_schema.columns where table_name = 'users' and column_name = 'quote_enabled'"));
            assertTrue(exists(connection,
                    "select 1 from information_schema.tables where table_name = 'exercise_preferences'"));
            assertTrue(exists(connection,
                    "select 1 from information_schema.tables where table_name = 'nutrition_collections'"));
            assertTrue(exists(connection,
                    "select 1 from information_schema.tables where table_name = 'weekly_checkins'"));
            assertTrue(exists(connection,
                    "select 1 from information_schema.tables where table_name = 'health_connect_records'"));
            assertTrue(exists(connection,
                    "select 1 from information_schema.tables where table_name = 'progress_photos'"));
            assertTrue(exists(connection,
                    "select 1 from information_schema.tables where table_name = 'finance_transactions'"));
            assertTrue(exists(connection,
                    "select 1 from information_schema.columns where table_name = 'users' and column_name = 'finance_enabled'"));
            for (String table : new String[]{"training_cycles", "training_appointments", "nutrition_planned_meals", "nutrition_grocery_weeks", "personal_tracking_entries", "personal_tracking_checkins", "finance_savings_goals", "finance_savings_operations", "template_shares"}) {
                assertTrue(exists(connection,"select 1 from information_schema.tables where table_name = '"+table+"'"),table);
            }
            for(String table:new String[]{"pantry_batches","pantry_operations","food_purchase_prices","shared_expense_groups","shared_expense_members","shared_expenses","shared_expense_settlements","shared_expense_audit","focus_sessions","focus_operations","habit_schedule_history","rate_limit_buckets","push_subscriptions","push_preferences","stored_images"}){
                assertTrue(exists(connection,"select 1 from information_schema.tables where table_name = '"+table+"'"),table);
            }
            assertEquals(expected.count(), count(connection,
                    "select count(*) from flyway_schema_history where success"));
        }
    }

    @Test
    void movesEmbeddedCatalogImagesWithoutLosingAByte() throws Exception {
        var configuration = Flyway.configure()
                .dataSource(POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword())
                .locations("classpath:db/migration")
                .schemas("image_move").defaultSchema("image_move")
                .baselineOnMigrate(true).baselineVersion("0");
        configuration.target("49").load().migrate();

        String shared = "data:image/png;base64," + "QUJD".repeat(20_000);
        String single = "data:image/webp;base64,UklGRg==";
        try (Connection connection = DriverManager.getConnection(
                POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword())) {
            try (var statement = connection.createStatement()) {
                statement.execute("set search_path to image_move");
                statement.execute("insert into foods(id, name, image_url) values ('f1', 'Cơm', '" + shared
                        + "'), ('f2', 'Phở', 'https://example.com/pho.jpg'), ('f3', 'Bún', null)");
                statement.execute("insert into exercises(id, name, image_url) values ('e1', 'Đẩy ngực', '" + single
                        + "'), ('e2', 'Kéo xà', '" + shared + "')");
            }
            configuration.target("latest").load().migrate();

            assertEquals(2, count(connection, "select count(*) from stored_images"));
            for (String[] expected : new String[][]{{"foods", "f1", shared}, {"exercises", "e1", single}, {"exercises", "e2", shared}}) {
                assertTrue(exists(connection, "select 1 from " + expected[0] + " c join stored_images s on s.id = c.image_url"
                        + " where c.id = '" + expected[1] + "' and s.data_uri = '" + expected[2] + "'"), expected[1]);
            }
            assertTrue(exists(connection, "select 1 from foods where id = 'f2' and image_url = 'https://example.com/pho.jpg'"));
            assertTrue(exists(connection, "select 1 from foods where id = 'f3' and image_url is null"));
        }
    }

    private boolean exists(Connection connection, String sql) throws Exception {
        try (var statement = connection.prepareStatement(sql);
             ResultSet resultSet = statement.executeQuery()) {
            return resultSet.next();
        }
    }

    private int count(Connection connection, String sql) throws Exception {
        try (var statement = connection.prepareStatement(sql);
             ResultSet resultSet = statement.executeQuery()) {
            resultSet.next();
            return resultSet.getInt(1);
        }
    }
}
