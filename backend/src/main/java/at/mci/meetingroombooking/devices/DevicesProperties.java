package at.mci.meetingroombooking.devices;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import java.net.URI;
import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;
import org.springframework.validation.annotation.Validated;

/**
 * Einstellungen der Geräteanbindung (Präfix {@code devices}). Bedeutung und Defaults siehe CLAUDE.md,
 * Abschnitt Konfigurationsparameter.
 */
@Validated
@ConfigurationProperties(prefix = "devices")
public record DevicesProperties(@PositiveOrZero int ventilationFollowUpMinutes, @Valid Knx knx,
        @DefaultValue DoorSimulator doorSimulator) {

    public Duration ventilationFollowUp() {
        return Duration.ofMinutes(ventilationFollowUpMinutes);
    }

    /** Ob der Türsystem-Simulator Eingaben annimmt; ohne Angabe ja (wie {@code @DefaultValue} beim Binden). */
    public boolean doorSimulatorEnabled() {
        return doorSimulator == null || doorSimulator.enabled();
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

    /**
     * Türsystem-Simulator im Admin-Bereich (INT-36): spielt eine PIN-Eingabe an der Tür eines DIGITAL-Raums nach
     * und löst denselben Check-in aus wie ein echtes Türsystem. Nur dieser Endpunkt hängt am Schalter; PINs gehen
     * weiter an {@link DoorSystemGateway}. Ausschalten, sobald ein echtes Türsystem angebunden ist. Bewusst kein
     * globaler Schalter {@code devices.simulation.enabled} (mit INT-37 entfernt, ADR-017).
     */
    public record DoorSimulator(@DefaultValue("true") boolean enabled) {
    }
}
