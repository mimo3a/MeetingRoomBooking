package at.mci.meetingroombooking.identity;

import at.mci.meetingroombooking.config.InvalidFieldException;
import at.mci.meetingroombooking.identity.UserConflictException.Code;
import java.util.List;
import java.util.Locale;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/**
 * Nutzerverwaltung durch Admins (INT-14): Konten suchen, anlegen und ändern. Gelöscht wird nie, weil Buchungen
 * ihre Person behalten (CLAUDE.md, Datenmodell-Konventionen); stattdessen deaktivieren und wieder aktivieren.
 *
 * <p>Schutzregeln, beide 409 mit {@code code}: Ein Admin kann sich nicht selbst deaktivieren oder sich die Rolle
 * nehmen ({@code OWN_ACCOUNT}), und der letzte aktive Admin bleibt immer aktiver Admin ({@code LAST_ADMIN}). Wer
 * einem Admin die Rolle nimmt oder ihn deaktiviert, sperrt vorher alle aktiven Admins
 * ({@link UserRepository#lockActiveAdminIds}), damit zwei solche Änderungen gleichzeitig nicht beide gelingen.
 *
 * <p>Folgen einer Änderung: Neue Rolle, neues Passwort und Deaktivieren beenden die laufenden Sitzungen der Person
 * ({@link AccountChanged}, {@link AccountTokenValidator}); Deaktivieren storniert außerdem ihre laufenden und
 * künftigen Buchungen ({@link UserDeactivated}, Package {@code booking}).
 */
@Service
public class UserAdminService {

    static final int MAX_SIZE = 100;
    /** Alphabetisch nach Name (Groß-/Kleinschreibung egal), bei gleichem Namen nach ID. */
    private static final Sort BY_NAME = Sort.by(Sort.Order.asc("name").ignoreCase(), Sort.Order.asc("id"));

    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final ApplicationEventPublisher events;

    public UserAdminService(UserRepository users, PasswordEncoder passwordEncoder, ApplicationEventPublisher events) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.events = events;
    }

    /** Konten mit optionalen Filtern, alphabetisch, seitenweise. */
    @Transactional(readOnly = true)
    public AdminUserPageResponse list(String text, Role role, Boolean active, int page, int size) {
        if (page < 0) {
            throw new InvalidFieldException("page", "page darf nicht negativ sein.");
        }
        if (size < 1 || size > MAX_SIZE) {
            throw new InvalidFieldException("size", "size muss zwischen 1 und " + MAX_SIZE + " liegen.");
        }
        Page<User> result = users.findAll(Specification.allOf(UserSpecifications.matching(text),
                UserSpecifications.withRole(role), UserSpecifications.withActive(active)),
                PageRequest.of(page, size, BY_NAME));
        return new AdminUserPageResponse(result.getContent().stream().map(AdminUserResponse::of).toList(),
                page, size, result.getTotalElements(), result.getTotalPages());
    }

    @Transactional(readOnly = true)
    public AdminUserResponse get(Long id) {
        return AdminUserResponse.of(users.findById(id).orElseThrow(() -> notFound(id)));
    }

    @Transactional
    public AdminUserResponse create(CreateUserRequest request) {
        String email = normalizedEmail(request.email());
        PasswordPolicy.check("password", request.password(), email);
        if (users.existsByEmailIgnoreCase(email)) {
            throw emailTaken(email);
        }
        User user = users.save(new User(request.name().trim(), email, passwordEncoder.encode(request.password()),
                request.role()));
        return AdminUserResponse.of(user);
    }

    /**
     * Ändert ein Konto. {@code actorId} ist der Admin, der es tut (aus dem Token).
     *
     * @throws UserConflictException {@code EMAIL_TAKEN}, {@code OWN_ACCOUNT} oder {@code LAST_ADMIN}
     */
    @Transactional
    public AdminUserResponse update(Long id, UpdateUserRequest request, Long actorId) {
        boolean active = request.active();
        boolean takesAdmin = request.role() != Role.ADMIN || !active;
        // Vor dem Konto selbst und immer in derselben Reihenfolge sperren, sonst können sich zwei solche Änderungen
        // gegenseitig blockieren (Deadlock statt 409)
        List<Long> activeAdmins = takesAdmin ? users.lockActiveAdminIds() : List.of();
        User user = users.findByIdForUpdate(id).orElseThrow(() -> notFound(id));

        if (user.getId().equals(actorId)) {
            checkOwnAccount(user, request);
        }
        boolean activeAdminBefore = user.getRole() == Role.ADMIN && user.isActive();
        if (activeAdminBefore && takesAdmin && activeAdmins.size() <= 1) {
            throw new UserConflictException(Code.LAST_ADMIN, user.getName()
                    + " ist der letzte aktive Admin. Mach zuerst eine andere Person zum Admin.");
        }

        String email = normalizedEmail(request.email());
        if (!email.equalsIgnoreCase(user.getEmail()) && users.existsByEmailIgnoreCaseAndIdNot(email, id)) {
            throw emailTaken(email);
        }
        if (request.password() != null) {
            PasswordPolicy.check("password", request.password(), email);
        }

        boolean deactivated = user.isActive() && !active;
        boolean sessionsEnd = request.password() != null || request.role() != user.getRole()
                || active != user.isActive();
        user.setName(request.name().trim());
        user.setEmail(email);
        user.setRole(request.role());
        user.setActive(active);
        if (request.password() != null) {
            user.setPasswordHash(passwordEncoder.encode(request.password()));
        }

        if (sessionsEnd) {
            events.publishEvent(new AccountChanged(id));
        }
        if (deactivated) {
            events.publishEvent(new UserDeactivated(id, actorId));
        }
        return AdminUserResponse.of(user);
    }

    /** Am eigenen Konto ändert ein Admin nur Name und E-Mail; sein Passwort unter „Konto“ (POST /me/password). */
    private static void checkOwnAccount(User user, UpdateUserRequest request) {
        if (!request.active()) {
            throw new UserConflictException(Code.OWN_ACCOUNT, "Dein eigenes Konto kannst du nicht deaktivieren.");
        }
        if (request.role() != user.getRole()) {
            throw new UserConflictException(Code.OWN_ACCOUNT,
                    "Deine eigene Rolle kannst du nicht ändern. Das kann nur ein anderer Admin.");
        }
        if (request.password() != null) {
            throw new InvalidFieldException("password",
                    "Dein eigenes Passwort änderst du unter „Konto“, mit deinem aktuellen Passwort.");
        }
    }

    /** Gespeichert wird die E-Mail ohne Leerzeichen am Rand und klein geschrieben (Anmeldung ist ohnehin egal). */
    static String normalizedEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }

    private static UserConflictException emailTaken(String email) {
        return new UserConflictException(Code.EMAIL_TAKEN, "Für " + email + " gibt es schon ein Konto.");
    }

    private static ResponseStatusException notFound(Long id) {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "Konto " + id + " existiert nicht.");
    }
}
