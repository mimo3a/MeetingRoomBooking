package at.mci.meetingroombooking.facility;

import at.mci.meetingroombooking.config.InvalidFieldException;
import java.time.Instant;
import java.util.List;
import java.util.Locale;

/**
 * Filter, Sortierung und Seite der Raumsuche. {@code from}/{@code to} sind entweder beide gesetzt oder
 * beide leer; {@code tagIds} leer = kein Tag-Filter, sonst muss der Raum alle genannten Tags haben.
 */
public record RoomSearchCriteria(Long buildingId, Instant from, Instant to, Integer minSeats, List<Long> tagIds,
        boolean accessibleOnly, Sort sort, boolean descending, int page, int size) {

    public static final int MAX_SIZE = 100;

    /** Erlaubte Sortierungen; die Spalte kommt nie aus der Anfrage, nur aus dieser Liste. */
    public enum Sort {
        WALK_MINUTES("walkMinutes", "r.walk_minutes"),
        NAME("name", "r.name"),
        SEATS("seats", "r.seats");

        private final String parameter;
        private final String column;

        Sort(String parameter, String column) {
            this.parameter = parameter;
            this.column = column;
        }

        String column() {
            return column;
        }
    }

    /**
     * Prüft die Anfrageparameter und baut daraus die Kriterien.
     *
     * @param sort {@code walkMinutes}, {@code name} oder {@code seats}, optional mit {@code ,asc} oder {@code ,desc}
     * @throws InvalidFieldException bei ungültigen Werten (400 mit {@code errors})
     */
    public static RoomSearchCriteria of(Long buildingId, Instant from, Instant to, Integer minSeats, List<Long> tagIds,
            Boolean accessible, String sort, int page, int size) {
        if ((from == null) != (to == null)) {
            throw new InvalidFieldException(from == null ? "from" : "to",
                    "from und to müssen gemeinsam angegeben werden.");
        }
        if (from != null && !to.isAfter(from)) {
            throw new InvalidFieldException("to", "to muss nach from liegen.");
        }
        if (minSeats != null && minSeats < 1) {
            throw new InvalidFieldException("minSeats", "minSeats muss mindestens 1 sein.");
        }
        if (page < 0) {
            throw new InvalidFieldException("page", "page darf nicht negativ sein.");
        }
        if (size < 1 || size > MAX_SIZE) {
            throw new InvalidFieldException("size", "size muss zwischen 1 und " + MAX_SIZE + " liegen.");
        }

        String[] sortParts = sort.split(",", -1);
        Sort sortBy = null;
        for (Sort candidate : Sort.values()) {
            if (candidate.parameter.equals(sortParts[0].trim())) {
                sortBy = candidate;
            }
        }
        String direction = sortParts.length > 1 ? sortParts[1].trim().toLowerCase(Locale.ROOT) : "asc";
        if (sortBy == null || sortParts.length > 2 || !(direction.equals("asc") || direction.equals("desc"))) {
            throw new InvalidFieldException("sort",
                    "sort muss walkMinutes, name oder seats sein, optional mit ,asc oder ,desc.");
        }

        return new RoomSearchCriteria(buildingId, from, to, minSeats,
                tagIds == null ? List.of() : tagIds.stream().distinct().toList(),
                Boolean.TRUE.equals(accessible), sortBy, direction.equals("desc"), page, size);
    }
}
