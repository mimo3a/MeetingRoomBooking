package at.mci.meetingroombooking;

import at.mci.meetingroombooking.devices.DeviceTaskRunner;
import at.mci.meetingroombooking.notification.PushTaskRunner;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.utility.DockerImageName;

/**
 * Echte PostgreSQL 16 für Integrationstests. Einbinden mit {@code @Import(TestcontainersConfiguration.class)}.
 */
@TestConfiguration(proxyBeanMethods = false)
public class TestcontainersConfiguration {

    @Bean
    @ServiceConnection
    PostgreSQLContainer<?> postgresContainer() {
        return new PostgreSQLContainer<>(DockerImageName.parse("postgres:16-alpine"));
    }

    /**
     * Geräte-Aufgaben laufen in Tests sofort im aufrufenden Thread statt auf dem Geräte-Thread. So ist der
     * Gerätezustand direkt nach einer Anfrage geschrieben, und kein Hintergrund-Thread schreibt noch, während ein
     * Test schon aufräumt.
     */
    @Bean
    @Primary
    DeviceTaskRunner inlineDeviceTaskRunner() {
        return new DeviceTaskRunner() {
            @Override
            public void submit(Runnable task) {
                task.run();
            }
        };
    }

    /** Wie bei den Geräten: Push läuft in Tests sofort im aufrufenden Thread (Mock-Aufrufe direkt prüfbar). */
    @Bean
    @Primary
    PushTaskRunner inlinePushTaskRunner() {
        return new PushTaskRunner() {
            @Override
            public void submit(Runnable task) {
                task.run();
            }
        };
    }
}
