package at.mci.meetingroombooking.identity;

import static org.assertj.core.api.Assertions.assertThat;

import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import jakarta.validation.ValidatorFactory;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

/**
 * Welche E-Mail-Adressen das Backend beim Anlegen und Ändern annimmt (INT-14): {@code @Email} von Hibernate und
 * zusätzlich {@link UserRequests#EMAIL_PATTERN}. Dieselben Listen prüft das Frontend in {@code admin/users.test.ts}
 * gegen {@code isEmailAddress}, die Ersatz-Backends nutzen dieselbe Regel. Ändert sich hier etwas, dort nachziehen.
 */
class UserRequestsEmailTest {

    /** Lehnt das Backend ab (auch die Ersatz-Backends und das Formular). */
    static final List<String> REJECTED = List.of(
            "lena@mci", "lena mci@mci.edu", "a@b@mci.edu", "@mci.edu", "lena@",
            "a..b@x.de", ".lena@x.de", "lena.@x.de", "lena@x..de", "lena@mci.at.", "lena@.mci.at",
            "a@-x.de", "a@x-.de", "a@x.-de",
            "a".repeat(65) + "@x.de", "a@" + "b".repeat(64) + ".de");

    /** Nimmt das Backend an. */
    static final List<String> ACCEPTED = List.of(
            "lena@mci.edu", "Mia.Muster@MCI.edu", "max+test@mci.edu", "o'brien@mci.edu", "a-b@x-y.de",
            "a_b@sub.mci.edu", "jörg@mci.edu", "lena@mül.de", "a".repeat(64) + "@x.de", "a@" + "b".repeat(63) + ".de",
            "a@b--c.de");

    private static ValidatorFactory factory;
    private static Validator validator;

    @BeforeAll
    static void setUp() {
        factory = Validation.buildDefaultValidatorFactory();
        validator = factory.getValidator();
    }

    @AfterAll
    static void tearDown() {
        factory.close();
    }

    private static boolean accepted(String email) {
        Set<ConstraintViolation<CreateUserRequest>> create = validator.validateValue(CreateUserRequest.class,
                "email", email);
        Set<ConstraintViolation<UpdateUserRequest>> update = validator.validateValue(UpdateUserRequest.class,
                "email", email);
        assertThat(create.isEmpty()).as("Anlegen und Ändern gleich: %s", email).isEqualTo(update.isEmpty());
        create.forEach(v -> assertThat(v.getMessage()).isEqualTo(UserRequests.EMAIL_MESSAGE));
        return create.isEmpty();
    }

    @Test
    void rejectsWhatHibernateEmailOrThePatternRejects() {
        assertThat(REJECTED).allSatisfy(email -> assertThat(accepted(email)).as(email).isFalse());
    }

    @Test
    void acceptsOrdinaryAddresses() {
        assertThat(ACCEPTED).allSatisfy(email -> assertThat(accepted(email)).as(email).isTrue());
    }
}
