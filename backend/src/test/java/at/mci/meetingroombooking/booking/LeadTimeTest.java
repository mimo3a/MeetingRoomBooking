package at.mci.meetingroombooking.booking;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import org.junit.jupiter.api.Test;

/**
 * Netzwerk-Regel (INT-29): Vorlauf je Standort, frühester Beginn auf dem Raster und die Meldung mit Uhrzeit und
 * Grund. Ohne Datenbank; den Weg über HTTP prüfen {@code BookingControllerLocationTest} und (mit Docker)
 * {@code BookingIntegrationTest}.
 */
class LeadTimeTest {

    private static final ZoneId VIENNA = ZoneId.of("Europe/Vienna");
    /** Montag, 2. November 2026 */
    private static final LocalDate MONDAY = LocalDate.of(2026, 11, 2);
    private static final int REMOTE_MINUTES = 60;
    private static final long MCI_I = 1;

    private static Instant at(LocalDate day, int hour, int minute) {
        return day.atTime(hour, minute).atZone(VIENNA).toInstant();
    }

    private static LeadTime lead(SimulatedLocation location, int walkMinutes) {
        return LeadTime.of(MCI_I, "MCI I", walkMinutes, location, REMOTE_MINUTES);
    }

    @Test
    void walkingTimeCountsOnlyInTheNetworkOfTheRoomsBuilding() {
        assertThat(lead(SimulatedLocation.inBuilding(MCI_I), 4))
                .isEqualTo(new LeadTime(4, LeadTime.Basis.WALK, "MCI I"));
        assertThat(lead(SimulatedLocation.inBuilding(2), 4))
                .isEqualTo(new LeadTime(60, LeadTime.Basis.OTHER_BUILDING, "MCI I"));
        assertThat(lead(SimulatedLocation.REMOTE, 4)).isEqualTo(new LeadTime(60, LeadTime.Basis.REMOTE, "MCI I"));
    }

    @Test
    void startMustNotLieBeforeNowPlusLeadToTheSecond() {
        Instant now = at(MONDAY, 9, 50);
        LeadTime remote = lead(SimulatedLocation.REMOTE, 4);
        assertThat(remote.allows(at(MONDAY, 10, 45), now)).isFalse();
        assertThat(remote.allows(at(MONDAY, 11, 0), now)).isTrue();
        // Genau jetzt plus Vorlauf geht noch
        assertThat(remote.allows(at(MONDAY, 10, 45), at(MONDAY, 9, 45))).isTrue();
        assertThat(remote.allows(at(MONDAY, 10, 45), at(MONDAY, 9, 45).plusSeconds(1))).isFalse();

        LeadTime walk = lead(SimulatedLocation.inBuilding(MCI_I), 4);
        assertThat(walk.allows(at(MONDAY, 9, 45), now)).isFalse();
        assertThat(walk.allows(at(MONDAY, 10, 0), now)).isTrue();
    }

    @Test
    void earliestStartIsRoundedUpToTheQuarterHour() {
        LeadTime remote = lead(SimulatedLocation.REMOTE, 4);
        assertThat(remote.earliestStart(at(MONDAY, 9, 50))).isEqualTo(at(MONDAY, 11, 0));
        // Auf dem Raster bleibt der Zeitpunkt, wie er ist; eine Sekunde später ist es die nächste Viertelstunde
        assertThat(remote.earliestStart(at(MONDAY, 9, 45))).isEqualTo(at(MONDAY, 10, 45));
        assertThat(remote.earliestStart(at(MONDAY, 9, 45).plusSeconds(1))).isEqualTo(at(MONDAY, 11, 0));
        assertThat(remote.earliestStart(at(MONDAY, 9, 45).plusNanos(1))).isEqualTo(at(MONDAY, 11, 0));
        assertThat(lead(SimulatedLocation.inBuilding(MCI_I), 4).earliestStart(at(MONDAY, 9, 50)))
                .isEqualTo(at(MONDAY, 10, 0));
    }

