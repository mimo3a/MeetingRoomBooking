package at.mci.meetingroombooking.devices;

import jakarta.validation.constraints.PositiveOrZero;
import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

/**
 * Einstellungen der Geräteanbindung (Präfix {@code devices}). Bedeutung und Defaults siehe CLAUDE.md,
 * Abschnitt Konfigurationsparameter. Die KNX-Anbindung ({@code devices.knx.*}) kommt mit INT-89.
 */
@Validated
@ConfigurationProperties(prefix = "devices")
public record DevicesProperties(@PositiveOrZero int ventilationFollowUpMinutes) {

    public Duration ventilationFollowUp() {
        return Duration.ofMinutes(ventilationFollowUpMinutes);
    }
}
