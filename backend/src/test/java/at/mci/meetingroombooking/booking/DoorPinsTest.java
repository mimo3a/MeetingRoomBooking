package at.mci.meetingroombooking.booking;

import static org.assertj.core.api.Assertions.assertThat;

import at.mci.meetingroombooking.config.AesGcmSecretCipher;
import at.mci.meetingroombooking.config.SecretCipher;
import java.time.Instant;
import java.util.HashSet;
import java.util.Set;
import org.junit.jupiter.api.Test;

/** INT-35: Tür-PIN aus SecureRandom, 6 Ziffern, verschlüsselt an der Buchung. */
class DoorPinsTest {

    private final SecretCipher cipher = new AesGcmSecretCipher(new byte[AesGcmSecretCipher.KEY_BYTES]);
    private final DoorPins doorPins = new DoorPins(cipher);

    @Test
    void pinHasSixDigitsIncludingLeadingZeros() {
        Set<String> seen = new HashSet<>();
        for (int i = 0; i < 2_000; i++) {
            String pin = doorPins.next();
            assertThat(pin).matches("\\d{6}");
            seen.add(pin);
        }
        // zufällig: bei 2000 Ziehungen aus einer Million fast keine Wiederholungen
        assertThat(seen).hasSizeGreaterThan(1_950);
    }

    @Test
    void assignStoresEncryptedValidPin() {
        Booking booking = new Booking(null, null, Instant.EPOCH, Instant.EPOCH.plusSeconds(3600),
                Instant.EPOCH.plusSeconds(300));

        doorPins.assign(booking);

        assertThat(booking.isDoorPinValid()).isTrue();
        assertThat(booking.getDoorPinEncrypted()).startsWith("v1:");
        assertThat(cipher.decrypt(booking.getDoorPinEncrypted())).matches("\\d{6}");
    }

    @Test
    void endedStatusInvalidatesPin() {
        for (BookingStatus status : BookingStatus.values()) {
            Booking booking = new Booking(null, null, Instant.EPOCH, Instant.EPOCH.plusSeconds(3600),
                    Instant.EPOCH.plusSeconds(300));
            doorPins.assign(booking);

            booking.setStatus(status);

            boolean active = status == BookingStatus.RESERVED || status == BookingStatus.CHECKED_IN;
            assertThat(booking.isDoorPinValid()).as(status.name()).isEqualTo(active);
        }
    }
}
