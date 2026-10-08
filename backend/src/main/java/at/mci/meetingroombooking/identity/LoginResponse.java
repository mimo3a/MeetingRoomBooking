package at.mci.meetingroombooking.identity;

import java.time.Instant;

/** Antwort auf einen erfolgreichen Login: Bearer-Token und Profil. */
public record LoginResponse(String accessToken, String tokenType, Instant expiresAt, UserResponse user) {
}
