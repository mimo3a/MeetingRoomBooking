package at.mci.meetingroombooking.devices;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Einstellungen der Geräteanbindung (Präfix {@code devices}).
 */
@ConfigurationProperties(prefix = "devices")
public record DevicesProperties(Simulation simulation) {

    public record Simulation(boolean enabled) {
    }
}
