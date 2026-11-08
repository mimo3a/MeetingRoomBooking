package at.mci.meetingroombooking.booking;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.enums.ParameterIn;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.time.Instant;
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

/**
 * Serienbuchungen (INT-93, ADR-020): Vorschau, Anlegen, Lesen und Stornieren unter {@code /api/v1/booking-series}.
 * Vertrag mit Beispielen in docs/serienbuchungen.md, Abschnitt 3; die Regeln in {@link BookingSeriesService}. Eine
 * eigene Ressource statt {@code /bookings/series…}, weil eine Serie eine eigene ID hat.
 */
@RestController
@RequestMapping("/api/v1/booking-series")
@Tag(name = "Serien", description = "Serienbuchungen jede Woche oder alle 2 Wochen (INT-93); jeder gebuchte Termin "
        + "ist eine normale Buchung unter /bookings")
@SecurityRequirement(name = "bearer")
public class BookingSeriesController {

    private static final String RULES = "Nur USER und ADMIN, für sich selbst. Der erste Termin hat die Form einer "
            + "Buchung (Ende nach Beginn, Viertelstunde, höchstens booking.max-duration-minutes), endet auf einer "
            + "vollen Minute (die Serie speichert die Dauer in Minuten), liegt nicht in der "
            + "Vergangenheit und höchstens booking.max-advance-days voraus; die folgenden dürfen weiter weg. Rhythmus "
            + "am Wochentag des ersten Termins, alle Termine mit dessen Wanduhrzeit in Wien. Enddatum einschließlich, "
            + "höchstens booking.series-max-weeks Wochen ab dem ersten Termin (16: erster Tag + 111 Tage), mindestens "
            + "zwei Termine. Je Termin gelten Mindestvorlauf vom Standort im Header " + SimulatedLocation.HEADER
            + ", Öffnungszeit, paralleles Limit (vor „belegt“) und Belegung: Status FREE, TAKEN (ROOM_TAKEN) oder "
            + "NOT_POSSIBLE (LEAD_TIME, CLOSED, OPENING_HOURS, LIMIT_REACHED) mit der Meldung von POST /bookings.";
    private static final String BAD_REQUEST = "Pflichtfeld fehlt (alle auf einmal in errors), Regel der Anfrage "
            + "verletzt (erster Verstoß in errors am Feld start, end oder until) oder ungültiger Header "
            + SimulatedLocation.HEADER + " an errors." + SimulatedLocation.HEADER + "; unlesbares JSON, unbekannter "
            + "Rhythmus oder unlesbares Datum ohne errors";
    private static final String UNAUTHORIZED = "Nicht angemeldet (ohne Inhalt) oder Konto inaktiv (Problem Details)";
    private static final String PROBLEM = "application/problem+json";

    private final BookingSeriesService seriesService;

    public BookingSeriesController(BookingSeriesService seriesService) {
        this.seriesService = seriesService;
    }

