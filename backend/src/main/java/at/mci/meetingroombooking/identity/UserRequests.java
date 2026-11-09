package at.mci.meetingroombooking.identity;

/** Gemeinsame Regeln von {@link CreateUserRequest} und {@link UpdateUserRequest}. */
final class UserRequests {

    /**
     * Zusätzlich zu {@code @Email}: ein Punkt im Teil nach dem @, keine Leerzeichen. {@code @Email} allein nimmt
     * „lena@mci“ an; daran käme nie eine Nachricht an.
     */
    static final String EMAIL_PATTERN = "^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$";
    static final String EMAIL_MESSAGE = "Keine gültige E-Mail-Adresse.";

    private UserRequests() {
    }
}
