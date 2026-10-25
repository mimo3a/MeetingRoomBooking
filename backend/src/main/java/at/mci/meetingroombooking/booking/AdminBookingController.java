package at.mci.meetingroombooking.booking;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.time.Instant;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Buchungsübersicht, nur ADMIN. Stornieren läuft über {@code DELETE /api/v1/bookings/{id}}. */
@RestController
@RequestMapping("/api/v1/admin/bookings")
@Tag(name = "Admin: Buchungen")
@SecurityRequirement(name = "bearer")
public class AdminBookingController {

    private final BookingListService bookingListService;

    public AdminBookingController(BookingListService bookingListService) {
        this.bookingListService = bookingListService;
    }

    @GetMapping
    @Operation(summary = "Alle Buchungen, gefiltert und seitenweise, chronologisch nach Beginn",
            description = "Alle Filter optional; from/to filtern nach Überschneidung mit dem Zeitraum. "
                    + "Ohne PIN und Boxcode.",
            responses = {
                    @ApiResponse(responseCode = "200", description = "Seite, ggf. leer"),
                    @ApiResponse(responseCode = "400", description = "Ungültige Parameter, Details in errors")})
    public AdminBookingPageResponse list(
            @Parameter(description = "Raum-ID") @RequestParam(required = false) Long room,
            @Parameter(description = "Nutzer-ID") @RequestParam(required = false) Long user,
            @Parameter(description = "Buchungen, die danach enden (UTC), z. B. 2026-10-20T00:00:00Z")
            @RequestParam(required = false) Instant from,
            @Parameter(description = "Buchungen, die davor beginnen (UTC)")
            @RequestParam(required = false) Instant to,
            @Parameter(description = "Seitennummer ab 0") @RequestParam(defaultValue = "0") int page,
            @Parameter(description = "Seitengröße, höchstens 100") @RequestParam(defaultValue = "20") int size) {
        return bookingListService.forAdmin(room, user, from, to, page, size);
    }
}
