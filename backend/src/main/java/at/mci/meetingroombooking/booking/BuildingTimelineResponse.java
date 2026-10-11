package at.mci.meetingroombooking.booking;

import java.time.Instant;
import java.util.List;

/** Tages-Timeline aller Räume eines Gebäudes (Übersicht), Räume sortiert nach Stockwerk und Name. */
public record BuildingTimelineResponse(Long buildingId, String buildingName, Instant from, Instant to,
        List<RoomTimelineResponse> rooms) {
}
