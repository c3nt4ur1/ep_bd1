package usp.bd;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;

/** specs/02-voos-consultas.md, RF02. */
class AirportMovementsTest extends DatabaseTest {

    @Test
    void listsDeparturesInScheduledOrder() throws Exception {
        JsonNode movements = query("getAirportMovements", "SBGR", "2026-10-21");
        assertEquals(3, movements.size());
        int[] expected = {5004, 5001, 5005};
        String[] times = {"2026-10-21T07:30:00", "2026-10-21T08:00:00", "2026-10-21T09:00:00"};
        for (int index = 0; index < expected.length; index++) {
            JsonNode movement = movements.get(index);
            assertEquals("partida", movement.get("tipo").asText());
            assertEquals(expected[index], movement.get("cod_voo").asInt());
            assertEquals(times[index], movement.get("horario_previsto").asText());
        }
    }

    @Test
    void listsArrivalsByScheduledArrivalDate() throws Exception {
        JsonNode nextDay = query("getAirportMovements", "sbgr", "2026-10-22");
        assertEquals(1, nextDay.size());
        assertEquals("chegada", nextDay.get(0).get("tipo").asText());
        assertEquals(5007, nextDay.get(0).get("cod_voo").asInt());
        assertEquals("SBSV", nextDay.get(0).get("outro_aeroporto").asText());

        JsonNode overnight = query("getAirportMovements", "SAEZ", "2026-10-23");
        assertEquals(1, overnight.size());
        assertEquals(5008, overnight.get(0).get("cod_voo").asInt());
        assertEquals("2026-10-22T22:00:00", overnight.get(0).get("datahora_estimado_partida").asText());
    }

    @Test
    void unknownAirportReturnsNothing() throws Exception {
        assertEquals(0, query("getAirportMovements", "XXXX", "2026-10-21").size());
    }
}
