package usp.bd;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;

/** specs/05-passageiros-checkin-bagagem.md, RF12. */
class PassengerTest extends DatabaseTest {

    @Test
    void registersPassengerWithGeneratedCodeAndNormalizedCpf() throws Exception {
        JsonNode passengers = query(
                "registerPassenger",
                "Ana Souza",
                "123.456.789-00",
                "1994-05-16",
                "Brasileira"
        );

        assertEquals(1, passengers.size());
        JsonNode passenger = passengers.get(0);
        assertEquals("Ana Souza", passenger.get("nome").asText());
        assertEquals("12345678900", passenger.get("cpf").asText());
        assertEquals("Brasileira", passenger.get("nacionalidade").asText());

        JsonNode found = query("findPassenger", "", "", "123.456.789-00");
        assertEquals(1, found.size());
    }

    @Test
    void searchByCodeReturnsExactlyOnePassenger() throws Exception {
        JsonNode passengers = query("findPassenger", "2005", "", "");
        assertEquals(1, passengers.size());
        assertEquals("Beatriz Costa", passengers.get(0).get("nome").asText());
    }

    @Test
    void searchByPartOfNameOrCpf() throws Exception {
        JsonNode byName = query("findPassenger", "", "maria", "");
        assertEquals(2, byName.size());
        assertEquals("Maria da Silva", byName.get(0).get("nome").asText());
        assertEquals("Mariana Ribeiro", byName.get(1).get("nome").asText());

        JsonNode byCpf = query("findPassenger", "", "", "555.555.555-05");
        assertEquals(1, byCpf.size());
        assertEquals(2005, byCpf.get(0).get("cod_passageiro").asInt());
    }

    @Test
    void emptySearchReturnsNothing() throws Exception {
        assertEquals(0, query("findPassenger", "", "", "").size());
    }

    @Test
    void profileIsLoadedByCodeWithFlightsAndBaggage() throws Exception {
        JsonNode profile = query("getPassengerInfo", "2005");
        assertEquals(1, profile.size());
        JsonNode flights = profile.get(0).get("voos");
        assertEquals(2, flights.size());

        JsonNode first = flights.get(0);
        assertEquals(5004, first.get("cod_voo").asInt());
        assertEquals("SBGR", first.get("origem").asText());
        assertEquals("SBPA", first.get("destino").asText());
        assertEquals("concluido", first.get("status_voo").asText());
        assertEquals("BAG-2005-01", first.get("bagagens").get(0).get("etiqueta").asText());

        JsonNode second = flights.get(1);
        assertEquals(5005, second.get("cod_voo").asInt());
        assertEquals("KMIA", second.get("destino").asText());
        assertEquals("BAG-2005-02", second.get("bagagens").get(0).get("etiqueta").asText());
    }

    @Test
    void profileNeverMixesPassengersWithSimilarNames() throws Exception {
        JsonNode profile = query("getPassengerInfo", 2001);
        assertEquals(1, profile.size());
        assertEquals("Maria da Silva", profile.get(0).get("nome").asText());
    }
}
