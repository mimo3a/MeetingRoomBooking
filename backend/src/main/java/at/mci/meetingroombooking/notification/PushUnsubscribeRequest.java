package at.mci.meetingroombooking.notification;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Gerät abmelden; der Endpoint steht im Body statt in der Adresse, weil er zugleich die Berechtigung des Geräts ist. */
public record PushUnsubscribeRequest(@NotBlank @Size(max = 2048) String endpoint) {
}
