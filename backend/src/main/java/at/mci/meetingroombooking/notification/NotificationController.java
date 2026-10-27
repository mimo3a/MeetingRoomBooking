package at.mci.meetingroombooking.notification;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/notifications")
@Tag(name = "Benachrichtigungen")
@SecurityRequirement(name = "bearer")
public class NotificationController {

    private final NotificationService notificationService;

    public NotificationController(NotificationService notificationService) {
        this.notificationService = notificationService;
    }

    @GetMapping
    @Operation(summary = "Eigene In-App-Benachrichtigungen, neueste zuerst",
            description = "Dieselben Einträge, die per Web Push verschickt werden (Erinnerungen vor Beginn und vor "
                    + "Ablauf des Check-ins, Freigabe, Ende, Storno durch die Verwaltung), auch ohne Push. Höchstens "
                    + NotificationService.LIST_LIMIT + " Einträge der letzten 30 Tage; unreadCount zählt alle "
                    + "ungelesenen.",
            responses = @ApiResponse(responseCode = "200", description = "Liste, ggf. leer"))
    public NotificationListResponse list(@AuthenticationPrincipal Jwt jwt) {
        return notificationService.list(userId(jwt));
    }

    @PostMapping("/read")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Alle eigenen Benachrichtigungen als gelesen markieren",
            responses = @ApiResponse(responseCode = "204", description = "Markiert"))
    public void markAllRead(@AuthenticationPrincipal Jwt jwt) {
        notificationService.markAllRead(userId(jwt));
    }

    private static Long userId(Jwt jwt) {
        return Long.valueOf(jwt.getSubject());
    }
}
