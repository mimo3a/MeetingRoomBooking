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
 * nehmen ({@code OWN_ACCOUNT}), und der letzte aktive Admin bleibt immer aktiver Admin ({@code LAST_ADMIN}). Jede
 * Änderung, die einen Admin weniger machen könnte, sperrt vorher alle aktiven Admins
 * ({@link UserRepository#lockActiveAdminIds}), damit zwei solche Änderungen gleichzeitig nicht beide gelingen. Weil die
 * bisherige Rolle vor der Sperre nicht feststeht, ist das jede Änderung, die nicht ADMIN als Rolle setzt, und jedes
 * Deaktivieren, auch bei Mitarbeitenden und Studierenden (wenige Admins, kurze Sperre).
 *
 * <p>Folgen einer Änderung: Neue Rolle, neues Passwort, Deaktivieren und Aktivieren beenden die laufenden Sitzungen
 * der Person ({@link User#endSessions()}, {@link AccountChanged}, {@link AccountTokenValidator}); Deaktivieren
 * storniert außerdem ihre laufenden und künftigen Buchungen ({@link UserDeactivated}, Package {@code booking}).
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
     * Ändert ein Konto. {@code actorId} ist der Admin, der es tut (aus dem Token). Fehlt {@code active}, bleibt der
     * Status, wie er gerade gespeichert ist (das Formular der Verwaltung ändert ihn nie).
     *
     * @throws UserConflictException {@code EMAIL_TAKEN}, {@code OWN_ACCOUNT} oder {@code LAST_ADMIN}
     */
    @Transactional
    public AdminUserResponse update(Long id, UpdateUserRequest request, Long actorId) {
        boolean mayRemoveAdmin = request.role() != Role.ADMIN || Boolean.FALSE.equals(request.active());
        // Vor dem Konto selbst und immer in derselben Reihenfolge sperren, sonst können sich zwei solche Änderungen
        // gegenseitig blockieren (Deadlock statt 409)
        List<Long> activeAdmins = mayRemoveAdmin ? users.lockActiveAdminIds() : List.of();
        User user = users.findByIdForUpdate(id).orElseThrow(() -> notFound(id));
        boolean active = request.active() != null ? request.active() : user.isActive();

        if (user.getId().equals(actorId)) {
            checkOwnAccount(user, request.role(), active);
            if (request.password() != null) {
                throw new InvalidFieldException("password",
                        "Dein eigenes Passwort änderst du unter „Konto“, mit deinem aktuellen Passwort.");
            }
        }
        checkLastAdmin(user, request.role(), active, activeAdmins);

        String email = normalizedEmail(request.email());
        if (!email.equalsIgnoreCase(user.getEmail()) && users.existsByEmailIgnoreCaseAndIdNot(email, id)) {
            throw emailTaken(email);
        }
        if (request.password() != null) {
            PasswordPolicy.check("password", request.password(), email);
        }
        return apply(user, actorId, request.name().trim(), email, request.role(), active, request.password());
    }

    /**
     * Deaktiviert oder aktiviert ein Konto und ändert sonst nichts (die Schaltfläche in der Liste). So setzt eine
     * veraltete Zeile in der Liste keine Rolle, E-Mail oder Namen zurück, die ein anderer Admin inzwischen geändert
     * hat. Ist der Status schon so, bleibt alles, wie es ist.
     *
     * @throws UserConflictException {@code OWN_ACCOUNT} (sich selbst deaktivieren) oder {@code LAST_ADMIN}
     */
    @Transactional
    public AdminUserResponse changeStatus(Long id, boolean active, Long actorId) {
        // Deaktivieren kann einen Admin weniger machen: sperren wie bei update
        List<Long> activeAdmins = active ? List.of() : users.lockActiveAdminIds();
        User user = users.findByIdForUpdate(id).orElseThrow(() -> notFound(id));
        if (user.getId().equals(actorId)) {
            checkOwnAccount(user, user.getRole(), active);
        }
        checkLastAdmin(user, user.getRole(), active, activeAdmins);
        return apply(user, actorId, user.getName(), user.getEmail(), user.getRole(), active, null);
    }

    /** Speichert die neuen Werte und meldet, was daraus folgt (Sitzungen beenden, Buchungen stornieren). */
    private AdminUserResponse apply(User user, Long actorId, String name, String email, Role role, boolean active,
            String password) {
        boolean deactivated = user.isActive() && !active;
        boolean sessionsEnd = password != null || role != user.getRole() || active != user.isActive();
        user.setName(name);
        user.setEmail(email);
        user.setRole(role);
        user.setActive(active);
        if (password != null) {
            user.setPasswordHash(passwordEncoder.encode(password));
        }

        if (sessionsEnd) {
            user.endSessions();
            events.publishEvent(new AccountChanged(user.getId()));
        }
        if (deactivated) {
            events.publishEvent(new UserDeactivated(user.getId(), actorId));
        }
        return AdminUserResponse.of(user);
    }

    /** Am eigenen Konto ändert ein Admin weder Status noch Rolle; sein Passwort unter „Konto“ (POST /me/password). */
    private static void checkOwnAccount(User user, Role role, boolean active) {
        if (!active) {
            throw new UserConflictException(Code.OWN_ACCOUNT, "Dein eigenes Konto kannst du nicht deaktivieren.");
        }
        if (role != user.getRole()) {
            throw new UserConflictException(Code.OWN_ACCOUNT,
                    "Deine eigene Rolle kannst du nicht ändern. Das kann nur ein anderer Admin.");
        }
    }

    /** Danach muss es noch einen aktiven Admin geben; {@code activeAdmins} sind die gesperrten (oder leer). */
    private static void checkLastAdmin(User user, Role role, boolean active, List<Long> activeAdmins) {
        boolean activeAdminBefore = user.getRole() == Role.ADMIN && user.isActive();
        boolean activeAdminAfter = role == Role.ADMIN && active;
        if (activeAdminBefore && !activeAdminAfter && activeAdmins.size() <= 1) {
            throw new UserConflictException(Code.LAST_ADMIN, user.getName()
                    + " ist der letzte aktive Admin. Mach zuerst eine andere Person zum Admin.");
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
