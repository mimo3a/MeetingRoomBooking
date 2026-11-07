package at.mci.meetingroombooking.booking;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.enums.ParameterIn;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.time.Instant;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/bookings")
@Tag(name = "Buchungen")
@SecurityRequirement(name = "bearer")
public class BookingController {

    private static final Logger log = LoggerFactory.getLogger(BookingController.class);

    private final BookingService bookingService;
    private final BookingListService bookingListService;
    private final CheckInService checkInService;
    private final BookingAlternativesService alternativesService;

    public BookingController(BookingService bookingService, BookingListService bookingListService,
            CheckInService checkInService, BookingAlternativesService alternativesService) {
        this.bookingService = bookingService;
        this.bookingListService = bookingListService;
        this.checkInService = checkInService;
        this.alternativesService = alternativesService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Raum buchen (Status RESERVED)",
            description = "Prüft Öffnungszeiten, Dauer (booking.max-duration-minutes), Vorlauf "
                    + "(booking.max-advance-days), Mindestvorlauf laut Netzwerk-Regel, 15-Minuten-Raster und das "
                    + "parallele Limit (booking.max-parallel-per-user). Den Standort für die Netzwerk-Regel nennt der "
                    + "Header " + SimulatedLocation.HEADER + " (Simulation, INT-29): im Netz des Gebäudes, in dem der "
                    + "Raum liegt, gilt die Gehzeit des Raums, sonst booking.min-lead-minutes-remote.",
            responses = {
                    @ApiResponse(responseCode = "201", description = "Buchung angelegt"),
                    @ApiResponse(responseCode = "400", description = "Regel verletzt, Details in errors (zu früher "
                            + "Beginn an start, mit frühester Uhrzeit und Grund); ungültiger Header "
                            + SimulatedLocation.HEADER + " an errors." + SimulatedLocation.HEADER),
                    @ApiResponse(responseCode = "404", description = "Raum existiert nicht, ist deaktiviert oder für Students nicht freigegeben"),
                    @ApiResponse(responseCode = "409", description = "code ROOM_TAKEN: Raum im Zeitraum gebucht, dazu "
                            + "alternatives mit Vorschlägen wie GET /bookings/alternatives (INT-25; fehlt, wenn die "
                            + "Suche scheitert); code LIMIT_REACHED: zu viele aktive Buchungen (ohne alternatives)")})
    public BookingResponse create(@Valid @RequestBody CreateBookingRequest request,
            @Parameter(in = ParameterIn.HEADER, example = "building:1",
                    description = "Simulierter Standort des Geräts (Standort-Dialog der App, INT-29): \"building:<id>\" "
                            + "= im MCI-Netz dieses Gebäudes, \"remote\" = nicht im MCI-Netz. Fehlt der Header, gilt "
                            + "remote (die App nimmt nie an, dass jemand vor Ort ist); nur als Rückfall zählt dann das "
                            + "veraltete Feld networkBuildingId. Im echten Betrieb leitet das Backend den Standort aus "
                            + "der Anfrage ab (IP-Bereiche je Gebäude) statt aus einem Wert des Clients.")
            @RequestHeader(name = SimulatedLocation.HEADER, required = false) String location,
            @AuthenticationPrincipal Jwt jwt) {
        Long userId = userId(jwt);
        SimulatedLocation where = SimulatedLocation.resolve(location, request.networkBuildingId());
        try {
            return bookingService.create(userId, request, where);
        } catch (BookingConflictException ex) {
            throw ex.getCode() == BookingConflictException.Code.ROOM_TAKEN
                    ? withAlternatives(ex, userId, request, where)
                    : ex;
        }
    }