    @PostMapping("/preview")
    @Operation(summary = "Vorschau einer Serie: jeder Termin mit Status, nichts wird gebucht",
            description = RULES + " Bei ROOM_TAKEN und LIMIT_REACHED trägt der Termin alternatives wie "
                    + "GET /bookings/alternatives, je Gruppe höchstens 1 und ohne die 30 Tage (bei LIMIT_REACHED nur "
                    + "sameRoom); scheitert die Suche, fehlt alternatives an diesem Termin.",
            responses = {
                    @ApiResponse(responseCode = "200", description = "Jeder Termin des Plans mit Status"),
                    @ApiResponse(responseCode = "400", description = BAD_REQUEST,
                            content = @Content(mediaType = PROBLEM,
                                    schema = @Schema(implementation = SeriesProblem.class))),
                    @ApiResponse(responseCode = "401", description = UNAUTHORIZED,
                            content = @Content(mediaType = PROBLEM,
                                    schema = @Schema(implementation = SeriesProblem.class))),
                    @ApiResponse(responseCode = "403", description = "Rolle STUDENT (aus der Datenbank)",
                            content = @Content(mediaType = PROBLEM,
                                    schema = @Schema(implementation = SeriesProblem.class))),
                    @ApiResponse(responseCode = "404", description = "Raum existiert nicht oder ist deaktiviert",
                            content = @Content(mediaType = PROBLEM,
                                    schema = @Schema(implementation = SeriesProblem.class)))})
    public BookingSeriesPreview preview(@Valid @RequestBody BookingSeriesRequest request,
            @Parameter(in = ParameterIn.HEADER, example = "building:1",
                    description = "Simulierter Standort wie bei POST /bookings; fehlt er, gilt remote")
            @RequestHeader(name = SimulatedLocation.HEADER, required = false) String location,
            @AuthenticationPrincipal Jwt jwt) {
        return seriesService.preview(userId(jwt), request, SimulatedLocation.parse(location));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Serie anlegen: bucht alle Termine, die jetzt frei sind",
            description = RULES + " Prüft alles neu und bucht genau die freien Termine (Status RESERVED, Tür-PIN je "
                    + "Termin bei DIGITAL), in einer Transaktion; die übrigen stehen mit Grund in skipped. Wie "
                    + "POST /bookings ohne Location-Header und ohne Zutritt (den gibt es je Termin unter "
                    + "GET /bookings/me).",
            responses = {
                    @ApiResponse(responseCode = "201", description = "Serie angelegt, mindestens ein Termin gebucht"),
                    @ApiResponse(responseCode = "400", description = BAD_REQUEST,
                            content = @Content(mediaType = PROBLEM,
                                    schema = @Schema(implementation = SeriesProblem.class))),
                    @ApiResponse(responseCode = "401", description = UNAUTHORIZED,
                            content = @Content(mediaType = PROBLEM,
                                    schema = @Schema(implementation = SeriesProblem.class))),
                    @ApiResponse(responseCode = "403", description = "Rolle STUDENT (aus der Datenbank)",
                            content = @Content(mediaType = PROBLEM,
                                    schema = @Schema(implementation = SeriesProblem.class))),
                    @ApiResponse(responseCode = "404", description = "Raum existiert nicht oder ist deaktiviert",
                            content = @Content(mediaType = PROBLEM,
                                    schema = @Schema(implementation = SeriesProblem.class))),
                    @ApiResponse(responseCode = "409", description = "code SERIES_NOTHING_FREE: kein Termin frei, "
                            + "nichts gebucht, keine Serie (occurrences nennt jeden Termin mit Grund); code ROOM_TAKEN "
                            + "nur, wenn trotz der Sperren eine andere Buchung dazwischenkam (nichts gespeichert)",
                            content = @Content(mediaType = "application/problem+json",
                                    schema = @Schema(implementation = SeriesConflictProblem.class)))})
    public BookingSeriesCreated create(@Valid @RequestBody BookingSeriesRequest request,
            @Parameter(in = ParameterIn.HEADER, example = "building:1",
                    description = "Simulierter Standort wie bei POST /bookings; fehlt er, gilt remote")
            @RequestHeader(name = SimulatedLocation.HEADER, required = false) String location,
            @AuthenticationPrincipal Jwt jwt) {
        return seriesService.create(userId(jwt), request, SimulatedLocation.parse(location));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Serie mit jedem Termin des Plans",
            description = "Gebuchte Termine mit Buchung und gespeichertem Status, übersprungene ohne Buchung; "
                    + "remaining = Termine, die jetzt aktiv sind. Für die buchende Person (in jeder Rolle) und die "
                    + "Verwaltung.",
            responses = {
                    @ApiResponse(responseCode = "200", description = "Serie"),
                    @ApiResponse(responseCode = "400", description = "id ist keine Zahl",
                            content = @Content(mediaType = PROBLEM,
                                    schema = @Schema(implementation = SeriesProblem.class))),
                    @ApiResponse(responseCode = "401", description = UNAUTHORIZED,
                            content = @Content(mediaType = PROBLEM,
                                    schema = @Schema(implementation = SeriesProblem.class))),
                    @ApiResponse(responseCode = "403", description = "Fremde Serie (nicht für die Verwaltung)",
                            content = @Content(mediaType = PROBLEM,
                                    schema = @Schema(implementation = SeriesProblem.class))),
                    @ApiResponse(responseCode = "404", description = "Serie existiert nicht",
                            content = @Content(mediaType = PROBLEM,
                                    schema = @Schema(implementation = SeriesProblem.class)))})
    public BookingSeriesResponse get(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
        return seriesService.get(id, userId(jwt));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Termine einer Serie stornieren: ab einem Termin oder alle",
            description = "Storniert jeden Termin, der jetzt aktiv ist (RESERVED mit laufender Check-in-Frist oder "
                    + "CHECKED_IN, vor dem Ende) und nicht vor from beginnt; ohne from alle aktiven, auch einen "
                    + "laufenden. Ist danach keiner mehr aktiv, ist die Serie CANCELLED. Nichts mehr zu stornieren: "
                    + "200 mit leerer Liste. Eigene Serien; die Verwaltung darf jede (die Person bekommt dann einen "
                    + "Hinweis). Einen einzelnen Termin storniert DELETE /bookings/{id}.",
            responses = {
                    @ApiResponse(responseCode = "200", description = "Stornierte Buchungen und die Serie danach"),
                    @ApiResponse(responseCode = "400", description = "id keine Zahl oder from unlesbar",
                            content = @Content(mediaType = PROBLEM,
                                    schema = @Schema(implementation = SeriesProblem.class))),
                    @ApiResponse(responseCode = "401", description = UNAUTHORIZED,
                            content = @Content(mediaType = PROBLEM,
                                    schema = @Schema(implementation = SeriesProblem.class))),
                    @ApiResponse(responseCode = "403", description = "Fremde Serie (nicht für die Verwaltung)",
                            content = @Content(mediaType = PROBLEM,
                                    schema = @Schema(implementation = SeriesProblem.class))),
                    @ApiResponse(responseCode = "404", description = "Serie existiert nicht",
                            content = @Content(mediaType = PROBLEM,
                                    schema = @Schema(implementation = SeriesProblem.class)))})
    public BookingSeriesCancelResponse cancel(@PathVariable Long id,
            @Parameter(description = "Nur Termine, die hier oder später beginnen (UTC); die App schickt den Beginn "
                    + "des gewählten Termins", example = "2026-11-17T09:00:00Z")
            @RequestParam(required = false) Instant from,
            @AuthenticationPrincipal Jwt jwt) {
        return seriesService.cancel(id, userId(jwt), from);
    }

    private static Long userId(Jwt jwt) {
        return Long.valueOf(jwt.getSubject());
    }
}
