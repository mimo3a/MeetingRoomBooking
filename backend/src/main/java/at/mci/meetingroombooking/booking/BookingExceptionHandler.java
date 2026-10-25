package at.mci.meetingroombooking.booking;

import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/** 409 für Buchungskonflikte, 410 für einen Check-in nach der Frist; Alternativvorschläge kommen mit INT-25 dazu. */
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
