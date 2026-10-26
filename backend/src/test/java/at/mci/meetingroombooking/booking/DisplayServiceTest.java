package at.mci.meetingroombooking.booking;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import at.mci.meetingroombooking.booking.DisplayRoomResponse.DisplayBooking;
import at.mci.meetingroombooking.booking.RoomTimelineResponse.OpeningWindow;
import at.mci.meetingroombooking.booking.RoomTimelineResponse.TimelineBooking;
import at.mci.meetingroombooking.facility.AccessType;
import at.mci.meetingroombooking.facility.DisplayType;
import at.mci.meetingroombooking.facility.NextBooking;
import at.mci.meetingroombooking.facility.RoomResponse;
import at.mci.meetingroombooking.facility.RoomService;
import at.mci.meetingroombooking.roomstate.RoomState;
import java.lang.reflect.RecordComponent;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;

/**
 * Türanzeige (INT-43): wie {@link DisplayService#assemble} die Antwort aus Raum und Timeline zusammensetzt.
 * Läuft ohne Datenbank und ohne Docker; den Weg über HTTP und die Datenbank prüft {@code DisplayIntegrationTest}.
 */
class DisplayServiceTest {

    private static final ZoneId VIENNA = ZoneId.of("Europe/Vienna");
    /** Montag, 19. Oktober 2026 */
    private static final LocalDate MONDAY = LocalDate.of(2026, 10, 19);
    private static final LocalDate TUESDAY = MONDAY.plusDays(1);

    private static Instant at(LocalDate day, int hour, int minute) {
        return day.atTime(hour, minute).atZone(VIENNA).toInstant();
    }

    private static RoomResponse room(RoomState status, NextBooking next) {
        return new RoomResponse(11L, "I-1.04 Meeting", 1L, "MCI I", 101L, 1, "1. Obergeschoss", 8, 1,
                DisplayType.SCREEN, true, true, null, true, 4, AccessType.KEYBOX, true,
                "Schlüsselbox neben der Tür", null, true, List.of(), List.of(), status, null, next);
    }

    private static OpeningWindow open(LocalDate day, int fromHour, int toHour) {
        return new OpeningWindow(day, at(day, fromHour, 0), at(day, toHour, 0));
    }

    private static TimelineBooking booking(LocalDate day, int fromHour, int fromMinute, int toHour, int toMinute,
            BookingStatus status) {
        return new TimelineBooking(null, at(day, fromHour, fromMinute), at(day, toHour, toMinute), status, false);
    }

    /** Timeline für die Woche ab Montag, wie {@code TimelineService} sie liefert (fremde Buchungen ohne ID). */
    private static RoomTimelineResponse ahead(List<OpeningWindow> hours, TimelineBooking... bookings) {
        return new RoomTimelineResponse(11L, "I-1.04 Meeting", at(MONDAY, 0, 0), at(MONDAY.plusDays(7), 0, 0),
                hours, List.of(bookings));
    }

