package at.mci.meetingroombooking.booking;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;

/** Zeitraum einer Buchung, Ende exklusiv. */
public record TimeSlot(Instant start, Instant end) {

    private record Change(Instant at, int delta) {
    }

    /**
     * Überschneidung wie der Exclusion Constraint {@code ex_booking_no_overlap}: angrenzende Zeiträume (Ende des einen
     * = Beginn des anderen) überschneiden sich nicht.
     */
    boolean overlaps(TimeSlot other) {
        return start.isBefore(other.end()) && other.start().isBefore(end);
    }

    /**
     * Höchste Zahl gleichzeitig laufender Zeiträume innerhalb von {@code window}. Angrenzende Zeiträume
     * (Ende des einen = Beginn des nächsten) laufen nicht gleichzeitig.
     */
    static int maxConcurrent(Collection<TimeSlot> slots, TimeSlot window) {
        List<Change> changes = new ArrayList<>();
        for (TimeSlot slot : slots) {
            Instant from = slot.start().isAfter(window.start()) ? slot.start() : window.start();
            Instant to = slot.end().isBefore(window.end()) ? slot.end() : window.end();
            if (from.isBefore(to)) {
                changes.add(new Change(from, 1));
                changes.add(new Change(to, -1));
            }
        }
        // bei gleichem Zeitpunkt zuerst Enden (-1), dann Beginne (+1)
        changes.sort(Comparator.comparing(Change::at).thenComparingInt(Change::delta));
        int running = 0;
        int max = 0;
        for (Change change : changes) {
            running += change.delta();
            max = Math.max(max, running);
        }
        return max;
    }
}
