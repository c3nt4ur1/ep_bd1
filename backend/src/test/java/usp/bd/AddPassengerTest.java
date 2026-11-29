package usp.bd;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** specs/05-passageiros-checkin-bagagem.md, RF15. */
class AddPassengerTest extends DatabaseTest {

    private static final String FLIGHT_5007 = "2026-10-22T06:00:00";

    @Test
    void addsRegisteredPassengerWithoutAssigningASeat() throws Exception {
        JsonNode added = query("addPassengerToFlight", 2001, 5007, FLIGHT_5007).get(0);
        assertEquals(2001, added.get("cod_passageiro").asInt());
        assertEquals("Maria da Silva", added.get("nome").asText());
        assertEquals("comprado", added.get("status").asText());
        assertTrue(added.get("assento").isNull());

        JsonNode passengers = query("getFlightPassengers", 5007, FLIGHT_5007);
        assertEquals(3, passengers.size());
    }

    @Test
    void rejectsDuplicateClosedFlightAndUnknownPassenger() throws Exception {
        var duplicate = call("addPassengerToFlight", 2011, 5007, FLIGHT_5007);
        assertEquals(422, duplicate.status());
        assertTrue(duplicate.message().contains("já possui registro"), duplicate.message());

        var closedFlight = call("addPassengerToFlight", 2001, 5005, "2026-10-21T09:00:00");
        assertEquals(422, closedFlight.status());
        assertTrue(closedFlight.message().startsWith("Não é possível adicionar passageiros"), closedFlight.message());

        var unknownPassenger = call("addPassengerToFlight", 9999, 5007, FLIGHT_5007);
        assertEquals(422, unknownPassenger.status());
        assertTrue(unknownPassenger.message().contains("Passageiro 9999 não encontrado"), unknownPassenger.message());
    }

    @Test
    void rejectsPassengerWhenFlightCapacityIsFull() throws Exception {
        executeSql("""
                UPDATE modelo_aeronave
                SET qtd_assentos = 2
                WHERE cod_modelo_aeronave = (
                    SELECT a.cod_modelo_aeronave
                    FROM voo v
                    JOIN aeronaves a ON a.cod_aeronave = v.cod_aeronave
                    WHERE v.cod_voo = 5008
                      AND v.datahora_estimado_partida = TIMESTAMP '2026-10-22 22:00:00'
                )
                """);

        var response = call("addPassengerToFlight", 2011, 5008, "2026-10-22T22:00:00");
        assertEquals(422, response.status());
        assertEquals("Voo lotado.", response.message());
    }
}
