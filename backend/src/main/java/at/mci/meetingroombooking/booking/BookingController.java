package at.mci.meetingroombooking.booking;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/bookings")
@Tag(name = "Buchungen")
@SecurityRequirement(name = "bearer")
public class BookingController {

    private final BookingService bookingService;

    public BookingController(BookingService bookingService) {
        this.bookingService = bookingService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Raum buchen (Status RESERVED)",
            description = "Prüft Öffnungszeiten, Dauer (booking.max-duration-minutes), Vorlauf "
                    + "(booking.max-advance-days), Mindestvorlauf laut Netzwerk-Regel, 15-Minuten-Raster und das "
                    + "parallele Limit (booking.max-parallel-per-user).",
            responses = {
                    @ApiResponse(responseCode = "201", description = "Buchung angelegt"),
                    @ApiResponse(responseCode = "400", description = "Regel verletzt, Details in errors"),
                    @ApiResponse(responseCode = "404", description = "Raum existiert nicht, ist deaktiviert oder für Students nicht freigegeben"),
                    @ApiResponse(responseCode = "409", description = "code ROOM_TAKEN: Raum im Zeitraum gebucht; "
                            + "code LIMIT_REACHED: zu viele aktive Buchungen")})
    public BookingResponse create(@Valid @RequestBody CreateBookingRequest request, @AuthenticationPrincipal Jwt jwt) {
        return bookingService.create(Long.valueOf(jwt.getSubject()), request);
    }
}
