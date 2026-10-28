package at.mci.meetingroombooking.booking;

import at.mci.meetingroombooking.config.SecretCipher;
import java.security.SecureRandom;
import org.springframework.stereotype.Component;

/**
 * Tür-PINs für Buchungen in DIGITAL-Räumen: {@value #LENGTH} Ziffern aus {@link SecureRandom}, führende Nullen
 * erlaubt, verschlüsselt gespeichert. Ein PIN muss nicht eindeutig sein: Das Türsystem prüft ihn nur gegen die
 * Buchung, die gerade im Raum läuft, und aktive Buchungen eines Raums überschneiden sich nie.
 */
@Component
public class DoorPins {

    public static final int LENGTH = 6;
    private static final int BOUND = 1_000_000;

    private final SecureRandom random = new SecureRandom();
    private final SecretCipher cipher;

    public DoorPins(SecretCipher cipher) {
        this.cipher = cipher;
    }

    /** Gibt der Buchung einen neuen, gültigen PIN. */
    public void assign(Booking booking) {
        booking.assignDoorPin(cipher.encrypt(next()));
    }

    String next() {
        return String.format("%0" + LENGTH + "d", random.nextInt(BOUND));
    }
}
