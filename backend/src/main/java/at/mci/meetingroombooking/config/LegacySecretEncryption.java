package at.mci.meetingroombooking.config;

import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Verschlüsselt beim Start Boxcodes und Tür-PINs, die noch im Klartext stehen. Bis INT-35 speicherte der Platzhalter
 * ({@code PlaceholderSecretCipher}) Boxcodes unverschlüsselt; Flyway kann das nicht übernehmen, weil der Schlüssel
 * nur in der Umgebung liegt. Idempotent: Verschlüsselte Werte ({@link SecretCipher#isEncrypted}) bleiben unverändert.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class LegacySecretEncryption implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(LegacySecretEncryption.class);

    private final JdbcTemplate jdbc;
    private final SecretCipher cipher;

    LegacySecretEncryption(JdbcTemplate jdbc, SecretCipher cipher) {
        this.jdbc = jdbc;
        this.cipher = cipher;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        int rooms = encrypt("room", "keybox_pin_encrypted");
        int bookings = encrypt("booking", "door_pin_encrypted");
        if (rooms + bookings > 0) {
            log.info("Klartext verschlüsselt: {} Boxcodes, {} Tür-PINs", rooms, bookings);
        }
    }

    private int encrypt(String table, String column) {
        // Tabellen- und Spaltennamen sind feste Werte aus dieser Klasse, keine Eingaben
        List<Map<String, Object>> rows = jdbc.queryForList(
                "SELECT id, " + column + " AS value FROM " + table + " WHERE " + column + " IS NOT NULL");
        int changed = 0;
        for (Map<String, Object> row : rows) {
            String value = (String) row.get("value");
            if (!cipher.isEncrypted(value)) {
                jdbc.update("UPDATE " + table + " SET " + column + " = ? WHERE id = ?", cipher.encrypt(value),
                        row.get("id"));
                changed++;
            }
        }
        return changed;
    }
}
