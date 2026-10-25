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
        problem.setTitle(ex.getCode() == BookingConflictException.Code.ROOM_TAKEN
                ? "Raum bereits gebucht" : "Buchungslimit erreicht");
        problem.setProperty("code", ex.getCode());
        return problem;
    }
}
