package at.mci.meetingroombooking.booking;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import at.mci.meetingroombooking.config.InvalidFieldException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** Header {@code X-Simulated-Location} (INT-29): erlaubte Werte, Fehler und Rückfall auf das Body-Feld. */
class SimulatedLocationTest {

    @Test
    void missingHeaderMeansNotInTheMciNetwork() {
        // Die App nimmt nie an, dass jemand vor Ort ist (Entscheidung 21.10.2026)
        assertThat(SimulatedLocation.parse(null)).isEqualTo(SimulatedLocation.REMOTE);
        assertThat(SimulatedLocation.parse(null).isRemote()).isTrue();
    }

    @Test
    void readsRemoteAndBuilding() {
        assertThat(SimulatedLocation.parse("remote")).isEqualTo(SimulatedLocation.REMOTE);
        assertThat(SimulatedLocation.parse("building:4")).isEqualTo(SimulatedLocation.inBuilding(4));
        assertThat(SimulatedLocation.parse("building:123456789012345678").buildingId())
                .isEqualTo(123456789012345678L);
        // Leerraum am Rand kann ein Proxy mitbringen; er zählt nicht
        assertThat(SimulatedLocation.parse(" building:4 ")).isEqualTo(SimulatedLocation.inBuilding(4));
    }

    @ParameterizedTest
    @ValueSource(strings = {"", " ", "Remote", "REMOTE", "building", "building:", "building:0", "building:-1",
            "building:01", "building:1x", "building: 1", "Building:1", "gebaeude:1", "1", "building:1,remote",
            "building:1234567890123456789"})
    void rejectsEverythingElseWithAClearMessageAtTheHeader(String value) {
        assertThatThrownBy(() -> SimulatedLocation.parse(value))
                .isInstanceOfSatisfying(InvalidFieldException.class, error -> {
                    assertThat(error.getField()).isEqualTo("X-Simulated-Location");
                    assertThat(error.getMessage()).contains("„remote“").contains("„building:<ID>“");
                });
    }

    @Test
    void headerTakesPrecedenceOverTheDeprecatedBodyField() {
        assertThat(SimulatedLocation.resolve("remote", 4L)).isEqualTo(SimulatedLocation.REMOTE);
        assertThat(SimulatedLocation.resolve("building:1", 4L)).isEqualTo(SimulatedLocation.inBuilding(1));
        // Ohne Header zählt das Feld (Rückfall für ältere Aufrufer), ohne beides „nicht im MCI-Netz“
        assertThat(SimulatedLocation.resolve(null, 4L)).isEqualTo(SimulatedLocation.inBuilding(4));
        assertThat(SimulatedLocation.resolve(null, null)).isEqualTo(SimulatedLocation.REMOTE);
        // Ein ungültiger Header fällt nicht still auf das Feld zurück
        assertThatThrownBy(() -> SimulatedLocation.resolve("irgendwo", 4L)).isInstanceOf(InvalidFieldException.class);
    }

    @Test
    void onlyTheBuildingItselfCounts() {
        SimulatedLocation inFirst = SimulatedLocation.inBuilding(1);
        assertThat(inFirst.isIn(1L)).isTrue();
        assertThat(inFirst.isIn(2L)).isFalse();
        assertThat(inFirst.isIn(null)).isFalse();
        assertThat(SimulatedLocation.REMOTE.isIn(1L)).isFalse();
        assertThat(SimulatedLocation.REMOTE.isIn(null)).isFalse();
    }
}
