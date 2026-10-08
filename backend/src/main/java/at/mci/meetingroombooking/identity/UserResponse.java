package at.mci.meetingroombooking.identity;

/** Öffentliches Profil eines Nutzers, wie es die API ausliefert. */
public record UserResponse(Long id, String name, String email, Role role) {

    static UserResponse of(User user) {
        return new UserResponse(user.getId(), user.getName(), user.getEmail(), user.getRole());
    }
}
