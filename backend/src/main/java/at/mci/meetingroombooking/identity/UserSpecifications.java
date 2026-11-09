package at.mci.meetingroombooking.identity;

import java.util.Locale;
import org.springframework.data.jpa.domain.Specification;

/** Optionale Filter der Nutzerliste; ein leerer Wert schränkt nicht ein (INT-14). */
final class UserSpecifications {

    private static final char ESCAPE = '\\';

    private UserSpecifications() {
    }

    /** Name oder E-Mail enthält den Text, ohne auf Groß- und Kleinschreibung zu achten. */
    static Specification<User> matching(String text) {
        if (text == null || text.isBlank()) {
            return (root, query, cb) -> null;
        }
        String pattern = "%" + escapeLike(text.trim().toLowerCase(Locale.ROOT)) + "%";
        return (root, query, cb) -> cb.or(
                cb.like(cb.lower(root.get("name")), pattern, ESCAPE),
                cb.like(cb.lower(root.get("email")), pattern, ESCAPE));
    }

    static Specification<User> withRole(Role role) {
        return (root, query, cb) -> role == null ? null : cb.equal(root.get("role"), role);
    }

    static Specification<User> withActive(Boolean active) {
        return (root, query, cb) -> active == null ? null : cb.equal(root.get("active"), active);
    }

    /** „%“ und „_“ aus der Suche stehen für sich selbst, nicht für beliebige Zeichen. */
    static String escapeLike(String text) {
        return text.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }
}
