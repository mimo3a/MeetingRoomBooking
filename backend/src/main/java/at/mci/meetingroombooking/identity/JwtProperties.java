package at.mci.meetingroombooking.identity;

import jakarta.validation.constraints.Positive;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

/**
 * Einstellungen für Login-Tokens (Präfix {@code app.jwt}).
 *
 * @param secret            HMAC-Schlüssel, mind. 32 Zeichen; leer = zufälliger Schlüssel pro Start (nur Entwicklung)
 * @param expirationMinutes Gültigkeit eines Tokens
 */
@Validated
@ConfigurationProperties(prefix = "app.jwt")
public record JwtProperties(String secret, @Positive long expirationMinutes) {
}
