package at.mci.meetingroombooking.identity;

import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/** 409 der Nutzerverwaltung als Problem Details mit {@code code}, wie die Buchungskonflikte (INT-14). */
@RestControllerAdvice
class IdentityExceptionHandler {

    @ExceptionHandler(UserConflictException.class)
    ProblemDetail handleConflict(UserConflictException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, ex.getMessage());
        problem.setTitle(switch (ex.getCode()) {
            case EMAIL_TAKEN -> "E-Mail-Adresse vergeben";
            case OWN_ACCOUNT -> "Eigenes Konto";
            case LAST_ADMIN -> "Letzter Admin";
        });
        problem.setProperty("code", ex.getCode());
        return problem;
    }
}
