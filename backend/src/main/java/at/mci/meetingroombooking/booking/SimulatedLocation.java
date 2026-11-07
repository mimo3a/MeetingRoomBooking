package at.mci.meetingroombooking.booking;

import at.mci.meetingroombooking.config.InvalidFieldException;
import java.util.Objects;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Standort für die Netzwerk-Regel, im Prototyp simuliert (INT-29, ADR-006): Das Gerät ist im MCI-Netz eines
 * Gebäudes ({@code buildingId}) oder nicht im MCI-Netz ({@link #REMOTE}).
 *
 * <p>Das Frontend schickt die Wahl aus dem Standort-Dialog als Header {@value #HEADER}: {@code building:<id>} oder
 * {@code remote}. Fehlt der Header, gilt „nicht im MCI-Netz“: Die App nimmt nie an, dass jemand vor Ort ist
 * (Entscheidung 21.10.2026, CLAUDE.md). Im echten Betrieb leitet das Backend den Standort aus der Anfrage ab
 * (IP-Bereiche des MCI-Intranets je Gebäude) und vertraut keinem Wert des Clients; diese Klasse ist dann der Ort,
 * an dem das Ergebnis dieser Ableitung steht.
 *
 * @param buildingId Gebäude, in dessen Netz das Gerät ist; {@code null} = nicht im MCI-Netz
 */
public record SimulatedLocation(Long buildingId) {

    /** Name des Headers, über den das Frontend die simulierte Wahl schickt. */
    public static final String HEADER = "X-Simulated-Location";

    /** Nicht im MCI-Netz: Es gilt {@code booking.min-lead-minutes-remote}. */
    public static final SimulatedLocation REMOTE = new SimulatedLocation(null);

    static final String REMOTE_VALUE = "remote";
    /** {@code building:} und eine positive ID ohne führende Null (höchstens 18 Ziffern, passt in {@code long}). */
    private static final Pattern BUILDING = Pattern.compile("building:([1-9][0-9]{0,17})");
    static final String INVALID_MESSAGE =
            "Der Standort muss „remote“ (nicht im MCI-Netz) oder „building:<ID>“ (im Netz eines Gebäudes) sein.";

    /** Im MCI-Netz des Gebäudes {@code buildingId}. */
    public static SimulatedLocation inBuilding(long buildingId) {
        return new SimulatedLocation(buildingId);
    }

    /** Das Gerät ist nicht im MCI-Netz. */
    public boolean isRemote() {
        return buildingId == null;
    }

    /** Das Gerät ist im Netz genau dieses Gebäudes (nur dann gilt die Gehzeit als Vorlauf). */
    public boolean isIn(Long otherBuildingId) {
        return buildingId != null && Objects.equals(buildingId, otherBuildingId);
    }

    /**
     * Liest den Header {@value #HEADER}. Fehlt er ({@code null}), gilt {@link #REMOTE}. Erlaubt sind genau
     * {@code remote} und {@code building:<id>} (Kleinbuchstaben, Leerraum am Rand zählt nicht); alles andere,
     * auch ein leerer Wert, ist ein Fehler im Request und wird als 400 mit {@code errors.X-Simulated-Location}
     * beantwortet ({@link InvalidFieldException}).
     */
    public static SimulatedLocation parse(String header) {
        if (header == null) {
            return REMOTE;
        }
        String value = header.strip();
        if (REMOTE_VALUE.equals(value)) {
            return REMOTE;
        }
        Matcher building = BUILDING.matcher(value);
        if (building.matches()) {
            return inBuilding(Long.parseLong(building.group(1)));
        }
        throw new InvalidFieldException(HEADER, INVALID_MESSAGE);
    }

    /**
     * Standort einer Buchung: der Header, wenn er da ist (er hat Vorrang); sonst das veraltete Feld
     * {@code networkBuildingId} aus dem Body als Rückfall für ältere Aufrufer (Integrationstests von INT-24);
     * fehlt beides, nicht im MCI-Netz.
     */
    public static SimulatedLocation resolve(String header, Long bodyBuildingId) {
        if (header != null) {
            return parse(header);
        }
        return bodyBuildingId == null ? REMOTE : new SimulatedLocation(bodyBuildingId);
    }
}
