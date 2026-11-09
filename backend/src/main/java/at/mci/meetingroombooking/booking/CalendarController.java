package at.mci.meetingroombooking.booking;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.nio.charset.StandardCharsets;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/**
 * Kalenderexport (INT-41): eine Buchung als {@code .ics} zum Importieren, alle eigenen als Abo über einen geheimen
 * Link und die Verwaltung dieses Links. Das Abo ({@code /bookings/me.ics}) ist in {@code SecurityConfig} ohne
 * Anmeldung erreichbar, weil Kalender-Apps kein Bearer-Token schicken können; es öffnet sich nur mit dem Schlüssel.
 * Die feste Adresse {@code me.ics} gewinnt gegen {@code {id}.ics}, das ohnehin nur Ziffern annimmt.
 */
@RestController
@RequestMapping("/api/v1")
@Tag(name = "Kalender")
public class CalendarController {

    static final MediaType TEXT_CALENDAR = new MediaType("text", "calendar", StandardCharsets.UTF_8);

    private final BookingCalendar bookingCalendar;
    private final CalendarFeedService feeds;

    public CalendarController(BookingCalendar bookingCalendar, CalendarFeedService feeds) {
        this.bookingCalendar = bookingCalendar;
        this.feeds = feeds;
    }

    @GetMapping("/bookings/{id:\\d+}.ics")
    @SecurityRequirement(name = "bearer")
    @Operation(summary = "Eine Buchung als iCalendar-Datei (Zum Kalender hinzufügen)",
            description = "Ein Termin (VEVENT) mit Raum, Ort, Zeit in Wiener Zeit (TZID Europe/Vienna mit VTIMEZONE), "
                    + "Zutrittshinweis ohne PIN und Boxcode, Check-in-Fenster und Link in die App. Für die buchende "
                    + "Person und Admins.",
            responses = {
                    @ApiResponse(responseCode = "200", description = "Datei (Content-Disposition: attachment)",
                            content = @Content(mediaType = "text/calendar")),
                    @ApiResponse(responseCode = "403", description = "Fremde Buchung (außer für Admins)"),
                    @ApiResponse(responseCode = "404", description = "Buchung existiert nicht")})
    public ResponseEntity<byte[]> single(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
        return calendarFile(bookingCalendar.single(id, Long.valueOf(jwt.getSubject())), true);
    }

    @GetMapping("/bookings/me.ics")
    @Operation(summary = "Kalender-Abo: alle eigenen Buchungen als iCalendar (ohne Anmeldung, mit Schlüssel im Link)",
            description = "Für Outlook, Google und Apple Kalender, die kein Bearer-Token schicken können. Enthält "
                    + "Buchungen, die vor höchstens calendar.feed-past-days Tagen geendet haben oder noch kommen; "
                    + "stornierte und freigegebene mit STATUS:CANCELLED. Den Link erstellt POST /me/calendar-feed.",
            responses = {
                    @ApiResponse(responseCode = "200", description = "Kalender", content = @Content(
                            mediaType = "text/calendar")),
                    @ApiResponse(responseCode = "404", description = "Link ungültig, ersetzt oder gelöscht")})
    public ResponseEntity<byte[]> feed(
            @Parameter(description = "Schlüssel aus dem Abo-Link (43 Zeichen)") @RequestParam String token) {
        Long userId = feeds.authenticate(token)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Dieser Kalender-Link gilt nicht mehr. Erstell in der App unter „Meine Buchungen“ einen neuen."));
        return calendarFile(bookingCalendar.feed(userId), false);
    }

    @GetMapping("/me/calendar-feed")
    @SecurityRequirement(name = "bearer")
    @Operation(summary = "Kalender-Abo der angemeldeten Person: gibt es einen Link, seit wann, zuletzt abgerufen")
    public CalendarFeedResponse feedStatus(@AuthenticationPrincipal Jwt jwt) {
        return feeds.status(Long.valueOf(jwt.getSubject()));
    }

    @PostMapping("/me/calendar-feed")
    @ResponseStatus(HttpStatus.CREATED)
    @SecurityRequirement(name = "bearer")
    @Operation(summary = "Link für das Kalender-Abo erstellen oder ersetzen",
            description = "Liefert die Abo-Adresse genau einmal; gespeichert ist nur ein Hash. Ein bestehender Link "
                    + "gilt danach sofort nicht mehr.",
            responses = @ApiResponse(responseCode = "201", description = "Neuer Link"))
    public CalendarFeedCreatedResponse createFeed(@AuthenticationPrincipal Jwt jwt) {
        return feeds.rotate(Long.valueOf(jwt.getSubject()));
    }

    @DeleteMapping("/me/calendar-feed")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @SecurityRequirement(name = "bearer")
    @Operation(summary = "Kalender-Abo beenden: der Link gilt sofort nicht mehr (auch ohne Abo 204)")
    public void deleteFeed(@AuthenticationPrincipal Jwt jwt) {
        feeds.revoke(Long.valueOf(jwt.getSubject()));
    }

    /**
     * Antwort mit {@code text/calendar; charset=utf-8}. Der Typ steht fest im Kopf, deshalb prüft Spring den
     * {@code Accept}-Kopf dafür nicht (Kalender-Apps schicken teils nur {@code text/calendar} oder gar nichts).
     * Personenbezogen: nicht zwischenspeichern.
     */
    private static ResponseEntity<byte[]> calendarFile(BookingCalendar.CalendarFile file, boolean attachment) {
        ContentDisposition disposition = (attachment ? ContentDisposition.attachment() : ContentDisposition.inline())
                .filename(file.filename())
                .build();
        return ResponseEntity.ok()
                .contentType(TEXT_CALENDAR)
                .cacheControl(CacheControl.noStore().cachePrivate())
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString())
                .body(file.content());
    }
}