    @Test
    void occupiedRoomShowsRunningBookingTodayAndNextOpening() {
        RoomTimelineResponse timeline = ahead(List.of(open(MONDAY, 7, 22), open(TUESDAY, 7, 22)),
                booking(MONDAY, 8, 0, 9, 0, BookingStatus.COMPLETED),
                booking(MONDAY, 10, 0, 11, 30, BookingStatus.CHECKED_IN),
                booking(MONDAY, 13, 0, 14, 0, BookingStatus.RESERVED),
                booking(TUESDAY, 9, 0, 10, 0, BookingStatus.RESERVED));
        NextBooking next = new NextBooking(at(MONDAY, 13, 0), at(MONDAY, 14, 0));
        Instant now = at(MONDAY, 10, 42);

        // Eine Frist gibt es nur bei „reserviert“; bei „belegt“ fällt sie weg, auch wenn eine übergeben wird
        DisplayRoomResponse body = DisplayService.assemble(room(RoomState.OCCUPIED, next), timeline,
                at(MONDAY, 10, 5), now);

        assertThat(body.roomId()).isEqualTo(11L);
        assertThat(body.roomName()).isEqualTo("I-1.04 Meeting");
        assertThat(body.buildingName()).isEqualTo("MCI I");
        assertThat(body.floorName()).isEqualTo("1. Obergeschoss");
        assertThat(body.status()).isEqualTo(RoomState.OCCUPIED);
        assertThat(body.currentStart()).isEqualTo(at(MONDAY, 10, 0));
        assertThat(body.currentEnd()).isEqualTo(at(MONDAY, 11, 30));
        assertThat(body.checkinDeadline()).isNull();
        assertThat(body.nextStart()).isEqualTo(at(MONDAY, 13, 0));
        assertThat(body.nextEnd()).isEqualTo(at(MONDAY, 14, 0));
        assertThat(body.openToday()).isEqualTo(open(MONDAY, 7, 22));
        // Heute hat schon geöffnet: die nächste Öffnung ist morgen früh
        assertThat(body.nextOpening()).isEqualTo(at(TUESDAY, 7, 0));
        assertThat(body.todayBookings()).containsExactly(
                new DisplayBooking(at(MONDAY, 8, 0), at(MONDAY, 9, 0), BookingStatus.COMPLETED),
                new DisplayBooking(at(MONDAY, 10, 0), at(MONDAY, 11, 30), BookingStatus.CHECKED_IN),
                new DisplayBooking(at(MONDAY, 13, 0), at(MONDAY, 14, 0), BookingStatus.RESERVED));
        assertThat(body.generatedAt()).isEqualTo(now);
    }

    @Test
    void reservedRoomShowsRunningReservationWithCheckinDeadline() {
        RoomTimelineResponse timeline = ahead(List.of(open(MONDAY, 7, 22)),
                booking(MONDAY, 10, 0, 11, 0, BookingStatus.RESERVED));

        DisplayRoomResponse body = DisplayService.assemble(room(RoomState.RESERVED, null), timeline,
                at(MONDAY, 10, 5), at(MONDAY, 10, 2));

        assertThat(body.currentStart()).isEqualTo(at(MONDAY, 10, 0));
        assertThat(body.currentEnd()).isEqualTo(at(MONDAY, 11, 0));
        assertThat(body.checkinDeadline()).isEqualTo(at(MONDAY, 10, 5));
        assertThat(body.nextStart()).isNull();
        assertThat(body.nextEnd()).isNull();
    }

    @Test
    void freeRoomHasNoRunningBookingEvenWhenOneEndsRightNow() {
        // Die Buchung endet um 11:30; um 11:30 gilt der Raum als frei (Ende exklusiv)
        RoomTimelineResponse timeline = ahead(List.of(open(MONDAY, 7, 22)),
                booking(MONDAY, 10, 0, 11, 30, BookingStatus.CHECKED_IN));

        DisplayRoomResponse body = DisplayService.assemble(room(RoomState.FREE, null), timeline,
                at(MONDAY, 10, 5), at(MONDAY, 11, 30));

        assertThat(body.status()).isEqualTo(RoomState.FREE);
        assertThat(body.currentStart()).isNull();
        assertThat(body.currentEnd()).isNull();
        assertThat(body.checkinDeadline()).isNull();
        assertThat(body.todayBookings()).hasSize(1);
    }

    @Test
    void closedTodayHasNoOpeningAndNamesTheNextOpeningDay() {
        // Samstag: heute geschlossen, Sonntag auch, Montag wieder offen
        LocalDate saturday = MONDAY.minusDays(2);
        RoomTimelineResponse timeline = new RoomTimelineResponse(11L, "I-1.04 Meeting", at(saturday, 0, 0),
                at(saturday.plusDays(7), 0, 0), List.of(open(MONDAY, 7, 22), open(TUESDAY, 7, 22)), List.of());

        DisplayRoomResponse body = DisplayService.assemble(room(RoomState.FREE, null), timeline, null,
                at(saturday, 12, 0));

        assertThat(body.openToday()).isNull();
        assertThat(body.nextOpening()).isEqualTo(at(MONDAY, 7, 0));
        assertThat(body.todayBookings()).isEmpty();
    }

