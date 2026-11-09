package at.mci.meetingroombooking.booking;

import jakarta.validation.constraints.Positive;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

/**
 * Buchungsregeln aus {@code application.yml} (Präfix {@code booking}).
 * Bedeutung und Defaults siehe CLAUDE.md, Abschnitt Konfigurationsparameter.
 */
@Validated
@ConfigurationProperties(prefix = "booking")
public record BookingProperties(
        @Positive int checkinWindowMinutes,
        @Positive int reminderBeforeStartMinutes,
        @Positive int reminderBeforeDeadlineMinutes,
        @Positive int maxParallelPerUser,
        @Positive int maxDurationMinutes,
        @Positive int maxAdvanceDays,
        @Positive int minLeadMinutesRemote,
        @Positive int releaseJobIntervalSeconds,
        // Serienbuchungen (INT-93): höchstens so viele Wochen ab dem ersten Termin, auch über max-advance-days hinaus
        @Positive int seriesMaxWeeks) {
}
