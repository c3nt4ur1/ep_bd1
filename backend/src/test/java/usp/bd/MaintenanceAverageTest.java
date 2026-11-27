package usp.bd;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** specs/06-relatorios.md, RF17. */
class MaintenanceAverageTest extends DatabaseTest {

    @Test
    void averagesOnlyFinishedMaintenancePerModel() throws Exception {
        JsonNode rows = query("getMaintenanceAverageByModel", "");
        assertEquals(6, rows.size());

        JsonNode a321 = rows.get(0);
        assertEquals("A321neo", a321.get("modelo").asText());
        assertEquals(1, a321.get("qtd_manutencoes").asInt());
        assertEquals(4.0, a321.get("media_dias").asDouble(), 0.001);

        JsonNode b737 = rows.get(1);
        assertEquals("737-800", b737.get("modelo").asText());
        assertEquals(1, b737.get("qtd_manutencoes").asInt(), "the open maintenance of 1008 is not counted");
        assertEquals(3.0, b737.get("media_dias").asDouble(), 0.001);

        for (int index = 2; index < rows.size(); index++) {
            assertEquals(0, rows.get(index).get("qtd_manutencoes").asInt());
            assertTrue(rows.get(index).get("media_dias").isNull());
        }
    }

    @Test
    void filtersByMaintenanceType() throws Exception {
        JsonNode corrective = query("getMaintenanceAverageByModel", "Corretiva");
        for (JsonNode row : corrective) {
            assertEquals(0, row.get("qtd_manutencoes").asInt());
        }
        JsonNode routine = query("getMaintenanceAverageByModel", "Manutencao de rotina");
        assertEquals(2, routine.get(0).get("qtd_manutencoes").asInt() + routine.get(1).get("qtd_manutencoes").asInt());
    }

    @Test
    void listsMaintenanceTypes() throws Exception {
        assertEquals(4, query("listMaintenanceTypes").size());
    }
}