    /**
     * Hängt an einen 409 {@code ROOM_TAKEN} die Alternativvorschläge an (INT-25). Erst hier, nach dem Rollback der
     * abgelehnten Buchung: In ihrer Transaktion geht nach der Verletzung des Constraints keine Abfrage mehr. Scheitert
     * die Suche, bleibt es beim 409 ohne Vorschläge; der Dialog rechnet dann selbst andere Zeiten aus.
     */
    private BookingConflictException withAlternatives(BookingConflictException conflict, Long userId,
            CreateBookingRequest request, SimulatedLocation location) {
        try {
            return conflict.withAlternatives(alternativesService.forConflict(userId, request, location));
        } catch (RuntimeException ex) {
            log.warn("Alternativvorschläge für Raum {} nicht ermittelt", request.roomId(), ex);
            return conflict;
        }
    }

    @GetMapping("/alternatives")
    @Operation(summary = "Alternativvorschläge zu einer Wunschzeit (Vorschau im Buchungsdialog, INT-25)",
            description = "Dasselbe wie alternatives in der 409 ROOM_TAKEN von POST /bookings, ohne zu buchen: je "
                    + "Gruppe höchstens 3 Vorschläge, die POST /bookings jetzt annähme (Öffnungszeit, Student-Flag, "
                    + "aktive Räume, paralleles Limit, booking.max-advance-days, Mindestvorlauf vom Standort im "
                    + "Header " + SimulatedLocation.HEADER + " mit der Gehzeit des jeweiligen Raums). sameRoom: "
                    + "gleicher Raum, gleiche Dauer, selber Tag, der Wunschzeit am nächsten, davor oder danach; "
                    + "otherRooms: selbes Gebäude, mindestens die Tags des Raums, Plätze ±2, nach Gehzeit; "
                    + "largerRooms: selbes Gebäude, mehr als 2 Plätze mehr, nach Plätzen. Ob die Wunschzeit selbst "
                    + "frei oder schon zu früh ist, spielt keine Rolle.",
            responses = {
                    @ApiResponse(responseCode = "200", description = "Vorschläge, Gruppen ggf. leer"),
                    @ApiResponse(responseCode = "400", description = "roomId, start oder end fehlt oder ist unlesbar, "
                            + "Ende nicht nach Beginn, Beginn nicht auf der Viertelstunde, länger als "
                            + "booking.max-duration-minutes (errors am Parameter); ungültiger Header "
                            + SimulatedLocation.HEADER + " an errors." + SimulatedLocation.HEADER),
                    @ApiResponse(responseCode = "404", description = "Raum existiert nicht, ist deaktiviert oder für "
                            + "Students nicht freigegeben")})
    public BookingAlternatives alternatives(
            @Parameter(description = "Wunschraum", example = "1") @RequestParam(required = false) String roomId,
            @Parameter(description = "Beginn der Wunschzeit (UTC, auf der Viertelstunde)",
                    example = "2026-11-09T09:00:00Z")
            @RequestParam(required = false) String start,
            @Parameter(description = "Ende der Wunschzeit (UTC)", example = "2026-11-09T10:00:00Z")
            @RequestParam(required = false) String end,
            @Parameter(in = ParameterIn.HEADER, example = "building:1",
                    description = "Simulierter Standort wie bei POST /bookings; fehlt er, gilt remote")
            @RequestHeader(name = SimulatedLocation.HEADER, required = false) String location,
            @AuthenticationPrincipal Jwt jwt) {
        AlternativesQuery query = AlternativesQuery.parse(roomId, start, end);
        return alternativesService.find(userId(jwt), query.roomId(), query.start(), query.end(),
                SimulatedLocation.parse(location));
    }

    @GetMapping("/me")
    @Operation(summary = "Eigene Buchungen (vergangen, laufend, künftig) mit Raum und Zutrittsinformation",
            description = "Alle Status, chronologisch nach Beginn. from/to sind optional und filtern nach "
                    + "Überschneidung mit dem Zeitraum. Boxcode bzw. Tür-PIN nur, solange die Buchung aktiv ist.",
            responses = {
                    @ApiResponse(responseCode = "200", description = "Liste, ggf. leer"),
                    @ApiResponse(responseCode = "400", description = "to liegt nicht nach from")})
    public List<MyBookingResponse> mine(
            @Parameter(description = "Buchungen, die danach enden (UTC), z. B. 2026-10-20T00:00:00Z")
            @RequestParam(required = false) Instant from,
            @Parameter(description = "Buchungen, die davor beginnen (UTC)")
            @RequestParam(required = false) Instant to,
            @AuthenticationPrincipal Jwt jwt) {
        return bookingListService.mine(userId(jwt), from, to);
    }

