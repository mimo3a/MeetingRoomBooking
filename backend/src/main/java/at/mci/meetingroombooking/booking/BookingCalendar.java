package at.mci.meetingroombooking.booking;

import at.mci.meetingroombooking.facility.AccessType;
import at.mci.meetingroombooking.facility.Building;
import at.mci.meetingroombooking.facility.Floor;
import at.mci.meetingroombooking.facility.Room;
import at.mci.meetingroombooking.identity.Role;
import at.mci.meetingroombooking.identity.User;
import at.mci.meetingroombooking.identity.UserRepository;
import java.text.Normalizer;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/**
 * Buchungen als iCalendar (INT-41): eine Buchung als Datei zum Importieren und alle eigenen Buchungen als Abo für
 * Kalender-Apps. Die Texte sind Du-Form wie in der App, Zeiten in Wiener Zeit. Kein Termin enthält einen Code: Tür-PIN
 * und Boxcode stehen nur unter „Meine Buchungen“ (Kalender liegen bei fremden Diensten und werden geteilt); der Termin
 * sagt, wo man sie findet. Gelesen werden die verschlüsselten Spalten deshalb gar nicht erst.
 *
 * <p>Status im Kalender: aktive und beendete Buchungen {@code CONFIRMED}; stornierte und freigegebene (auch eine
 * Reservierung mit abgelaufener Frist, die der Freigabe-Job noch nicht erfasst hat) {@code CANCELLED}, damit
 * abonnierte Kalender sie entfernen oder als abgesagt zeigen. {@code SEQUENCE} ist 0, solange die Buchung aktiv ist,
 * danach 1: Beginn und Ende ändern sich nur beim vorzeitigen Auschecken, und danach ändert sich nichts mehr.
 */
@Service
public class BookingCalendar {

    /** Name des Abos in der Kalender-App. */
    static final String FEED_NAME = "MCI Raumbuchung";
    static final String FEED_DESCRIPTION = "Deine Buchungen in der MCI Raumbuchung";
    /** Seite der App mit Zutritt und Check-in. */
    static final String MY_BOOKINGS_PATH = "/buchungen";
    /**
     * Fester Teil hinter dem {@code @} jeder UID ({@code buchung-42@raumbuchung.mci.edu}), unabhängig von
     * {@code calendar.app-url}: Ändert sich die Adresse (Tunnel, neuer Server), bleibt jeder Termin derselbe, statt im
     * Abo gelöscht und neu angelegt zu werden.
     */
    static final String UID_DOMAIN = "raumbuchung.mci.edu";

    private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("HH:mm").withZone(IcsWriter.VIENNA);
    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("uuuu-MM-dd").withZone(IcsWriter.VIENNA);
    private static final String WHERE_IN_APP = "in der App unter „Meine Buchungen“";
    private static final String NOT_IN_CALENDAR = "er steht aus Sicherheitsgründen nicht im Kalender.";

    private final BookingRepository bookings;
    private final UserRepository users;
    private final CalendarProperties calendar;
    private final Clock clock;

    public BookingCalendar(BookingRepository bookings, UserRepository users, CalendarProperties calendar, Clock clock) {
        this.bookings = bookings;
        this.users = users;
        this.calendar = calendar;
        this.clock = clock;
    }

    /** Fertige Datei: Name für {@code Content-Disposition} und Inhalt als UTF-8. */
    public record CalendarFile(String filename, byte[] content) {
    }

