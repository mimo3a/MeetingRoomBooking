package at.mci.meetingroombooking.devices;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import java.net.URI;
import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

/**
 * Einstellungen der Geräteanbindung (Präfix {@code devices}). Bedeutung und Defaults siehe CLAUDE.md,
 * Abschnitt Konfigurationsparameter.
 */
@Validated
@ConfigurationProperties(prefix = "devices")
public record DevicesProperties(@PositiveOrZero int ventilationFollowUpMinutes, @Valid Knx knx) {

    public Duration ventilationFollowUp() {
        return Duration.ofMinutes(ventilationFollowUpMinutes);
    }

    /**
     * KNX-Anbindung über den Raspberry Pi (INT-89): nur das Licht eines einzigen DIGITAL-Raums ({@code roomId}),
     * alles andere bleibt Simulation. {@code roomId} wird erst beim Start geprüft (Raum existiert, DIGITAL),
     * weil es ohne {@code enabled} leer sein darf.
     */
    public record Knx(
            boolean enabled,
            @NotNull URI baseUrl,
            Long roomId,
            @NotNull Duration connectTimeout,
            @NotNull Duration readTimeout) {
    }
}
