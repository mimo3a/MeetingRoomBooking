package at.mci.meetingroombooking.analytics;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Statistik und CSV-Export, nur ADMIN ({@code /api/v1/admin/**}, SecurityConfig). */
@RestController
@RequestMapping("/api/v1/admin/stats")
@Tag(name = "Admin: Statistik")
@SecurityRequirement(name = "bearer")
public class StatsController {

    static final MediaType TEXT_CSV = new MediaType("text", "csv", StandardCharsets.UTF_8);

    private final StatsService statsService;

    public StatsController(StatsService statsService) {
        this.statsService = statsService;
    }

    @GetMapping
    @Operation(summary = "Auslastung, Buchungen pro Zeiteinheit, Stoßzeiten, Ghost-Rate, Top/Flop (nur aggregiert)",
            description = "Zeitraum in Kalendertagen (Europe/Vienna), to inklusive, höchstens 366 Tage, endet "
                    + "spätestens jetzt. Auslastung = belegte Zeit (Status-Events) in % der Öffnungszeit. "
                    + "Stornierte Buchungen zählen nicht; Ghost-Rate = No-Shows / entschiedene Buchungen.",
            responses = {
                    @ApiResponse(responseCode = "200", description = "Statistik"),
                    @ApiResponse(responseCode = "400", description = "Ungültige Parameter, Details in errors"),
                    @ApiResponse(responseCode = "404", description = "Gebäude existiert nicht")})
    public StatsResponse stats(
            @Parameter(description = "Erster Tag, Standard: 30 Tage bis to, z. B. 2026-10-01")
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @Parameter(description = "Letzter Tag inklusive, Standard: heute")
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @Parameter(description = "day, week oder month") @RequestParam(defaultValue = "day") String granularity,
            @Parameter(description = "Gebäude-ID, sonst alle Gebäude") @RequestParam(required = false) Long building) {
        return statsService.stats(from, to, granularity, building);
    }

    // ohne produces: Fehler kommen sonst nicht als Problem Details, sondern als 406
    @GetMapping("/export.csv")
    @Operation(summary = "Dieselbe Statistik als CSV für Excel (Trennzeichen ;, Dezimalkomma, UTF-8 mit BOM)",
            description = "Parameter wie GET /api/v1/admin/stats. Abschnitte untereinander: Kennzahlen, Räume, "
                    + "Top 5, Flop 5, Zeitreihe, Stoßzeiten.",
            responses = {
                    @ApiResponse(responseCode = "200", description = "CSV-Datei",
                            content = @Content(mediaType = "text/csv")),
                    @ApiResponse(responseCode = "400", description = "Ungültige Parameter, Details in errors"),
                    @ApiResponse(responseCode = "404", description = "Gebäude existiert nicht")})
    public ResponseEntity<byte[]> export(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(defaultValue = "day") String granularity,
            @RequestParam(required = false) Long building) {
        StatsResponse stats = statsService.stats(from, to, granularity, building);
        String filename = "statistik_%s_%s.csv".formatted(stats.fromDate(), stats.toDate());
        return ResponseEntity.ok()
                .contentType(TEXT_CSV)
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment().filename(filename).build().toString())
                .body(StatsCsv.write(stats).getBytes(StandardCharsets.UTF_8));
    }
}
