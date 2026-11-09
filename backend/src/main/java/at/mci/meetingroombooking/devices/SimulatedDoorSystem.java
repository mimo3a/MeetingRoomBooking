package at.mci.meetingroombooking.devices;

import at.mci.meetingroombooking.booking.BookingConflictException;
import at.mci.meetingroombooking.booking.CheckInService;
import at.mci.meetingroombooking.booking.CheckinExpiredException;
import at.mci.meetingroombooking.booking.CheckinSource;
import at.mci.meetingroombooking.config.SecretCipher;
import at.mci.meetingroombooking.devices.DeviceBookingQueries.DoorPinRow;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.function.Supplier;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

/**
 * Simuliertes Türsystem (CLAUDE.md, „Türsystem-Simulator statt echter Anbindung“). Übergeben und Löschen eines PINs
 * werden nur geloggt; nach dem Übergeben folgt {@link DoorPinProvisioned}. Als „Speicher“ der Tür dienen die
 * gültigen PINs in {@code booking} ({@code door_pin_valid}), deshalb lehnt die Tür einen PIN ab, sobald die Buchung
 * storniert, freigegeben oder beendet ist.
 *
 * <p>{@link #enterPin} spielt eine Eingabe an der Tür durch, wie sie ein echtes Türsystem selbst prüfen und melden
 * würde. Aufgerufen wird sie von der Admin-Seite „Türsystem-Simulator“ ({@link DoorSimulatorService}, INT-36).
 */
@Component
public class SimulatedDoorSystem implements DoorSystemGateway {

    private static final Logger log = LoggerFactory.getLogger(SimulatedDoorSystem.class);

    private final DeviceBookingQueries bookings;
    private final SecretCipher cipher;
    private final CheckInService checkIns;
    private final DoorEventLog eventLog;
    private final ApplicationEventPublisher events;
    private final Clock clock;
    private final TransactionTemplate tx;
    private final TransactionTemplate checkInTx;

    SimulatedDoorSystem(DeviceBookingQueries bookings, SecretCipher cipher, CheckInService checkIns,
            DoorEventLog eventLog, ApplicationEventPublisher events, Clock clock,
            PlatformTransactionManager transactionManager) {
        this.bookings = bookings;
        this.cipher = cipher;
        this.checkIns = checkIns;
        this.eventLog = eventLog;
        this.events = events;
        this.clock = clock;
        this.tx = new TransactionTemplate(transactionManager);
        this.tx.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        this.tx.setReadOnly(true);
        this.checkInTx = new TransactionTemplate(transactionManager);
        this.checkInTx.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }

    @Override
    public void provisionPin(DoorPinBooking booking) {
        log.info("Türsystem (Simulation): PIN für Buchung {} an Raum {} übergeben, gültig {} bis {}",
                booking.bookingId(), booking.roomId(), booking.validFrom(), booking.validUntil());
        events.publishEvent(new DoorPinProvisioned(booking.bookingId(), booking.roomId(), booking.userId(),
                booking.validFrom(), booking.validUntil(), clock.instant()));
    }

    @Override
    public void revokePin(DoorPinBooking booking) {
        log.info("Türsystem (Simulation): PIN für Buchung {} an Raum {} gelöscht", booking.bookingId(),
                booking.roomId());
    }

    /**
     * PIN-Eingabe an der Tür eines DIGITAL-Raums. Öffnet nur mit dem gültigen PIN einer Buchung des Raums, ab ihrem
     * Beginn: Ist sie reserviert und die Check-in-Frist läuft, ist das der Check-in (Quelle DOOR_SYSTEM); ist sie
     * schon eingecheckt, öffnet die Tür erneut. Jede Eingabe steht im Ereignislog (angenommen oder abgelehnt).
     *
     * @throws ResponseStatusException 404, wenn es den Raum nicht gibt; 409, wenn er kein Türsystem hat
     */
    public DoorEntryResult enterPin(long roomId, String pin) {
        return enter(roomId, pin).result();
    }

