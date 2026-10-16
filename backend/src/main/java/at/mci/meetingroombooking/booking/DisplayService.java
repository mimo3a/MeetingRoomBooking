package at.mci.meetingroombooking.booking;

import at.mci.meetingroombooking.booking.DisplayRoomResponse.DisplayBooking;
import at.mci.meetingroombooking.booking.RoomTimelineResponse.OpeningWindow;
import at.mci.meetingroombooking.booking.RoomTimelineResponse.TimelineBooking;
import at.mci.meetingroombooking.facility.NextBooking;
import at.mci.meetingroombooking.facility.RoomResponse;
import at.mci.meetingroombooking.facility.RoomService;
import at.mci.meetingroombooking.roomstate.RoomState;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/**
 * Türanzeige eines Raums. Rechnet nichts doppelt: Raum, Status und nächste Buchung kommen aus
 * {@link RoomService#getVisible} (dieselbe Statusberechnung wie die Raumsuche), Öffnungszeiten und Buchungen aus
 * {@link TimelineService} (Kalendertage in Europe/Vienna, ein Raum-Eintrag überschreibt das Gebäude). Neu ist nur
 * die Check-in-Frist der laufenden Reservierung. Deaktivierte Räume und Räume in deaktivierten Gebäuden ergeben 404.
 */
@Service
public class DisplayService {

    /** So weit sucht „öffnet …“ voraus: eine Woche, wie die Wochen-Timeline. */
    static final int AHEAD_DAYS = 7;

    private final RoomService rooms;
    private final TimelineService timeline;
    private final BookingRepository bookings;
    private final Clock clock;

    @Autowired
    public DisplayService(RoomService rooms, TimelineService timeline, BookingRepository bookings) {
        this(rooms, timeline, bookings, Clock.systemUTC());
    }

    /** Mit eigener Uhr, für Tests. */
    DisplayService(RoomService rooms, TimelineService timeline, BookingRepository bookings, Clock clock) {
        this.rooms = rooms;
        this.timeline = timeline;
        this.bookings = bookings;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public DisplayRoomResponse forRoom(Long roomId) {
        // Ein Zeitpunkt für alles: Status, Timeline und Frist. Mit je eigenem Instant.now() konnte an einer
        // Buchungsgrenze der Status „belegt“ sagen, während die Timeline die Buchung schon als vorbei zählte
        Instant now = clock.instant();
        // Für alle sichtbar, nicht nur Räume für Studierende; nicht sichtbare Räume ergeben 404
        RoomResponse room = rooms.getVisible(roomId, false, now);
        LocalDate today = LocalDate.ofInstant(now, TimelineService.MCI_ZONE);
        // Ohne Nutzer: keine Buchung gilt als eigene, keine trägt eine ID
        RoomTimelineResponse ahead = timeline.roomTimeline(roomId, today, AHEAD_DAYS, null, false, now)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Raum " + roomId + " existiert nicht."));
        Instant checkinDeadline = room.status() == RoomState.RESERVED
                ? bookings.findRunningCheckinDeadlines(roomId, BookingStatus.RESERVED, now).stream()
                        .findFirst().orElse(null)
                : null;
        return assemble(room, ahead, checkinDeadline, now);
    }

    /**
     * Setzt die Antwort aus den geladenen Teilen zusammen, ohne Datenbank. {@code ahead} ist die Timeline ab heute;
     * aus ihr kommen die Buchungen von heute, die laufende Buchung passend zum Status, die Öffnungszeit von heute
     * und die nächste Öffnung.
     */
    static DisplayRoomResponse assemble(RoomResponse room, RoomTimelineResponse ahead, Instant checkinDeadline,
            Instant now) {
        LocalDate today = LocalDate.ofInstant(now, TimelineService.MCI_ZONE);
        Instant dayStart = today.atStartOfDay(TimelineService.MCI_ZONE).toInstant();
        Instant dayEnd = today.plusDays(1).atStartOfDay(TimelineService.MCI_ZONE).toInstant();

        List<DisplayBooking> todayBookings = ahead.bookings().stream()
                .filter(booking -> booking.start().isBefore(dayEnd) && booking.end().isAfter(dayStart))
                .map(booking -> new DisplayBooking(booking.start(), booking.end(), booking.status()))
                .toList();

        // Die laufende Buchung passend zum Status vom Server: eingecheckt bei „belegt“, reserviert bei „reserviert“
        BookingStatus running = room.status() == RoomState.OCCUPIED ? BookingStatus.CHECKED_IN
                : room.status() == RoomState.RESERVED ? BookingStatus.RESERVED
                : null;
        TimelineBooking current = running == null ? null : ahead.bookings().stream()
                .filter(booking -> booking.status() == running
                        && !booking.start().isAfter(now) && booking.end().isAfter(now))
                .findFirst()
                .orElse(null);

        OpeningWindow openToday = ahead.openingHours().stream()
                .filter(window -> window.date().equals(today))
                .findFirst()
                .orElse(null);
        // Die Fenster kommen nach Tagen sortiert; das erste, das nach jetzt beginnt, ist die nächste Öffnung
        Instant nextOpening = ahead.openingHours().stream()
                .map(OpeningWindow::open)
                .filter(open -> open.isAfter(now))
                .findFirst()
                .orElse(null);
        NextBooking next = room.nextBooking();

        return new DisplayRoomResponse(room.id(), room.name(), room.buildingName(), room.floorName(), room.status(),
                current == null ? null : current.start(),
                current == null ? null : current.end(),
                current != null && running == BookingStatus.RESERVED ? checkinDeadline : null,
                next == null ? null : next.start(),
                next == null ? null : next.end(),
                openToday, nextOpening, todayBookings, now);
    }
}
