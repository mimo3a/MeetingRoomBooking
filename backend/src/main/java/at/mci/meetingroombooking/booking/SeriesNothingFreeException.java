package at.mci.meetingroombooking.booking;

import java.util.List;

/**
 * Beim Anlegen einer Serie ist kein Termin frei (INT-93): 409 {@code SERIES_NOTHING_FREE} mit allen Terminen und
 * ihrem Grund ({@link BookingExceptionHandler}). Die Transaktion rollt zurück, es entsteht keine Serie.
 */
public class SeriesNothingFreeException extends RuntimeException {

    static final String CODE = "SERIES_NOTHING_FREE";

    private final transient List<SeriesOccurrencePreview> occurrences;

    SeriesNothingFreeException(List<SeriesOccurrencePreview> occurrences) {
        super("Kein Termin der Serie ist frei. Es wurde nichts gebucht.");
        this.occurrences = List.copyOf(occurrences);
    }

    public List<SeriesOccurrencePreview> getOccurrences() {
        return occurrences;
    }
}
