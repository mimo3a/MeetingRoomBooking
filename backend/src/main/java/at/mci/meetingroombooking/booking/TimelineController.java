package at.mci.meetingroombooking.booking;

import at.mci.meetingroombooking.identity.AuthService;
import at.mci.meetingroombooking.identity.Role;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.time.LocalDate;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1")
@Tag(name = "Timeline")
public class TimelineController {

    private final TimelineService timelineService;

    public TimelineController(TimelineService timelineService) {
        this.timelineService = timelineService;
    }

    @GetMapping("/rooms/{id}/timeline")
    @Operation(summary = "Öffnungszeiten und Buchungen eines Raums für einen Tag oder eine Woche (Zeiten in UTC)",
            security = @SecurityRequirement(name = "bearer"))
    public RoomTimelineResponse roomTimeline(@PathVariable Long id,
            @Parameter(description = "Erster Tag (Kalendertag in Europe/Vienna), z. B. 2026-10-19")
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @Parameter(description = "1 = Tag, 7 = Woche")
            @RequestParam(defaultValue = "1") int days,
            @AuthenticationPrincipal Jwt jwt) {
        if (days != 1 && days != 7) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "days muss 1 oder 7 sein.");
        }
        return timelineService.roomTimeline(id, date, days, userId(jwt), isStudent(jwt))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Raum nicht gefunden."));
    }

    @GetMapping("/buildings/{id}/timeline")
    @Operation(summary = "Tages-Timeline aller Räume eines Gebäudes für die Übersicht (Zeiten in UTC)",
            security = @SecurityRequirement(name = "bearer"))
    public BuildingTimelineResponse buildingTimeline(@PathVariable Long id,
            @Parameter(description = "Kalendertag in Europe/Vienna, z. B. 2026-10-19")
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @AuthenticationPrincipal Jwt jwt) {
        return timelineService.buildingTimeline(id, date, userId(jwt), isStudent(jwt))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Gebäude nicht gefunden."));
    }

    private static Long userId(Jwt jwt) {
        return Long.valueOf(jwt.getSubject());
    }

    private static boolean isStudent(Jwt jwt) {
        return Role.STUDENT.name().equals(jwt.getClaimAsString(AuthService.ROLE_CLAIM));
    }
}
