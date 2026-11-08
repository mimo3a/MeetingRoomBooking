package at.mci.meetingroombooking.booking;

import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/**
 * 409 für Buchungskonflikte, 410 für einen Check-in nach der Frist. Ein 409 {@code ROOM_TAKEN} oder
 * {@code LIMIT_REACHED} von {@code POST /bookings} trägt die Alternativvorschläge als Property {@code alternatives}
 * (INT-25, {@link BookingAlternatives}; Form wie {@code GET /bookings/alternatives}, beschrieben in
 * {@link BookingConflictProblem}). Beim Limit sind andere und größere Räume leer: Das Limit gilt zur Wunschzeit in
 * jedem Raum; andere Zeiten im selben Raum, an denen es nicht greift, stehen unter {@code sameRoom}. Eine Serie, von
 * der kein Termin frei ist, bekommt 409 {@code SERIES_NOTHING_FREE} mit allen Terminen (INT-93,
 * {@link SeriesConflictProblem}).
 */
@RestControllerAdvice
class BookingExceptionHandler {

    @ExceptionHandler(BookingConflictException.class)
    ProblemDetail handleConflict(BookingConflictException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, ex.getMessage());
        problem.setTitle(switch (ex.getCode()) {
            case ROOM_TAKEN -> "Raum bereits gebucht";
            case LIMIT_REACHED -> "Buchungslimit erreicht";
            case INVALID_STATUS -> "Im aktuellen Status nicht möglich";
            case CHECKIN_NOT_OPEN -> "Check-in noch nicht möglich";
        });
        problem.setProperty("code", ex.getCode());
        if (ex.getAlternatives() != null) {
            problem.setProperty("alternatives", ex.getAlternatives());
        }
        return problem;
    }

    @ExceptionHandler(SeriesNothingFreeException.class)
    ProblemDetail handleSeriesNothingFree(SeriesNothingFreeException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, ex.getMessage());
        problem.setTitle("Kein Termin frei");
        problem.setProperty("code", SeriesNothingFreeException.CODE);
        problem.setProperty("occurrences", ex.getOccurrences());
        return problem;
    }

    @ExceptionHandler(CheckinExpiredException.class)
    ProblemDetail handleCheckinExpired(CheckinExpiredException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.GONE, ex.getMessage());
        problem.setTitle("Check-in-Frist abgelaufen");
        problem.setProperty("code", "CHECKIN_EXPIRED");
        return problem;
    }
}
