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
    void addsPassengerWithAnAvailableSeat() throws Exception {
        JsonNode added = query("addPassengerToFlightWithSeat", 2001, 5007, FLIGHT_5007, "8a").get(0);
        assertEquals("08A", added.get("assento").asText());
        assertEquals("comprado", added.get("status").asText());
    }

    @Test
    void rejectsAnOccupiedSeatAtRegistration() throws Exception {
        var response = call("addPassengerToFlightWithSeat", 2001, 5009, "2026-10-22T14:00:00", "17D");
        assertEquals(422, response.status());
        assertEquals("Assento 17D ocupado.", response.message());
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

    @Test
    void changesPassengerSeatAndRejectsOccupiedSeat() throws Exception {
        JsonNode changed = query("changePassengerSeat", 2011, 5007, FLIGHT_5007, "8a").get(0);
        assertEquals("08A", changed.get("assento").asText());

        executeSql("""
                UPDATE passageiro_voo
                SET assento = '08B'
                WHERE cod_passageiro = (
                    SELECT pv.cod_passageiro
                    FROM passageiro_voo pv
                    WHERE pv.cod_voo = 5007
                  AND datahora_estimado_partida = TIMESTAMP '2026-10-22 06:00:00'
                  AND cod_passageiro <> 2011
                  AND status <> 'cancelado'
                    LIMIT 1
                )
                """);
        var occupied = call("changePassengerSeat", 2011, 5007, FLIGHT_5007, "08B");
        assertEquals(422, occupied.status());
        assertEquals("Assento 08B ocupado.", occupied.message());
    }
}
