package at.mci.meetingroombooking.notification;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Subscription eines Geräts im Format von {@code PushSubscription.toJSON()} im Browser
 * ({@code expirationTime} wird ignoriert).
 */
public record PushSubscriptionRequest(
        @Schema(description = "URL des Push-Dienstes für dieses Gerät", example = "https://fcm.googleapis.com/fcm/send/…")
        @NotBlank @Size(max = 2048) @Pattern(regexp = "https://\\S+", message = "muss eine https-Adresse sein")
        String endpoint,
        @NotNull @Valid
        Keys keys) {

    public record Keys(
            @Schema(description = "Öffentlicher Schlüssel des Geräts (P-256, Base64url)")
            @NotBlank @Size(max = 255)
            String p256dh,
            @Schema(description = "Auth-Geheimnis des Geräts (16 Byte, Base64url)")
            @NotBlank @Size(max = 255)
            String auth) {
    }
}