    /** Wie {@link #enterPin}, dazu die Buchung, zu der der PIN gehört (für die Meldungen des Simulators). */
    DoorEntry enter(long roomId, String pin) {
        String accessType = inTx(() -> bookings.accessType(roomId)).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.NOT_FOUND, "Raum " + roomId + " existiert nicht."));
        if (!"DIGITAL".equals(accessType)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Raum " + roomId + " hat kein Türsystem.");
        }
        Instant now = clock.instant();
        List<DoorPinRow> valid = inTx(() -> bookings.validDoorPins(roomId, now));
        // Nach Beginn sortiert: Die laufende Buchung kommt vor späteren, falls zwei denselben PIN haben
        DoorPinRow match = pin == null ? null
                : valid.stream().filter(row -> matches(row, pin)).findFirst().orElse(null);

        DoorEntryResult result = evaluate(match, now);
        if (result == DoorEntryResult.CHECKED_IN) {
            result = checkIn(match, roomId, now);
        } else {
            record(roomId, result, now);
        }
        log.info("Türsystem (Simulation): PIN-Eingabe an Raum {}: {}", roomId, result);
        return match == null ? releasedOrInvalid(roomId, pin, now)
                : new DoorEntry(result, match.bookingId(), match.start(), match.checkinDeadline());
    }

    /**
     * Die Tür kennt den PIN nicht (mehr). Gehört er zu einer Buchung, die mangels Check-in freigegeben wurde und deren
     * Zeitraum noch läuft, sagt der Simulator „Frist abgelaufen“ statt „PIN ungültig“: Sonst sähe man die Frist nur in
     * den Sekunden zwischen Ablauf und dem nächsten Lauf des Freigabe-Jobs (INT-30).
     */
    private DoorEntry releasedOrInvalid(long roomId, String pin, Instant now) {
        if (pin == null) {
            return DoorEntry.invalid();
        }
        return inTx(() -> bookings.releasedDoorPins(roomId, now)).stream()
                .filter(row -> matches(row, pin))
                .findFirst()
                .map(row -> DoorEntry.released(row.bookingId(), row.start(), row.checkinDeadline()))
                .orElseGet(DoorEntry::invalid);
    }

    /**
     * Check-in an der Tür über dieselbe Logik wie in der App (Fenster, Status, Sperre der Buchung). „PIN angenommen“
     * steht in derselben Transaktion: Tür, Licht und Lüftung reagieren erst nach deren Commit (INT-37), im Ereignislog
     * kommt die Eingabe also immer vor den Geräten, auch bei gleicher Zeit. Zwischen Prüfung und Check-in kann die
     * Frist ablaufen, oder die Person checkt gleichzeitig in der App ein bzw. storniert; dann rollt die Transaktion
     * ganz zurück (der Check-in hat sie schon als nur noch zurückrollbar markiert), und das Ergebnis kommt in einer
     * eigenen ins Log.
     */
    private DoorEntryResult checkIn(DoorPinRow match, long roomId, Instant now) {
        DoorEntryResult result;
        try {
            checkInTx.executeWithoutResult(status -> {
                checkIns.checkIn(match.bookingId(), CheckinSource.DOOR_SYSTEM);
                eventLog.recordInCurrentTransaction(roomId, DoorEventLog.ACCEPTED, Actor.USER, now);
            });
            return DoorEntryResult.CHECKED_IN;
        } catch (CheckinExpiredException e) {
            result = DoorEntryResult.REJECTED_EXPIRED;
        } catch (BookingConflictException e) {
            // Inzwischen eingecheckt: die Tür öffnet wie bei einer laufenden Buchung; storniert: PIN gilt nicht mehr
            boolean checkedIn = inTx(() -> bookings.doorPin(match.bookingId()))
                    .filter(row -> row.pinValid() && "CHECKED_IN".equals(row.status()))
                    .isPresent();
            result = checkedIn ? DoorEntryResult.OPENED : DoorEntryResult.REJECTED_INVALID;
        }
        record(roomId, result, now);
        return result;
    }

    /** Ergebnis einer Eingabe in eigener Transaktion ins Log: angenommen, wenn die Tür öffnet, sonst abgelehnt. */
    private void record(long roomId, DoorEntryResult result, Instant now) {
        eventLog.record(roomId, result.opensDoor() ? DoorEventLog.ACCEPTED : DoorEventLog.REJECTED, Actor.USER, now);
    }

    private static DoorEntryResult evaluate(DoorPinRow match, Instant now) {
        if (match == null) {
            return DoorEntryResult.REJECTED_INVALID;
        }
        if (now.isBefore(match.start())) {
            return DoorEntryResult.REJECTED_NOT_YET_VALID;
        }
        if ("CHECKED_IN".equals(match.status())) {
            return DoorEntryResult.OPENED;
        }
        return now.isBefore(match.checkinDeadline()) ? DoorEntryResult.CHECKED_IN : DoorEntryResult.REJECTED_EXPIRED;
    }

    /** Vergleich in konstanter Zeit, damit die Antwortzeit nichts über den PIN verrät. */
    private boolean matches(DoorPinRow row, String pin) {
        byte[] expected = cipher.decrypt(row.pinEncrypted()).getBytes(StandardCharsets.UTF_8);
        return MessageDigest.isEqual(expected, pin.trim().getBytes(StandardCharsets.UTF_8));
    }

    private <T> T inTx(Supplier<T> work) {
        return tx.execute(status -> work.get());
    }
}
