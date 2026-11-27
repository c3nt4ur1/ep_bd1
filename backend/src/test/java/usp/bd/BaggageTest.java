package usp.bd;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** specs/05-passageiros-checkin-bagagem.md, RF14. */
class BaggageTest extends DatabaseTest {

    private static final String FLIGHT_5002 = "2026-10-21T10:30:00";
    private static final String FLIGHT_5008 = "2026-10-22T22:00:00";
    private static final String FLIGHT_5009 = "2026-10-22T14:00:00";

    @Test
    void dispatchesBaggageAndReturnsReceipt() throws Exception {
        JsonNode receipt = query("checkBaggage", 2014, 5009, FLIGHT_5009, 20).get(0);
        assertEquals("BAG-2014-01", receipt.get("etiqueta").asText());
        assertEquals("despachada", receipt.get("status").asText());
        assertEquals("***.***.***-15", receipt.get("cpf_mascarado").asText());
        assertEquals("17D", receipt.get("assento").asText());
        assertEquals(20.0, receipt.get("peso").asDouble(), 0.001);
        assertEquals(1, receipt.get("total_bagagens").asInt());

        JsonNode reprint = query("getBaggageReceipt", "bag-2014-01").get(0);
        assertEquals("BAG-2014-01", reprint.get("etiqueta").asText());
        assertEquals("SBGL", reprint.get("origem").asText());
    }

    @Test
    void nextTagContinuesThePassengerSequence() throws Exception {
        executeSql("INSERT INTO passageiro_voo (cod_passageiro, cod_voo, datahora_estimado_partida, assento, "
                + "datahora_checkin, status) VALUES (2005, 5008, TIMESTAMP '2026-10-22 22:00:00', '05A', "
                + "TIMESTAMP '2026-10-22 20:00:00', 'realizou_checkin')");
        JsonNode receipt = query("checkBaggage", 2005, 5008, FLIGHT_5008, "12.5").get(0);
        assertEquals("BAG-2005-03", receipt.get("etiqueta").asText());
    }

    @Test
    void requiresCheckInAndValidWeight() throws Exception {
        QueryResponse noCheckIn = call("checkBaggage", 2001, 5002, FLIGHT_5002, 10);
        assertEquals(422, noCheckIn.status());
        assertTrue(noCheckIn.message().contains("check-in necessário"), noCheckIn.message());

        QueryResponse heavy = call("checkBaggage", 2014, 5009, FLIGHT_5009, 40);
        assertEquals(422, heavy.status());
        assertTrue(heavy.message().startsWith("Peso inválido"), heavy.message());

        assertEquals(422, call("checkBaggage", 2014, 5009, FLIGHT_5009, 0).status());
    }

    @Test
    void rejectsFlightsThatAlreadyDeparted() throws Exception {
        assertEquals(422, call("checkBaggage", 2006, 5005, "2026-10-21T09:00:00", 10).status());
        assertEquals(0, query("getBaggageReceipt", "BAG-9999-01").size());
    }
}
