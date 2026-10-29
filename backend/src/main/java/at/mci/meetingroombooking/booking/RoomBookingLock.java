package at.mci.meetingroombooking.booking;

import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Serialisiert das Anlegen von Buchungen pro Raum mit einem Advisory Lock bis zum Ende der Transaktion.
 *
 * <p>Ohne Sperre legen gleichzeitige Buchungen desselben Raums beide ihre Zeile an, sehen am Exclusion Constraint
 * {@code ex_booking_no_overlap} jeweils die noch offene Zeile der anderen und warten aufeinander; PostgreSQL bricht
 * dann mit {@code deadlock detected} (40P01) ab statt mit einer Verletzung des Constraints (23P01), und die Person
 * bekommt kein 409 {@code ROOM_TAKEN}. Mit der Sperre wartet die zweite Buchung, bis die erste committet ist, und
 * scheitert danach regulär am Constraint.
 *
 * <p>Ein Advisory Lock statt {@code SELECT … FOR UPDATE} auf {@code room}, damit andere Schreibzugriffe, die auf den
 * Raum verweisen (Status-Events, Gerätezustand, Bearbeitung in der Verwaltung), nicht warten. Reihenfolge in
 * {@link BookingService#create}: erst die Person ({@code FOR UPDATE}), dann der Raum; so entsteht kein Kreis.
 *
 * <p>Auch eine Änderung der Zugangsart nimmt die Sperre ({@link AccessTypeChangeHandler}, INT-96), bevor sie Raum
 * und Buchungen schreibt. So bekommt eine gleichzeitige Buchung entweder noch die alte Zugangsart und wird danach
 * mit umgestellt, oder sie wartet und sieht schon die neue.
 */
@Component
class RoomBookingLock {

    /**
     * Erste Zahl von {@code pg_advisory_xact_lock(int, int)}. Belegt: 24 Buchungen pro Raum (hier), 30 Status-Events
     * pro Raum ({@code RoomStateService}).
     */
    static final int LOCK_NAMESPACE = 24;

    private final NamedParameterJdbcTemplate jdbc;

    RoomBookingLock(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** Wartet, bis keine andere Transaktion für diesen Raum bucht; gilt bis Commit oder Rollback. */
    @Transactional(propagation = Propagation.MANDATORY)
    public void lock(long roomId) {
        jdbc.query("SELECT pg_advisory_xact_lock(:namespace, :room)",
                new MapSqlParameterSource("namespace", LOCK_NAMESPACE).addValue("room", Math.toIntExact(roomId)),
                rs -> {
                });
    }
}
