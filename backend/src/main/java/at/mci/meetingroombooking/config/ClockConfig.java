package at.mci.meetingroombooking.config;

import java.time.Clock;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Uhr für Fachregeln (z. B. Mindestvorlauf), damit Tests einen festen Zeitpunkt setzen können. */
@Configuration(proxyBeanMethods = false)
public class ClockConfig {

    @Bean
    Clock clock() {
        return Clock.systemUTC();
    }
}
