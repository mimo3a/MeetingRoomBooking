package at.mci.meetingroombooking.notification;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Web Push nur mit VAPID-Schlüsseln. Ohne Schlüssel gibt es einen Client, der nie aufgerufen wird
 * ({@link NotificationService} prüft {@link VapidProperties#enabled()} vorher); In-App-Benachrichtigungen bleiben.
 */
@Configuration
class PushConfig {

    private static final Logger log = LoggerFactory.getLogger(PushConfig.class);

    @Bean
    PushClient pushClient(VapidProperties vapid) {
        if (vapid.enabled()) {
            return new WebPushClient(vapid);
        }
        log.info("Web Push ist aus: VAPID_PUBLIC_KEY/VAPID_PRIVATE_KEY nicht gesetzt (nur In-App-Benachrichtigungen)");
        return (target, payload, ttl, topic, urgent) -> {
            throw new IllegalStateException("Web Push ist nicht konfiguriert");
        };
    }
}