    @Test
    void beforeOpeningTheNextOpeningIsToday() {
        RoomTimelineResponse timeline = ahead(List.of(open(MONDAY, 7, 22), open(TUESDAY, 7, 22)));

        DisplayRoomResponse body = DisplayService.assemble(room(RoomState.FREE, null), timeline, null,
                at(MONDAY, 6, 15));

        assertThat(body.openToday()).isEqualTo(open(MONDAY, 7, 22));
        assertThat(body.nextOpening()).isEqualTo(at(MONDAY, 7, 0));
    }

    @Test
    void bookingOverMidnightCountsForToday() {
        LocalDate sunday = MONDAY.minusDays(1);
        RoomTimelineResponse timeline = ahead(List.of(open(MONDAY, 0, 23)),
                new TimelineBooking(null, at(sunday, 23, 0), at(MONDAY, 1, 0), BookingStatus.CHECKED_IN, false));

        DisplayRoomResponse body = DisplayService.assemble(room(RoomState.OCCUPIED, null), timeline, null,
                at(MONDAY, 0, 30));

        assertThat(body.todayBookings()).extracting(DisplayBooking::start).containsExactly(at(sunday, 23, 0));
        assertThat(body.currentEnd()).isEqualTo(at(MONDAY, 1, 0));
    }

    /** Die Antwort ist öffentlich: sie darf nur diese Felder haben, keines davon mit Personenbezug. */
    @Test
    void responseCarriesNoPersonalDataFields() {
        assertThat(componentNames(DisplayRoomResponse.class)).containsExactly("roomId", "roomName", "buildingName",
                "floorName", "status", "currentStart", "currentEnd", "checkinDeadline", "nextStart", "nextEnd",
                "openToday", "nextOpening", "todayBookings", "generatedAt");
        assertThat(componentNames(DisplayBooking.class)).containsExactly("start", "end", "status");
        assertThat(componentNames(OpeningWindow.class)).containsExactly("date", "open", "close");
    }

    @Test
    void forRoomComputesStatusTimelineAndDeadlineAtOneInstant() {
        // Bug INT-64: Status, Timeline und Frist kamen aus drei eigenen Instant.now()
        Instant now = at(MONDAY, 10, 32);
        RoomService roomService = mock(RoomService.class);
        TimelineService timelineService = mock(TimelineService.class);
        BookingRepository bookingRepository = mock(BookingRepository.class);
        when(roomService.getVisible(11L, false, now))
                .thenReturn(room(RoomState.RESERVED, new NextBooking(at(MONDAY, 10, 30), at(MONDAY, 11, 30))));
        when(timelineService.roomTimeline(eq(11L), eq(MONDAY), eq(DisplayService.AHEAD_DAYS), isNull(),
                eq(false), eq(now)))
                .thenReturn(Optional.of(ahead(List.of(open(MONDAY, 7, 22)),
                        booking(MONDAY, 10, 30, 11, 30, BookingStatus.RESERVED))));
        when(bookingRepository.findRunningCheckinDeadlines(11L, BookingStatus.RESERVED, now))
                .thenReturn(List.of(at(MONDAY, 10, 35)));

        DisplayRoomResponse body = new DisplayService(roomService, timelineService, bookingRepository,
                Clock.fixed(now, VIENNA)).forRoom(11L);

        verify(roomService).getVisible(11L, false, now);
        verify(timelineService).roomTimeline(any(), any(), anyInt(), isNull(), anyBoolean(), eq(now));
        verify(bookingRepository).findRunningCheckinDeadlines(11L, BookingStatus.RESERVED, now);
        assertThat(body.generatedAt()).isEqualTo(now);
        assertThat(body.currentEnd()).isEqualTo(at(MONDAY, 11, 30));
        assertThat(body.checkinDeadline()).isEqualTo(at(MONDAY, 10, 35));
    }

    private static List<String> componentNames(Class<? extends Record> type) {
        return Arrays.stream(type.getRecordComponents()).map(RecordComponent::getName).toList();
    }
}
