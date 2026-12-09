package com.prettynails.config;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.jdbc.core.ConnectionCallback;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * Repairs the booking slot unique index so that only PENDING and CONFIRMED
 * bookings hold a time slot. Cancelled bookings must not block new ones.
 * PostgreSQL only.
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class BookingSlotIndexInitializer implements ApplicationRunner {

    static final String DROP_BLOCKING_INDEXES = """
            DO $$
            DECLARE r RECORD;
            BEGIN
              FOR r IN
                SELECT i.relname AS index_name, c.conname AS constraint_name
                FROM pg_index x
                JOIN pg_class i ON i.oid = x.indexrelid
                LEFT JOIN pg_constraint c ON c.conindid = x.indexrelid AND c.conrelid = x.indrelid
                WHERE x.indrelid = to_regclass('bookings')
                  AND x.indisunique AND NOT x.indisprimary
                  AND (i.relname = 'uk_booking_slot_active'
                       OR (x.indpred IS NULL AND EXISTS (
                             SELECT 1 FROM pg_attribute a
                             WHERE a.attrelid = x.indrelid
                               AND a.attnum = ANY(x.indkey)
                               AND a.attname = 'start_time')))
              LOOP
                IF r.constraint_name IS NOT NULL THEN
                  EXECUTE format('ALTER TABLE bookings DROP CONSTRAINT %I', r.constraint_name);
                ELSE
                  EXECUTE format('DROP INDEX %I', r.index_name);
                END IF;
              END LOOP;
            END $$
            """;

    static final String CREATE_ACTIVE_SLOT_INDEX = """
            CREATE UNIQUE INDEX IF NOT EXISTS uk_booking_slot_active
            ON bookings (appointment_date, start_time)
            WHERE status IN ('PENDING', 'CONFIRMED')
            """;

    private final JdbcTemplate jdbcTemplate;

    @Override
    public void run(ApplicationArguments args) {
        try {
            String database = jdbcTemplate.execute(
                    (ConnectionCallback<String>) con -> con.getMetaData().getDatabaseProductName());
            if (!"PostgreSQL".equalsIgnoreCase(database)) {
                return;
            }
            jdbcTemplate.execute(DROP_BLOCKING_INDEXES);
            jdbcTemplate.execute(CREATE_ACTIVE_SLOT_INDEX);
            log.info("Booking slot index verified");
        } catch (Exception e) {
            log.warn("Could not repair booking slot index: {}", e.getMessage());
        }
    }
}
