package at.mci.meetingroombooking.notification;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/push")
@Tag(name = "Benachrichtigungen")
@SecurityRequirement(name = "bearer")
public class PushSubscriptionController {

    private final PushSubscriptionService subscriptionService;

    public PushSubscriptionController(PushSubscriptionService subscriptionService) {
        this.subscriptionService = subscriptionService;
    }

    @GetMapping("/public-key")
    @Operation(summary = "Öffentlicher VAPID-Schlüssel für PushManager.subscribe",
            responses = @ApiResponse(responseCode = "200", description = "Schlüssel bzw. enabled = false"))
    public PushPublicKeyResponse publicKey() {
        return subscriptionService.publicKey();
    }

    @PostMapping("/subscriptions")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Push-Subscription dieses Geräts speichern",
            description = "Body wie PushSubscription.toJSON() im Browser. Ein Endpoint gehört immer der zuletzt "
                    + "angemeldeten Person; erneutes Senden aktualisiert die Schlüssel.",
            responses = {
                    @ApiResponse(responseCode = "204", description = "Gespeichert"),
                    @ApiResponse(responseCode = "400", description = "Endpoint oder Schlüssel ungültig, Details in errors")})
    public void subscribe(@Valid @RequestBody PushSubscriptionRequest request, @AuthenticationPrincipal Jwt jwt) {
        subscriptionService.subscribe(userId(jwt), request);
    }

    @DeleteMapping("/subscriptions")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Push-Subscription dieses Geräts löschen (z. B. beim Abmelden)",
            description = "Nur eigene Subscriptions; ein unbekannter Endpoint gibt ebenfalls 204.",
            responses = {
                    @ApiResponse(responseCode = "204", description = "Gelöscht bzw. nicht vorhanden"),
                    @ApiResponse(responseCode = "400", description = "endpoint fehlt")})
    public void unsubscribe(@Valid @RequestBody PushUnsubscribeRequest request, @AuthenticationPrincipal Jwt jwt) {
        subscriptionService.unsubscribe(userId(jwt), request.endpoint());
    }

    private static Long userId(Jwt jwt) {
        return Long.valueOf(jwt.getSubject());
    }
}
