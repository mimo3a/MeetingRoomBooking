package at.mci.meetingroombooking.booking;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.IOException;
import java.net.URI;
import org.junit.jupiter.api.Test;
import org.springframework.boot.context.properties.bind.Binder;
import org.springframework.boot.env.YamlPropertySourceLoader;
import org.springframework.core.env.StandardEnvironment;
import org.springframework.core.io.ClassPathResource;

/**
 * Einstellungen des Kalenderexports (INT-41): Die Werte aus {@code application.yml} binden ohne Umgebungsvariablen an
 * {@link CalendarProperties} (der Start des Backends lässt sich hier ohne Docker nicht prüfen), und eine unbrauchbare
 * App-Adresse bricht den Start mit einer klaren Meldung ab.
 */
class CalendarPropertiesTest {

    @Test
    void applicationYmlBindsWithDefaults() throws IOException {
        StandardEnvironment environment = new StandardEnvironment();
        new YamlPropertySourceLoader().load("application", new ClassPathResource("application.yml"))
                .forEach(source -> environment.getPropertySources().addLast(source));
        environment.getPropertySources().remove(StandardEnvironment.SYSTEM_ENVIRONMENT_PROPERTY_SOURCE_NAME);

        CalendarProperties properties = Binder.get(environment).bind("calendar", CalendarProperties.class).get();

        assertThat(properties.appUrl()).isEqualTo(URI.create("http://localhost:5173"));
        assertThat(properties.feedPastDays()).isEqualTo(30);
    }

    @Test
    void baseAndHostComeFromTheAppUrl() {
        CalendarProperties properties = new CalendarProperties(URI.create("https://raumbuchung.example.org/"), 30);

        assertThat(properties.base()).isEqualTo("https://raumbuchung.example.org");
        assertThat(properties.host()).isEqualTo("raumbuchung.example.org");
    }

    @Test
    void appUrlMustBeAnAbsoluteHttpAddress() {
        assertThatThrownBy(() -> new CalendarProperties(URI.create("/buchungen"), 30))
                .isInstanceOf(IllegalArgumentException.class).hasMessageContaining("APP_PUBLIC_URL");
        assertThatThrownBy(() -> new CalendarProperties(URI.create("ftp://raumbuchung.example.org"), 30))
                .isInstanceOf(IllegalArgumentException.class);
        assertThat(new CalendarProperties(URI.create("http://localhost:5173"), 1).host()).isEqualTo("localhost");
    }
}
