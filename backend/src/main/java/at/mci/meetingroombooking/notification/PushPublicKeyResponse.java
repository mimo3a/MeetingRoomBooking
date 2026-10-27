package at.mci.meetingroombooking.notification;

import io.swagger.v3.oas.annotations.media.Schema;

/** Für {@code PushManager.subscribe({applicationServerKey})} im Browser. */
public record PushPublicKeyResponse(
        @Schema(description = "false, wenn auf dem Server keine VAPID-Schlüssel gesetzt sind (dann nur In-App)")
        boolean enabled,
        @Schema(description = "Öffentlicher VAPID-Schlüssel (Base64url), leer wenn enabled = false")
        String publicKey) {
}
