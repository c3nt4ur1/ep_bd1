package usp.bd;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** specs/03-voos-operacao.md, RF08. */
class CancelFlightTest extends DatabaseTest {

    private static final String FLIGHT_5002 = "2026-10-21T10:30:00";

    @Test
    void cancelsFlightPassengersAndListsPendingBaggage() throws Exception {
        JsonNode result = query("cancelFlight", 5002, FLIGHT_5002, "Tempestade no destino").get(0);
        assertEquals(5002, result.get("cod_voo").asInt());
        assertEquals(3, result.get("passageiros_afetados").asInt());
        assertEquals(1, result.get("bagagens_pendentes").size());
        assertEquals("BAG-2003-01", result.get("bagagens_pendentes").get(0).asText());

        for (JsonNode passenger : query("getFlightPassengers", 5002, FLIGHT_5002)) {
            assertEquals("cancelado", passenger.get("status").asText());
        }
        JsonNode flight = query("getFlight", 5002, FLIGHT_5002).get(0);
        assertEquals("cancelado", flight.get("status_atual").asText());
        assertEquals("Tempestade no destino", flight.get("descricao_status").asText());
    }

    @Test
    void cannotCancelConcludedOrFlyingFlights() throws Exception {
        assertEquals(422, call("cancelFlight", 5001, "2026-10-21T08:00:00", "Teste").status());
        QueryResponse flying = call("cancelFlight", 5005, "2026-10-21T09:00:00", "Teste");
        assertEquals(422, flying.status());
        assertTrue(flying.message().contains("em voo"), flying.message());
    }

    @Test
    void cannotCancelTwiceOrWithoutReason() throws Exception {
        assertEquals(422, call("cancelFlight", 5002, FLIGHT_5002, "  ").status());
        assertEquals(200, call("cancelFlight", 5002, FLIGHT_5002, "Pane").status());
        assertEquals(422, call("cancelFlight", 5002, FLIGHT_5002, "Pane").status());
        assertEquals(422, call("cancelFlight", 9999, FLIGHT_5002, "Pane").status());
    }
}
