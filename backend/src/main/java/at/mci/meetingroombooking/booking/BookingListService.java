package at.mci.meetingroombooking.booking;

import at.mci.meetingroombooking.config.InvalidFieldException;
import at.mci.meetingroombooking.config.SecretCipher;
import at.mci.meetingroombooking.facility.AccessType;
import at.mci.meetingroombooking.facility.Room;
import at.mci.meetingroombooking.identity.User;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/**
 * Buchungslisten: eigene Buchungen (einzeln oder als Liste) mit Zutrittsinformation und die Admin-Übersicht. Beide laden Raum, Gebäude
 * und Nutzer in einer Abfrage. Zeiträume filtern nach Überschneidung ({@code end > from} und {@code start < to}).
 */
@Service
public class BookingListService {

    public static final int MAX_SIZE = 100;

    private static final Sort CHRONOLOGICAL = Sort.by("start", "id");

    private final BookingRepository bookings;
    private final SecretCipher cipher;
    private final Clock clock;

    public BookingListService(BookingRepository bookings, SecretCipher cipher, Clock clock) {
        this.bookings = bookings;
        this.cipher = cipher;
        this.clock = clock;
    }

    /** Alle eigenen Buchungen im Zeitraum (vergangene, laufende, künftige), chronologisch. */
    @Transactional(readOnly = true)
    public List<MyBookingResponse> mine(Long userId, Instant from, Instant to) {
        checkRange(from, to);
        Instant now = clock.instant();
        return bookings.findAll(Specification.allOf(BookingSpecifications.ofUser(userId),
                        BookingSpecifications.endsAfter(from), BookingSpecifications.startsBefore(to)), CHRONOLOGICAL)
                .stream()
                .map(booking -> toMine(booking, now))
                .toList();
    }

    /**
     * Eine Buchung mit Zutrittsinformation, nur für die buchende Person; alle anderen (auch Admins) bekommen 403,
     * damit PIN und Boxcode nur bei ihr ankommen.
     */
    @Transactional(readOnly = true)
    public MyBookingResponse one(Long bookingId, Long userId) {
        Booking booking = bookings.findWithRoomById(bookingId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Buchung " + bookingId + " existiert nicht."));
        Long ownerId = booking.getUser() == null ? null : booking.getUser().getId();
        if (!userId.equals(ownerId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Nur die buchende Person sieht diese Buchung.");
        }
        return toMine(booking, clock.instant());
    }

    /** Alle Buchungen mit optionalen Filtern, chronologisch nach Beginn, seitenweise. */
    @Transactional(readOnly = true)
    public AdminBookingPageResponse forAdmin(Long roomId, Long userId, Instant from, Instant to, int page, int size) {
        checkRange(from, to);
        if (page < 0) {
            throw new InvalidFieldException("page", "page darf nicht negativ sein.");
        }
        if (size < 1 || size > MAX_SIZE) {
            throw new InvalidFieldException("size", "size muss zwischen 1 und " + MAX_SIZE + " liegen.");
        }
        Page<Booking> result = bookings.findAll(Specification.allOf(BookingSpecifications.inRoom(roomId),
                        BookingSpecifications.ofUser(userId), BookingSpecifications.endsAfter(from),
                        BookingSpecifications.startsBefore(to)),
                PageRequest.of(page, size, CHRONOLOGICAL));
        return new AdminBookingPageResponse(result.getContent().stream().map(BookingListService::toAdmin).toList(),
                page, size, result.getTotalElements(), result.getTotalPages());
    }

    private static void checkRange(Instant from, Instant to) {
        if (from != null && to != null && !to.isAfter(from)) {
            throw new InvalidFieldException("to", "to muss nach from liegen.");
        }
    }

    private MyBookingResponse toMine(Booking booking, Instant now) {
        Room room = booking.getRoom();
        return new MyBookingResponse(booking.getId(), room.getId(), room.getName(), room.getFloor().getName(),
                room.getFloor().getBuilding().getName(), room.getWalkMinutes(), booking.getStart(), booking.getEnd(),
                booking.getStatus(), booking.getCheckinDeadline(), booking.getCheckedInAt(), access(booking, now),
                BookingSeriesRef.of(booking));
    }

    /**
     * Code (Boxcode bzw. Tür-PIN) nur, solange die Buchung den Raum blockiert; danach ist er für diese Person
     * ungültig und wird nicht mehr ausgeliefert. Der Abholhinweis bleibt sichtbar. Der Boxcode ist der aktuelle
     * Code des Raums (vom Admin gepflegt), der Tür-PIN gehört zur Buchung und zählt nur, solange er gültig ist.
     */
    private MyBookingResponse.Access access(Booking booking, Instant now) {
        Room room = booking.getRoom();
        String encrypted = switch (room.getAccessType()) {
            case KEYBOX -> room.getKeyboxPinEncrypted();
            case DIGITAL -> booking.isDoorPinValid() ? booking.getDoorPinEncrypted() : null;
            case OPEN -> null;
        };
        String code = booking.isActiveAt(now) && encrypted != null ? cipher.decrypt(encrypted) : null;
        String pickupInfo = room.getAccessType() == AccessType.KEYBOX ? room.getKeyPickupInfo() : null;
        return new MyBookingResponse.Access(room.getAccessType(), code, pickupInfo);
    }

    private static AdminBookingResponse toAdmin(Booking booking) {
        Room room = booking.getRoom();
        User user = booking.getUser();
        return new AdminBookingResponse(booking.getId(), room.getId(), room.getName(),
                room.getFloor().getBuilding().getName(), user == null ? null : user.getId(),
                user == null ? null : user.getName(), user == null ? null : user.getEmail(), booking.getStart(),
                booking.getEnd(), booking.getStatus(), booking.getCheckinDeadline(), booking.getCheckedInAt(),
                booking.getCheckinSource(), booking.getCreatedAt(), booking.seriesId());
    }
}
