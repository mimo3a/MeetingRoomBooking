package at.mci.meetingroombooking.analytics;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import org.junit.jupiter.api.Test;

/** INT-39: Zellen der CSV für Excel (Dezimalkomma, Anführungszeichen, Schutz vor Formeln). */
class StatsCsvTest {

    @Test
    void numbersUseDecimalCommaWithoutTrailingZeros() {
        assertThat(StatsCsv.cell(14.8)).isEqualTo("14,8");
        assertThat(StatsCsv.cell(20.0)).isEqualTo("20");
        assertThat(StatsCsv.cell(0.0)).isEqualTo("0");
        assertThat(StatsCsv.cell(1234.56)).isEqualTo("1234,56");
        assertThat(StatsCsv.cell(10_000L)).isEqualTo("10000");
        assertThat(StatsCsv.cell(null)).isEmpty();
        assertThat(StatsCsv.cell(LocalDate.of(2026, 10, 12))).isEqualTo("2026-10-12");
    }

    @Test
    void textWithSeparatorOrQuotesIsQuoted() {
        assertThat(StatsCsv.cell("Raum; groß")).isEqualTo("\"Raum; groß\"");
        assertThat(StatsCsv.cell("Der \"Blaue\"")).isEqualTo("\"Der \"\"Blaue\"\"\"");
        assertThat(StatsCsv.cell("Zeile\nzwei")).isEqualTo("\"Zeile\nzwei\"");
    }

    @Test
    void formulasAreNotExecutedByExcel() {
        assertThat(StatsCsv.cell("=SUMME(A1)")).isEqualTo("'=SUMME(A1)");
        assertThat(StatsCsv.cell("+43 512")).isEqualTo("'+43 512");
        assertThat(StatsCsv.cell("-Raum")).isEqualTo("'-Raum");
        assertThat(StatsCsv.cell("@Raum")).isEqualTo("'@Raum");
        assertThat(StatsCsv.cell("=A1;B1")).isEqualTo("\"'=A1;B1\"");
    }
}
