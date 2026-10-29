package at.mci.meetingroombooking.analytics;

import at.mci.meetingroombooking.analytics.StatsRepository.BucketRow;
import at.mci.meetingroombooking.analytics.StatsRepository.CellRow;
import at.mci.meetingroombooking.analytics.StatsRepository.RoomRow;
import at.mci.meetingroombooking.analytics.StatsResponse.Bucket;
import at.mci.meetingroombooking.analytics.StatsResponse.HeatmapCell;
import at.mci.meetingroombooking.analytics.StatsResponse.RoomStats;
import at.mci.meetingroombooking.analytics.StatsResponse.Summary;
import at.mci.meetingroombooking.config.InvalidFieldException;
import at.mci.meetingroombooking.facility.Building;
import at.mci.meetingroombooking.facility.BuildingRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/**
 * Statistik für Admins (INT-39). Der Zeitraum sind Kalendertage in Europe/Vienna, {@code to} inklusive; er wird bei
 * „jetzt“ abgeschnitten, weil die Statistik rückblickend ist (künftige Buchungen und Öffnungszeiten zählen nicht).
 */
@Service
public class StatsService {

    static final ZoneId MCI_ZONE = ZoneId.of("Europe/Vienna");
    static final int DEFAULT_DAYS = 30;
    static final int MAX_DAYS = 366;
    static final int TOP_SIZE = 5;

    private static final double SECONDS_PER_HOUR = 3600;

    private final StatsRepository repository;
    private final BuildingRepository buildings;
    private final Clock clock;

    public StatsService(StatsRepository repository, BuildingRepository buildings, Clock clock) {
        this.repository = repository;
        this.buildings = buildings;
        this.clock = clock;
    }

