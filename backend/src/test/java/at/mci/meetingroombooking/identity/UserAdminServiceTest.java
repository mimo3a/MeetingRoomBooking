package at.mci.meetingroombooking.identity;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import at.mci.meetingroombooking.config.InvalidFieldException;
import at.mci.meetingroombooking.identity.UserConflictException.Code;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

/**
 * Nutzerverwaltung (INT-14): Schutzregeln, E-Mail eindeutig, Passwortregel und die Ereignisse, die Sitzungen
 * beenden und Buchungen stornieren. Datenbank ersetzt; das Zusammenspiel mit PostgreSQL (Sperren, Unique-Index)
 * prüft {@code UserAdminIntegrationTest}.
 */
class UserAdminServiceTest {

    private static final Long ADA = 1L;
    private static final Long BEN = 2L;
    private static final Long LENA = 3L;

    private final UserRepository users = mock(UserRepository.class);
    private final PasswordEncoder encoder = mock(PasswordEncoder.class);
    private final List<Object> events = new ArrayList<>();
    private final ApplicationEventPublisher publisher = events::add;
    private final UserAdminService service = new UserAdminService(users, encoder, publisher);

    private User ada;
    private User ben;
    private User lena;

    private static User user(Long id, String name, String email, Role role) {
        User user = new User(name, email, "$2a$10$alt", role);
        ReflectionTestUtils.setField(user, "id", id);
        return user;
    }

    @BeforeEach
    void setUp() {
        ada = user(ADA, "Ada Admin", "ada@test.local", Role.ADMIN);
        ben = user(BEN, "Ben Admin", "ben@test.local", Role.ADMIN);
        lena = user(LENA, "Lena Lehrende", "lena@test.local", Role.USER);
        for (User u : List.of(ada, ben, lena)) {
            when(users.findByIdForUpdate(u.getId())).thenReturn(Optional.of(u));
        }
        when(users.lockActiveAdminIds()).thenReturn(List.of(ADA, BEN));
        when(encoder.encode(any())).thenAnswer(call -> "hash:" + call.getArgument(0));
    }

    private static UpdateUserRequest change(User u, Role role, boolean active) {
        return new UpdateUserRequest(u.getName(), u.getEmail(), role, active, null);
    }

    // ---------- Anlegen ----------

    @Test
    void createStoresTrimmedNameLowerCaseEmailAndHashedPassword() {
        when(users.save(any(User.class))).thenAnswer(call -> call.getArgument(0));

        AdminUserResponse created = service.create(
                new CreateUserRequest("  Mia Muster ", " Mia.Muster@MCI.edu ", Role.STUDENT, "lange-genug-1"));

        assertThat(created.name()).isEqualTo("Mia Muster");
        assertThat(created.email()).isEqualTo("mia.muster@mci.edu");
        assertThat(created.role()).isEqualTo(Role.STUDENT);
        assertThat(created.active()).isTrue();
        verify(users).save(org.mockito.ArgumentMatchers.argThat(u -> "hash:lange-genug-1".equals(u.getPasswordHash())));
    }

    @Test
    void createWithTakenEmailIsConflictWithCode() {
        when(users.existsByEmailIgnoreCase("lena@test.local")).thenReturn(true);

        assertThatThrownBy(() -> service.create(
                new CreateUserRequest("Lena Zwei", "LENA@test.local", Role.USER, "lange-genug-1")))
                .isInstanceOfSatisfying(UserConflictException.class,
                        e -> assertThat(e.getCode()).isEqualTo(Code.EMAIL_TAKEN));
        verify(users, never()).save(any());
    }

    @Test
    void createWithWeakPasswordIsFieldError() {
        assertThatThrownBy(() -> service.create(
                new CreateUserRequest("Mia", "mia@mci.edu", Role.USER, "mia")))
                .isInstanceOfSatisfying(InvalidFieldException.class,
                        e -> assertThat(e.getField()).isEqualTo("password"));
    }

    // ---------- Schutzregeln ----------

    @Test
    void adminCannotDeactivateThemselves() {
        assertThatThrownBy(() -> service.update(ADA, change(ada, Role.ADMIN, false), ADA))
                .isInstanceOfSatisfying(UserConflictException.class,
                        e -> assertThat(e.getCode()).isEqualTo(Code.OWN_ACCOUNT));
        assertThat(ada.isActive()).isTrue();
    }

    @Test
    void adminCannotDemoteThemselves() {
        assertThatThrownBy(() -> service.update(ADA, change(ada, Role.USER, true), ADA))
                .isInstanceOfSatisfying(UserConflictException.class, e -> {
                    assertThat(e.getCode()).isEqualTo(Code.OWN_ACCOUNT);
                    assertThat(e.getMessage()).contains("Rolle");
                });
        assertThat(ada.getRole()).isEqualTo(Role.ADMIN);
    }

    @Test
    void adminChangesOwnNameButNotOwnPasswordHere() {
        AdminUserResponse saved = service.update(ADA,
                new UpdateUserRequest("Ada Lovelace", "ada@test.local", Role.ADMIN, true, null), ADA);
        assertThat(saved.name()).isEqualTo("Ada Lovelace");
        assertThat(events).isEmpty();

        assertThatThrownBy(() -> service.update(ADA,
                new UpdateUserRequest("Ada", "ada@test.local", Role.ADMIN, true, "neues-passwort-1"), ADA))
                .isInstanceOfSatisfying(InvalidFieldException.class,
                        e -> assertThat(e.getField()).isEqualTo("password"));
    }