    @Test
    void messageNamesTheEarliestTimeInViennaAndTheReason() {
        Instant now = at(MONDAY, 9, 50);
        Instant wish = at(MONDAY, 10, 30);

        assertThat(lead(SimulatedLocation.REMOTE, 4).message(now, wish))
                .isEqualTo("Nicht im MCI-Netz frühestens ab 11:00 buchbar (60 Minuten Vorlauf).");
        assertThat(lead(SimulatedLocation.inBuilding(4), 4).message(now, wish))
                .isEqualTo("Aus dem Netz eines anderen Gebäudes frühestens ab 11:00 buchbar (60 Minuten Vorlauf).");
        assertThat(lead(SimulatedLocation.inBuilding(MCI_I), 4).message(now, at(MONDAY, 9, 45)))
                .isEqualTo("Im Netz von MCI I frühestens ab 10:00 buchbar (4 Minuten Gehzeit).");
        // Ohne Gehzeit kein „0 Minuten“
        assertThat(lead(SimulatedLocation.inBuilding(MCI_I), 0).message(now, at(MONDAY, 9, 45)))
                .isEqualTo("Im Netz von MCI I frühestens ab 10:00 buchbar.");
    }

    @Test
    void oneMinuteIsSingular() {
        // Seed-Raum II-0.03 hat 1 Minute Gehzeit; der Vorlauf kann ebenso auf 1 stehen
        Instant now = at(MONDAY, 9, 59).plusSeconds(30);
        assertThat(lead(SimulatedLocation.inBuilding(MCI_I), 1).message(now, at(MONDAY, 10, 0)))
                .isEqualTo("Im Netz von MCI I frühestens ab 10:15 buchbar (1 Minute Gehzeit).");
        LeadTime oneMinuteRemote = LeadTime.of(MCI_I, "MCI I", 4, SimulatedLocation.REMOTE, 1);
        assertThat(oneMinuteRemote.message(now, at(MONDAY, 10, 0)))
                .isEqualTo("Nicht im MCI-Netz frühestens ab 10:15 buchbar (1 Minute Vorlauf).");
        LeadTime oneMinuteOther = LeadTime.of(MCI_I, "MCI I", 4, SimulatedLocation.inBuilding(2), 1);
        assertThat(oneMinuteOther.message(now, at(MONDAY, 10, 0)))
                .isEqualTo("Aus dem Netz eines anderen Gebäudes frühestens ab 10:15 buchbar (1 Minute Vorlauf).");
        assertThat(LeadTime.minutes(2)).isEqualTo("2 Minuten");
    }

    @Test
    void messageNamesTheDayWhenTheEarliestStartIsOnAnotherDay() {
        Instant lateEvening = at(MONDAY, 23, 30);
        assertThat(lead(SimulatedLocation.REMOTE, 4).message(lateEvening, at(MONDAY, 23, 45)))
                .isEqualTo("Nicht im MCI-Netz frühestens ab Dienstag, 3. November, 00:30 buchbar (60 Minuten Vorlauf).");
        // Österreichisch: „Jänner“
        LocalDate january = LocalDate.of(2027, 1, 4);
        assertThat(lead(SimulatedLocation.REMOTE, 4).message(at(january, 23, 30), at(january, 23, 45)))
                .isEqualTo("Nicht im MCI-Netz frühestens ab Dienstag, 5. Jänner, 00:30 buchbar (60 Minuten Vorlauf).");
    }

    @Test
    void earliestStartAndMessageFollowTheClockChange() {
        LeadTime remote = lead(SimulatedLocation.REMOTE, 4);
        // Sommerzeit (28. März 2027): 01:30 MEZ plus 60 Minuten ist 03:30 MESZ, nicht 02:30
        Instant spring = LocalDateTime.of(2027, 3, 28, 1, 30).atOffset(ZoneOffset.ofHours(1)).toInstant();
        assertThat(remote.earliestStart(spring)).isEqualTo(Instant.parse("2027-03-28T01:30:00Z"));
        assertThat(remote.message(spring, spring)).contains("ab 03:30 ");
        // Winterzeit (25. Oktober 2026): 02:50 MESZ plus 60 Minuten ist 02:50 MEZ, aufgerundet 03:00 MEZ
        Instant autumn = LocalDateTime.of(2026, 10, 25, 2, 50).atOffset(ZoneOffset.ofHours(2)).toInstant();
        assertThat(remote.earliestStart(autumn)).isEqualTo(Instant.parse("2026-10-25T02:00:00Z"));
        assertThat(remote.message(autumn, autumn)).contains("ab 03:00 ");
    }
}
