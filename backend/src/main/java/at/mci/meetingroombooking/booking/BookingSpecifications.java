package at.mci.meetingroombooking.booking;

import java.time.Instant;
import org.springframework.data.jpa.domain.Specification;

/** Optionale Filter für Buchungslisten; ein leerer Wert schränkt nicht ein. */
final class BookingSpecifications {

    private BookingSpecifications() {
    }

    static Specification<Booking> ofUser(Long userId) {
        return (root, query, cb) -> userId == null ? null : cb.equal(root.get("user").get("id"), userId);
    }

    static Specification<Booking> inRoom(Long roomId) {
        return (root, query, cb) -> roomId == null ? null : cb.equal(root.get("room").get("id"), roomId);
    }

    /** Buchungen, die nach {@code from} enden; angrenzende zählen nicht. */
    static Specification<Booking> endsAfter(Instant from) {
        return (root, query, cb) -> from == null ? null : cb.greaterThan(root.get("end"), from);
    }

    /** Buchungen, die vor {@code to} beginnen; angrenzende zählen nicht. */
    static Specification<Booking> startsBefore(Instant to) {
        return (root, query, cb) -> to == null ? null : cb.lessThan(root.get("start"), to);
    }
}
