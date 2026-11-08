package at.mci.meetingroombooking.booking;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZonedDateTime;
import java.util.ArrayList;
import java.util.List;

/**
 * Plan einer Serie (INT-93, docs/serienbuchungen.md 2.2): alle Termine aus erstem Termin, Rhythmus und Enddatum, ohne
 * Datenbank und ohne Spring.
 *
 * <p>Termin k (k = 0, 1, …) liegt am Wiener Kalendertag {@code ersterTag + k × 7 × Schritt} (Schritt 1 bzw. 2,
 * {@link SeriesRhythm#weeks()}) um die Wanduhrzeit des ersten Termins in Wien ({@link TimelineService#MCI_ZONE}) und
 * dauert so lange wie der erste. Über die Zeitumstellung bleibt 10:00 also 10:00 (Herbst: 08:00Z, danach 09:00Z).
 * Eine Uhrzeit, die es an einem Tag doppelt gibt, gilt die frühere; eine, die es nicht gibt, rückt um die Umstellung
 * vor ({@link ZonedDateTime#of}, wie {@code time.cjs} und {@code zone.ts} im Frontend). Termin 0 ist immer genau der
 * erste Termin der Anfrage. Termine gibt es, solange ihr Tag nicht nach {@code until} liegt (einschließlich).
 *
 * <p>Übersprungene Termine haben keine Zeile in {@code booking}; Nummer und Zahl der Termine („Termin 3 von 16“)
 * rechnet dieser Plan aus der Zeile in {@code booking_series}.
 *
 * @param firstStart Beginn des ersten Termins
 * @param duration   Dauer jedes Termins
 * @param rhythm     Rhythmus
 * @param until      letzter möglicher Tag (Wiener Kalendertag, einschließlich)
 */
record SeriesPlan(Instant firstStart, Duration duration, SeriesRhythm rhythm, LocalDate until) {

    /** Plan aus einer Anfrage: erster Termin {@code start} bis {@code end}. */
    static SeriesPlan of(Instant start, Instant end, SeriesRhythm rhythm, LocalDate until) {
        return new SeriesPlan(start, Duration.between(start, end), rhythm, until);
    }

    /** Plan einer gespeicherten Serie. */
    static SeriesPlan of(BookingSeries series) {
        return new SeriesPlan(series.getFirstStart(), Duration.ofMinutes(series.getDurationMinutes()),
                series.getRhythm(), series.getUntilDate());
    }

    /**
     * Spätestes Enddatum: „höchstens {@code maxWeeks} Wochen ab dem ersten Termin“ heißt {@code 7 × maxWeeks} Tage, der
     * erste Tag zählt mit (16 Wochen: erster Tag + 111 Tage, also höchstens 16 bzw. 8 Termine).
     */
    static LocalDate lastAllowedDay(LocalDate firstDay, int maxWeeks) {
        return firstDay.plusDays(7L * maxWeeks - 1);
    }

    /** Tag des ersten Termins in Wien. */
    LocalDate firstDay() {
        return firstStart.atZone(TimelineService.MCI_ZONE).toLocalDate();
    }

    /** Alle Termine des Plans, nach Beginn; leer, wenn {@code until} vor dem ersten Tag liegt. */
    List<TimeSlot> occurrences() {
        ZonedDateTime first = firstStart.atZone(TimelineService.MCI_ZONE);
        LocalTime wallTime = first.toLocalTime();
        List<TimeSlot> slots = new ArrayList<>();
        LocalDate day = first.toLocalDate();
        for (int k = 0; !day.isAfter(until); k++, day = day.plusWeeks(rhythm.weeks())) {
            Instant start = k == 0 ? firstStart : ZonedDateTime.of(day, wallTime, TimelineService.MCI_ZONE).toInstant();
            slots.add(new TimeSlot(start, start.plus(duration)));
        }
        return slots;
    }

    /** Zahl der Termine im Plan, übersprungene mitgezählt. */
    int count() {
        return occurrences().size();
    }

    /** Nummer (ab 1) des Termins, der um {@code start} beginnt; 0, wenn keiner des Plans dort beginnt. */
    int numberOf(Instant start) {
        List<TimeSlot> slots = occurrences();
        for (int i = 0; i < slots.size(); i++) {
            if (slots.get(i).start().equals(start)) {
                return i + 1;
            }
        }
        return 0;
    }
}