    /**
     * Eine Buchung als Datei zum Importieren. Für die buchende Person und Admins (der Termin enthält keinen Code);
     * andere bekommen wie bei den übrigen Buchungs-Endpunkten 403, eine unbekannte Buchung 404.
     */
    @Transactional(readOnly = true)
    public CalendarFile single(Long bookingId, Long actorId) {
        User actor = users.findById(actorId)
                .filter(User::isActive)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Konto nicht gefunden."));
        Booking booking = bookings.findWithRoomById(bookingId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Buchung " + bookingId + " existiert nicht."));
        Long ownerId = booking.getUser() == null ? null : booking.getUser().getId();
        if (!actorId.equals(ownerId) && actor.getRole() != Role.ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Nur die buchende Person und Admins können diese Buchung exportieren.");
        }
        Instant now = clock.instant();
        String text = IcsWriter.write(new IcsWriter.Header(null, null, now), List.of(event(booking, now, calendar)));
        return new CalendarFile(filename(booking), IcsWriter.bytes(text));
    }

    /**
     * Alle Buchungen der Person, die vor höchstens {@code calendar.feed-past-days} Tagen geendet haben oder noch
     * kommen, in allen Status (stornierte als {@code CANCELLED}), chronologisch
     * ({@link BookingRepository#findForCalendarFeed}).
     */
    @Transactional(readOnly = true)
    public CalendarFile feed(Long userId) {
        Objects.requireNonNull(userId, "userId");
        Instant now = clock.instant();
        Instant from = now.minus(Duration.ofDays(calendar.feedPastDays()));
        List<IcsEvent> events = bookings.findForCalendarFeed(userId, from)
                .stream()
                .map(booking -> event(booking, now, calendar))
                .toList();
        String text = IcsWriter.write(new IcsWriter.Header(FEED_NAME, FEED_DESCRIPTION, now), events);
        return new CalendarFile("raumbuchung.ics", IcsWriter.bytes(text));
    }

    /** Wie die App den Status zeigt (`bookingState.ts`): eine Reservierung nach der Frist ist freigegeben. */
    enum Phase {
        ACTIVE, COMPLETED, CANCELLED, RELEASED;

        static Phase of(Booking booking, Instant now) {
            return switch (booking.getStatus()) {
                case CANCELLED -> CANCELLED;
                case RELEASED -> RELEASED;
                case COMPLETED -> COMPLETED;
                case RESERVED -> booking.getCheckinDeadline().isAfter(now) ? ACTIVE : RELEASED;
                case CHECKED_IN -> booking.getEnd().isAfter(now) ? ACTIVE : COMPLETED;
            };
        }

        boolean cancelled() {
            return this == CANCELLED || this == RELEASED;
        }
    }

    /** Der Termin zu einer Buchung, ohne Datenbank (Raum, Stockwerk und Gebäude müssen geladen sein). */
    static IcsEvent event(Booking booking, Instant now, CalendarProperties calendar) {
        Phase phase = Phase.of(booking, now);
        Room room = booking.getRoom();
        Floor floor = room.getFloor();
        Building building = floor.getBuilding();
        String summary = switch (phase) {
            case CANCELLED -> "Storniert: Raumbuchung " + room.getName();
            case RELEASED -> "Freigegeben: Raumbuchung " + room.getName();
            default -> "Raumbuchung " + room.getName();
        };
        String location = joined(", ", room.getName(), floor.getName(), building.getName(), building.getAddress());
        String app = calendar.base() + MY_BOOKINGS_PATH;
        return new IcsEvent("buchung-" + booking.getId() + "@" + UID_DOMAIN, phase == Phase.ACTIVE ? 0 : 1,
                phase.cancelled(), booking.getStart(), booking.getEnd(), booking.getCreatedAt(), summary, location,
                description(booking, phase, app), app);
    }

    /**
     * Beschreibung in Zeilen: was mit der Buchung ist (nur wenn sie nicht mehr aktiv ist), Raum mit Gehzeit, bei
     * aktiven Buchungen Zutritt je Zugangsart (ohne Code) und Check-in, zuletzt der Link in die App.
     */
    static String description(Booking booking, Phase phase, String appLink) {
        Room room = booking.getRoom();
        Floor floor = room.getFloor();
        List<String> lines = new ArrayList<>();
        switch (phase) {
            case CANCELLED -> lines.add("Diese Buchung ist storniert. Der Raum ist wieder für andere frei.");
            case RELEASED -> lines.add("Diese Buchung wurde freigegeben, weil bis "
                    + TIME.format(booking.getCheckinDeadline()) + " niemand eingecheckt hat.");
            case COMPLETED -> lines.add("Diese Buchung ist beendet.");
            case ACTIVE -> {
                // nur aktive Buchungen sagen, wie man hineinkommt
            }
        }
        String place = joined(", ", room.getName(), floor.getName(), floor.getBuilding().getName());
        lines.add("Raum: " + place + (room.getWalkMinutes() > 0
                ? " (" + room.getWalkMinutes() + " Min Gehzeit vom Haupteingang)" : ""));
        if (phase == Phase.ACTIVE) {
            lines.add(access(room));
            lines.add(checkIn(booking, room.getAccessType()));
        }
        lines.add("Zutritt, Check-in und Stornieren in der App: " + appLink);
        return String.join("\n", lines);
    }

    /** Zutritt je Zugangsart, nie mit Code; der Abholhinweis (KEYBOX) steht auch auf der Raumseite für alle. */
    static String access(Room room) {
        return switch (room.getAccessType()) {
            case DIGITAL -> "Zutritt: Tür mit PIN. Den PIN siehst du " + WHERE_IN_APP + ", " + NOT_IN_CALENDAR;
            case KEYBOX -> "Zutritt: Schlüssel aus der Schlüsselbox."
                    + (blank(room.getKeyPickupInfo()) ? "" : " " + sentence(room.getKeyPickupInfo()))
                    + " Den Code der Box siehst du " + WHERE_IN_APP + ", " + NOT_IN_CALENDAR
                    + " Leg den Schlüssel am Ende zurück in die Box.";
            case OPEN -> "Zutritt: Der Raum ist offen zugänglich.";
        };
    }

    /** Check-in-Fenster [Beginn, Frist) wie in der App; nach dem Check-in, wann es war. */
    static String checkIn(Booking booking, AccessType accessType) {
        if (booking.getStatus() == BookingStatus.CHECKED_IN) {
            return booking.getCheckedInAt() == null ? "Check-in: erledigt."
                    : "Check-in: erledigt um " + TIME.format(booking.getCheckedInAt()) + ".";
        }
        String deadline = TIME.format(booking.getCheckinDeadline());
        String where = accessType == AccessType.DIGITAL
                ? "mit dem PIN an der Tür oder " + WHERE_IN_APP
                : WHERE_IN_APP;
        return "Check-in: von " + TIME.format(booking.getStart()) + " bis " + deadline + " " + where
                + ". Ohne Check-in wird der Raum um " + deadline + " wieder frei.";
    }

    /**
     * {@code raumbuchung-2026-11-09-I-0.15-Projektraum.ics}: Tag in Wien und Raum, nur ASCII ohne Leerzeichen.
     * Umlaute und ß wie im Deutschen üblich ({@code Großer Hörsaal} wird {@code Grosser-Hoersaal}), andere Akzente
     * fallen weg; dieselbe Regel steht in {@code calendarExport.ts} (dort speichert der Browser die Datei).
     */
    static String filename(Booking booking) {
        String german = Normalizer.normalize(booking.getRoom().getName(), Normalizer.Form.NFC)
                .replace("ß", "ss").replace("ẞ", "SS")
                .replace("ä", "ae").replace("ö", "oe").replace("ü", "ue")
                .replace("Ä", "Ae").replace("Ö", "Oe").replace("Ü", "Ue");
        String room = Normalizer.normalize(german, Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .replaceAll("[^A-Za-z0-9.-]+", "-")
                .replaceAll("^-+|-+$", "");
        if (room.length() > 40) {
            room = room.substring(0, 40).replaceAll("-+$", "");
        }
        return "raumbuchung-" + DAY.format(booking.getStart()) + (room.isEmpty() ? "" : "-" + room) + ".ics";
    }

    private static String joined(String separator, String... values) {
        return Stream.of(values).filter(value -> !blank(value)).map(String::trim)
                .collect(Collectors.joining(separator));
    }

    private static boolean blank(String value) {
        return value == null || value.isBlank();
    }

    /** Freitext des Admins als Satz: mit Punkt am Ende, wenn er keinen Satzschluss hat. */
    private static String sentence(String value) {
        String text = value.strip();
        return ".!?".indexOf(text.charAt(text.length() - 1)) >= 0 ? text : text + ".";
    }
}