    /** Nur über gleichzeitige Anfragen erreichbar: nach der Sperre ist ein Admin schon weg. */
    @Test
    void lastActiveAdminCannotBeDemotedOrDeactivated() {
        when(users.lockActiveAdminIds()).thenReturn(List.of(BEN));

        assertThatThrownBy(() -> service.update(BEN, change(ben, Role.USER, true), ADA))
                .isInstanceOfSatisfying(UserConflictException.class,
                        e -> assertThat(e.getCode()).isEqualTo(Code.LAST_ADMIN));
        assertThatThrownBy(() -> service.update(BEN, change(ben, Role.ADMIN, false), ADA))
                .isInstanceOfSatisfying(UserConflictException.class,
                        e -> assertThat(e.getCode()).isEqualTo(Code.LAST_ADMIN));
        assertThat(ben.getRole()).isEqualTo(Role.ADMIN);
        assertThat(ben.isActive()).isTrue();
    }

    @Test
    void anotherAdminCanBeDemotedWhileTwoAreActive() {
        AdminUserResponse saved = service.update(BEN, change(ben, Role.USER, true), ADA);

        assertThat(saved.role()).isEqualTo(Role.USER);
        assertThat(events).containsExactly(new AccountChanged(BEN));
    }

    /** Nur wer Admins weniger macht, sperrt alle Admins. */
    @Test
    void changesThatKeepAdminsDoNotLockThem() {
        service.update(LENA, new UpdateUserRequest("Lena L.", "lena@test.local", Role.ADMIN, true, null), ADA);

        verify(users, never()).lockActiveAdminIds();
        assertThat(lena.getRole()).isEqualTo(Role.ADMIN);
    }

    // ---------- Folgen einer Änderung ----------

    @Test
    void deactivatingEndsSessionsAndCancelsBookings() {
        AdminUserResponse saved = service.update(LENA, change(lena, Role.USER, false), ADA);

        assertThat(saved.active()).isFalse();
        assertThat(events).containsExactly(new AccountChanged(LENA), new UserDeactivated(LENA, ADA));
    }

    @Test
    void reactivatingEndsNothingAndCancelsNothing() {
        lena.setActive(false);

        service.update(LENA, change(lena, Role.USER, true), ADA);

        assertThat(lena.isActive()).isTrue();
        assertThat(events).containsExactly(new AccountChanged(LENA));
    }

    @Test
    void newPasswordIsHashedAndEndsSessions() {
        service.update(LENA, new UpdateUserRequest("Lena Lehrende", "lena@test.local", Role.USER, true,
                "vergessen-neu-1"), ADA);

        assertThat(lena.getPasswordHash()).isEqualTo("hash:vergessen-neu-1");
        assertThat(events).containsExactly(new AccountChanged(LENA));
    }

    @Test
    void nameOrEmailAloneEndNoSession() {
        service.update(LENA, new UpdateUserRequest("Lena Neu", "Lena.Neu@Test.local", Role.USER, true, null), ADA);

        assertThat(lena.getEmail()).isEqualTo("lena.neu@test.local");
        assertThat(lena.getPasswordHash()).isEqualTo("$2a$10$alt");
        assertThat(events).isEmpty();
    }

    @Test
    void changingToATakenEmailIsConflict() {
        when(users.existsByEmailIgnoreCaseAndIdNot("ben@test.local", LENA)).thenReturn(true);

        assertThatThrownBy(() -> service.update(LENA,
                new UpdateUserRequest("Lena", "Ben@test.local", Role.USER, true, null), ADA))
                .isInstanceOfSatisfying(UserConflictException.class,
                        e -> assertThat(e.getCode()).isEqualTo(Code.EMAIL_TAKEN));
        assertThat(lena.getEmail()).isEqualTo("lena@test.local");
    }

    @Test
    void weakNewPasswordIsFieldErrorAndChangesNothing() {
        assertThatThrownBy(() -> service.update(LENA,
                new UpdateUserRequest("Lena", "lena@test.local", Role.STUDENT, true, "lena"), ADA))
                .isInstanceOfSatisfying(InvalidFieldException.class,
                        e -> assertThat(e.getField()).isEqualTo("password"));
        assertThat(lena.getRole()).isEqualTo(Role.USER);
        assertThat(events).isEmpty();
    }

    @Test
    void listRejectsInvalidPaging() {
        assertThatThrownBy(() -> service.list(null, null, null, -1, 20))
                .isInstanceOfSatisfying(InvalidFieldException.class, e -> assertThat(e.getField()).isEqualTo("page"));
        assertThatThrownBy(() -> service.list(null, null, null, 0, 101))
                .isInstanceOfSatisfying(InvalidFieldException.class, e -> assertThat(e.getField()).isEqualTo("size"));
    }

    @Test
    void likeWildcardsInTheSearchStandForThemselves() {
        assertThat(UserSpecifications.escapeLike("100%_a\\b")).isEqualTo("100\\%\\_a\\\\b");
    }
}
