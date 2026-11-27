package usp.bd.sql;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class QueryValidatorTest {

    @Test
    void countsPlaceholders() {
        assertEquals(0, QueryValidator.countParameters("SELECT 1"));
        assertEquals(2, QueryValidator.countParameters("SELECT * FROM t WHERE a = ? AND b = ?"));
    }

    @Test
    void ignoresPlaceholdersInsideLiteralsAndComments() {
        String query = """
                -- comentário com ?
                /* bloco com ? */
                SELECT '?' AS texto, "col?" , $$ ? $$, $tag$ ? $tag$, a ?? b
                FROM t WHERE x = ? AND y = 'it''s ?'
                """;
        assertEquals(1, QueryValidator.countParameters(query));
    }

    @Test
    void rejectsWrongNumberOfParameters() {
        InvalidQueryException error = assertThrows(InvalidQueryException.class,
                () -> QueryValidator.validateParameters("q", "SELECT ?, ?", List.of("a")));
        assertTrue(error.getMessage().contains("espera 2"));
        assertDoesNotThrow(() -> QueryValidator.validateParameters("q", "SELECT ?, ?", List.of("a", "b")));
    }
}
