package usp.bd;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;

/** specs/06-relatorios.md, RF16 (21/10/2026 a 22/10/2026, limite 5). */
class DelayRankingTest extends DatabaseTest {

    private List<String> airports(int minDelay, String criterion) throws Exception {
        List<String> airports = new ArrayList<>();
        for (JsonNode row : query("getDelayRanking", "2026-10-21", "2026-10-22", minDelay, criterion, 5)) {
            airports.add(row.get("cod_icao").asText());
        }
        return airports;
    }

    @Test
    void cancellationsOnly() throws Exception {
        assertEquals(List.of("SBCF"), airports(5, "cancelados"));
    }

    @Test
    void delaysAboveFiveMinutesTieInFirstPlace() throws Exception {
        JsonNode rows = query("getDelayRanking", "2026-10-21", "2026-10-22", 5, "atrasados", 5);
        assertEquals(List.of("SBBR", "SBGL", "SBGR"), airports(5, "atrasados"));
        for (JsonNode row : rows) {
            assertEquals(1, row.get("posicao").asInt());
            assertEquals(1, row.get("atrasados").asInt());
        }
    }

    @Test
    void higherThresholdDropsGuarulhos() throws Exception {
        assertEquals(List.of("SBBR", "SBGL"), airports(10, "atrasados"));
    }

    @Test
    void delaysAndCancellations() throws Exception {
        assertEquals(List.of("SBBR", "SBCF", "SBGL", "SBGR"), airports(5, "ambos"));
    }

    @Test
    void limitKeepsTiesAtTheLastPosition() throws Exception {
        assertEquals(4, query("getDelayRanking", "2026-10-21", "2026-10-22", 5, "ambos", 1).size());
    }
}