    @GetMapping("/{id}")
    @Operation(summary = "Eigene Buchung mit Raum und Zutrittsinformation",
            description = "Wie ein Eintrag aus /me. Tür-PIN (DIGITAL, " + DoorPins.LENGTH + " Ziffern, pro Buchung) "
                    + "bzw. Boxcode des Raums (KEYBOX, vom Admin gepflegt) nur, solange die Buchung aktiv ist; nach "
                    + "Storno, Freigabe oder Ende ist der Tür-PIN ungültig. Nur für die buchende Person.",
            responses = {
                    @ApiResponse(responseCode = "200", description = "Buchung"),
                    @ApiResponse(responseCode = "403", description = "Fremde Buchung (auch für Admins)"),
                    @ApiResponse(responseCode = "404", description = "Buchung existiert nicht")})
    public MyBookingResponse one(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
        return bookingListService.one(id, userId(jwt));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Buchung stornieren (Status CANCELLED), Raum ist sofort frei",
            description = "Nur aktive Buchungen (RESERVED mit laufender Check-in-Frist oder CHECKED_IN) vor ihrem "
                    + "Ende. Eigene Buchungen; Admins dürfen jede stornieren.",
            responses = {
                    @ApiResponse(responseCode = "204", description = "Storniert"),
                    @ApiResponse(responseCode = "403", description = "Fremde Buchung"),
                    @ApiResponse(responseCode = "404", description = "Buchung existiert nicht"),
                    @ApiResponse(responseCode = "409", description = "code INVALID_STATUS: bereits beendet, "
                            + "storniert, freigegeben oder Check-in-Frist abgelaufen")})
    public void cancel(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
        bookingService.cancel(id, userId(jwt));
    }

    @PostMapping("/{id}/checkin")
    @Operation(summary = "Einchecken über die App (Status CHECKED_IN, Quelle APP), ab Beginn bis zur Check-in-Frist",
            responses = {
                    @ApiResponse(responseCode = "200", description = "Eingecheckt, Buchung mit checkedInAt"),
                    @ApiResponse(responseCode = "403", description = "Fremde Buchung (auch für Admins)"),
                    @ApiResponse(responseCode = "404", description = "Buchung existiert nicht"),
                    @ApiResponse(responseCode = "409", description = "code CHECKIN_NOT_OPEN: vor dem Beginn; "
                            + "code INVALID_STATUS: bereits eingecheckt, storniert oder abgeschlossen"),
                    @ApiResponse(responseCode = "410", description = "code CHECKIN_EXPIRED: Frist abgelaufen, "
                            + "Buchung freigegeben")})
    public BookingResponse checkIn(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
        return checkInService.checkInAsOwner(id, userId(jwt));
    }

    @PostMapping("/{id}/checkout")
    @Operation(summary = "Vorzeitig auschecken (Status COMPLETED, Ende = jetzt), Raum ist sofort frei",
            responses = {
                    @ApiResponse(responseCode = "200", description = "Ausgecheckt, Buchung mit neuem Ende"),
                    @ApiResponse(responseCode = "403", description = "Fremde Buchung"),
                    @ApiResponse(responseCode = "404", description = "Buchung existiert nicht"),
                    @ApiResponse(responseCode = "409", description = "code INVALID_STATUS: nicht eingecheckt "
                            + "oder bereits beendet")})
    public BookingResponse checkout(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
        return bookingService.checkout(id, userId(jwt));
    }

    private static Long userId(Jwt jwt) {
        return Long.valueOf(jwt.getSubject());
    }
}
