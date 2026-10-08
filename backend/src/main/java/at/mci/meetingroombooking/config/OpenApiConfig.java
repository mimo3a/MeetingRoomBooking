package at.mci.meetingroombooking.config;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class OpenApiConfig {

    @Bean
    OpenAPI meetingRoomBookingOpenApi() {
        return new OpenAPI().info(new Info()
                .title("MeetingRoomBooking API")
                .description("REST-API für die Buchung von Meetingräumen am MCI")
                .version("v1"));
    }
}
