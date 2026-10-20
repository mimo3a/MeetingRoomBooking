package at.mci.meetingroombooking.booking;

import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/** 409 für Buchungskonflikte; Alternativvorschläge kommen mit INT-25 dazu. */
@RestControllerAdvice
class BookingExceptionHandler {

    @ExceptionHandler(BookingConflictException.class)
    ProblemDetail handleConflict(BookingConflictException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, ex.getMessage());
        problem.setTitle(switch (ex.getCode()) {
            case ROOM_TAKEN -> "Raum bereits gebucht";
            case LIMIT_REACHED -> "Buchungslimit erreicht";
            case INVALID_STATUS -> "Im aktuellen Status nicht möglich";
        });
        problem.setProperty("code", ex.getCode());
        return problem;
    }
}