    /**
     * @param fromDate erster Tag, Standard: {@value #DEFAULT_DAYS} Tage bis {@code toDate}
     * @param toDate letzter Tag inklusive, Standard: heute
     * @param granularity {@code day}, {@code week} oder {@code month}
     * @param buildingId optional; unbekannt → 404
     */
    @Transactional(readOnly = true)
    public StatsResponse stats(LocalDate fromDate, LocalDate toDate, String granularity, Long buildingId) {
        Granularity unit = Granularity.parse(granularity);
        Instant now = clock.instant();
        LocalDate today = LocalDate.ofInstant(now, MCI_ZONE);
        LocalDate to = toDate != null ? toDate : today;
        LocalDate from = fromDate != null ? fromDate : to.minusDays(DEFAULT_DAYS - 1L);
        if (to.isBefore(from)) {
            throw new InvalidFieldException("to", "to darf nicht vor from liegen.");
        }
        if (from.isAfter(today)) {
            throw new InvalidFieldException("from", "from darf nicht in der Zukunft liegen.");
        }
        if (ChronoUnit.DAYS.between(from, to) + 1 > MAX_DAYS) {
            throw new InvalidFieldException("to", "Der Zeitraum darf höchstens " + MAX_DAYS + " Tage umfassen.");
        }
        String buildingName = null;
        if (buildingId != null) {
            buildingName = buildings.findById(buildingId).map(Building::getName)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                            "Gebäude " + buildingId + " existiert nicht."));
        }

        Instant start = from.atStartOfDay(MCI_ZONE).toInstant();
        Instant end = min(to.plusDays(1).atStartOfDay(MCI_ZONE).toInstant(), now);
        // letzter Tag mit Daten; vor from, wenn der Zeitraum leer ist (from = heute, genau Mitternacht)
        LocalDate lastDay = end.isAfter(start) ? LocalDate.ofInstant(end.minusNanos(1), MCI_ZONE) : from.minusDays(1);

        List<RoomRow> roomRows = repository.rooms(start, end, now, buildingId);
        List<RoomStats> rooms = roomRows.stream().map(StatsService::toRoomStats).toList();
        List<RoomStats> ranked = rooms.stream().filter(room -> room.utilizationPercent() != null).toList();
        Comparator<RoomStats> byUtilization = Comparator.comparing(RoomStats::utilizationPercent)
                .thenComparing(RoomStats::bookedHours);
        List<RoomStats> top = ranked.stream()
                .sorted(byUtilization.reversed().thenComparing(RoomStats::roomName).thenComparing(RoomStats::roomId))
                .limit(TOP_SIZE)
                .toList();
        List<RoomStats> flop = ranked.stream()
                .sorted(byUtilization.thenComparing(RoomStats::roomName).thenComparing(RoomStats::roomId))
                .limit(TOP_SIZE)
                .toList();

        return new StatsResponse(from, to, start, end, unit, buildingId, buildingName,
                summary(roomRows),
                rooms, top, flop,
                series(repository.series(start, end, now, buildingId, unit), unit, from, lastDay),
                heatmap(repository.heatmap(start, end, now, buildingId), from, lastDay));
    }

    private static RoomStats toRoomStats(RoomRow row) {
        return new RoomStats(row.roomId(), row.roomName(), row.buildingId(), row.buildingName(), row.seats(),
                row.active(), hours(row.openSeconds()), hours(row.occupiedSeconds()),
                percent(row.occupiedSeconds(), row.openSeconds()), percent(row.bookedOpenSeconds(), row.openSeconds()),
                row.bookings(), hours(row.bookedSeconds()), row.noShows(), row.decided(),
                percent(row.noShows(), row.decided()));
    }

    private static Summary summary(List<RoomRow> rows) {
        double open = 0;
        double occupied = 0;
        double bookedOpen = 0;
        double booked = 0;
        long bookings = 0;
        long noShows = 0;
        long decided = 0;
        for (RoomRow row : rows) {
            open += row.openSeconds();
            occupied += row.occupiedSeconds();
            bookedOpen += row.bookedOpenSeconds();
            booked += row.bookedSeconds();
            bookings += row.bookings();
            noShows += row.noShows();
            decided += row.decided();
        }
        Double averageMinutes = bookings == 0 ? null : round(booked / bookings / 60, 1);
        return new Summary(rows.size(), bookings, hours(booked), averageMinutes, noShows, decided,
                percent(noShows, decided), hours(open), hours(occupied), percent(occupied, open),
                percent(bookedOpen, open));
    }

    /** Alle Zeiteinheiten von der ersten (die {@code from} enthält) bis zur letzten mit Daten, auch leere. */
    private static List<Bucket> series(List<BucketRow> rows, Granularity unit, LocalDate from, LocalDate lastDay) {
        Map<LocalDate, BucketRow> byStart = new HashMap<>();
        rows.forEach(row -> byStart.put(row.start(), row));
        List<Bucket> buckets = new ArrayList<>();
        for (LocalDate start = unit.startOf(from); !start.isAfter(lastDay); start = unit.next(start)) {
            BucketRow row = byStart.get(start);
            buckets.add(row == null ? new Bucket(start, 0, 0)
                    : new Bucket(start, row.bookings(), hours(row.bookedSeconds())));
        }
        return buckets;
    }

    /**
     * 7 × 24 Zellen. Durchschnitt = belegte Sekunden / (Anzahl dieses Wochentags im Zeitraum × 1 h); heute zählt
     * als ganzer Tag.
     */
    private static List<HeatmapCell> heatmap(List<CellRow> rows, LocalDate from, LocalDate lastDay) {
        int[] weekdayCount = new int[8];
        for (LocalDate day = from; !day.isAfter(lastDay); day = day.plusDays(1)) {
            weekdayCount[day.getDayOfWeek().getValue()]++;
        }
        double[][] seconds = new double[8][24];
        rows.forEach(row -> seconds[row.weekday()][row.hour()] += row.occupiedSeconds());
        List<HeatmapCell> cells = new ArrayList<>(7 * 24);
        for (int weekday = 1; weekday <= 7; weekday++) {
            for (int hour = 0; hour < 24; hour++) {
                double value = seconds[weekday][hour];
                int occurrences = weekdayCount[weekday];
                double average = occurrences == 0 ? 0 : round(value / (occurrences * SECONDS_PER_HOUR), 2);
                cells.add(new HeatmapCell(weekday, hour, hours(value), average));
            }
        }
        return cells;
    }

    private static Instant min(Instant a, Instant b) {
        return a.isBefore(b) ? a : b;
    }

    private static double hours(double seconds) {
        return round(seconds / SECONDS_PER_HOUR, 2);
    }

    private static Double percent(double part, double whole) {
        return whole <= 0 ? null : round(part * 100 / whole, 1);
    }

    private static double round(double value, int scale) {
        return BigDecimal.valueOf(value).setScale(scale, RoundingMode.HALF_UP).doubleValue();
    }
}
