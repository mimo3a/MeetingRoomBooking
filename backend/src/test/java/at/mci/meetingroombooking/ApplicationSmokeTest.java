package at.mci.meetingroombooking;

import static org.assertj.core.api.Assertions.assertThat;

import at.mci.meetingroombooking.booking.BookingProperties;
import at.mci.meetingroombooking.devices.DevicesProperties;
import java.time.Duration;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import(TestcontainersConfiguration.class)
class ApplicationSmokeTest {

    @Autowired
    TestRestTemplate rest;

    @Autowired
    JdbcTemplate jdbc;

    @Autowired
    BookingProperties bookingProperties;

    @Autowired
    DevicesProperties devicesProperties;

    @Test
    void healthEndpointIsUp() {
        ResponseEntity<String> response = rest.getForEntity("/actuator/health", String.class);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(response.getBody()).contains("\"status\":\"UP\"");
    }

    @Test
    void swaggerUiAndApiDocsArePublic() {
        assertThat(rest.getForEntity("/swagger-ui/index.html", String.class).getStatusCode())
                .isEqualTo(HttpStatus.OK);
        assertThat(rest.getForEntity("/v3/api-docs", String.class).getStatusCode())
                .isEqualTo(HttpStatus.OK);
    }

    @Test
    void apiRequiresAuthentication() {
        assertThat(rest.getForEntity("/api/v1/rooms", String.class).getStatusCode())
                .isEqualTo(HttpStatus.UNAUTHORIZED);
    }

    @Test
    void flywayCreatesExtensionAndShedlockTable() {
        Integer extensions = jdbc.queryForObject(
                "SELECT count(*) FROM pg_extension WHERE extname = 'btree_gist'", Integer.class);
        Integer tables = jdbc.queryForObject(
                "SELECT count(*) FROM information_schema.tables WHERE table_name = 'shedlock'", Integer.class);

        assertThat(extensions).isEqualTo(1);
        assertThat(tables).isEqualTo(1);
    }

    @Test
    void configurationDefaultsMatchClaudeMd() {
        assertThat(bookingProperties.checkinWindowMinutes()).isEqualTo(5);
        assertThat(bookingProperties.reminderBeforeStartMinutes()).isEqualTo(5);
        assertThat(bookingProperties.reminderBeforeDeadlineMinutes()).isEqualTo(2);
        assertThat(bookingProperties.maxParallelPerUser()).isEqualTo(2);
        assertThat(bookingProperties.maxDurationMinutes()).isEqualTo(240);
        assertThat(bookingProperties.maxAdvanceDays()).isEqualTo(30);
        assertThat(bookingProperties.minLeadMinutesRemote()).isEqualTo(60);
        assertThat(bookingProperties.releaseJobIntervalSeconds()).isEqualTo(30);
        assertThat(devicesProperties.ventilationFollowUpMinutes()).isEqualTo(10);
        assertThat(devicesProperties.knx().enabled()).isFalse();
        assertThat(devicesProperties.knx().baseUrl()).hasToString("http://10.0.0.12:8080");
        assertThat(devicesProperties.knx().roomId()).isNull();
        assertThat(devicesProperties.knx().connectTimeout()).isEqualTo(Duration.ofSeconds(2));
        assertThat(devicesProperties.knx().readTimeout()).isEqualTo(Duration.ofSeconds(15));
    }
}
