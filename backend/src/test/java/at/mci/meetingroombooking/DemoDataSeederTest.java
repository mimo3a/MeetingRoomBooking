package at.mci.meetingroombooking;

import static org.assertj.core.api.Assertions.assertThat;

import at.mci.meetingroombooking.booking.BookingRepository;
import at.mci.meetingroombooking.booking.BookingStatus;
import at.mci.meetingroombooking.config.DemoDataSeeder;
import at.mci.meetingroombooking.config.SecretCipher;
import at.mci.meetingroombooking.facility.AccessType;
import at.mci.meetingroombooking.facility.BuildingRepository;
import at.mci.meetingroombooking.facility.Room;
import at.mci.meetingroombooking.facility.RoomRepository;
import at.mci.meetingroombooking.facility.TagRepository;
import at.mci.meetingroombooking.identity.Role;
import at.mci.meetingroombooking.identity.User;
import at.mci.meetingroombooking.identity.UserRepository;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.DefaultApplicationArguments;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;

@SpringBootTest
@ActiveProfiles("dev")
@Import(TestcontainersConfiguration.class)
class DemoDataSeederTest {

    @Autowired DemoDataSeeder seeder;
    @Autowired BuildingRepository buildings;
    @Autowired RoomRepository rooms;
    @Autowired TagRepository tags;
    @Autowired UserRepository users;
    @Autowired BookingRepository bookings;
    @Autowired PasswordEncoder passwordEncoder;
    @Autowired SecretCipher cipher;
    @Autowired JdbcTemplate jdbc;

    @Test
    void seedsBuildingsRoomsTagsUsersAndBookings() {
        assertThat(buildings.findAll()).extracting(b -> b.getName())
                .containsExactlyInAnyOrder("MCI I", "MCI II", "MCI III", "MCI IV");
        assertThat(rooms.count()).isEqualTo(15);
        assertThat(rooms.findAll()).extracting(Room::getAccessType)
                .contains(AccessType.DIGITAL, AccessType.KEYBOX, AccessType.OPEN);
        assertThat(tags.findAll()).extracting(t -> t.getName())
                .containsExactlyInAnyOrder("Beamer", "Whiteboard", "Videokonferenz");

        List<User> all = users.findAll();
        assertThat(all).filteredOn(u -> u.getRole() == Role.ADMIN).hasSize(1);
        assertThat(all).filteredOn(u -> u.getRole() == Role.USER).hasSize(2);
        assertThat(all).filteredOn(u -> u.getRole() == Role.STUDENT).hasSize(2);
        assertThat(all).allSatisfy(u ->
                assertThat(passwordEncoder.matches(DemoDataSeeder.DEMO_PASSWORD, u.getPasswordHash())).isTrue());

        Instant now = Instant.now();
        assertThat(bookings.findAll()).anySatisfy(b -> assertThat(b.getEnd()).isBefore(now));
        assertThat(bookings.findAll()).anySatisfy(b -> {
            assertThat(b.getStart()).isAfter(now);
            assertThat(b.getStatus()).isEqualTo(BookingStatus.RESERVED);
        });
    }

    @Test
    void keyboxRoomsHaveEncryptedExampleCodesAndDigitalReservationsHaveDoorPins() {
        assertThat(rooms.findAll()).filteredOn(r -> r.getAccessType() == AccessType.KEYBOX).hasSize(4)
                .allSatisfy(r -> {
                    assertThat(r.getKeyboxPinEncrypted()).startsWith("v1:");
                    assertThat(cipher.decrypt(r.getKeyboxPinEncrypted()))
                            .isEqualTo(DemoDataSeeder.KEYBOX_CODES.get(r.getName()))
                            .matches("\\d{4}");
                });
        assertThat(jdbc.queryForObject("""
                SELECT count(*) FROM booking b JOIN room r ON r.id = b.room_id
                WHERE r.access_type = 'DIGITAL' AND b.status = 'RESERVED' AND b.door_pin_valid
                """, Integer.class)).isPositive();
        assertThat(jdbc.queryForObject("""
                SELECT count(*) FROM booking b JOIN room r ON r.id = b.room_id
                WHERE r.access_type <> 'DIGITAL' AND b.door_pin_encrypted IS NOT NULL
                """, Integer.class)).isZero();
    }

    @Test
    void runningTheSeedAgainCreatesNoDuplicates() {
        long buildingsBefore = buildings.count();
        long roomsBefore = rooms.count();
        long usersBefore = users.count();
        long bookingsBefore = bookings.count();

        seeder.run(new DefaultApplicationArguments());

        assertThat(buildings.count()).isEqualTo(buildingsBefore);
        assertThat(rooms.count()).isEqualTo(roomsBefore);
        assertThat(users.count()).isEqualTo(usersBefore);
        assertThat(bookings.count()).isEqualTo(bookingsBefore);
    }
}
