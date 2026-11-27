package usp.bd.sql;

import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Loads the registered queries from {@code src/main/resources/queries}. The API
 * never receives SQL: only the name of one of these files.
 */
@Component
public class QueryRepository {
    private static final String QUERY_NAME_PATTERN = "[A-Za-z0-9_-]+";

    private final Map<String, String> cache = new ConcurrentHashMap<>();

    public String load(String queryName) throws InvalidQueryException {
        if (queryName == null || !queryName.matches(QUERY_NAME_PATTERN)) {
            throw new InvalidQueryException("Nome de consulta inválido.");
        }

        String cached = cache.get(queryName);
        if (cached != null) {
            return cached;
        }

        ClassPathResource resource = new ClassPathResource("queries/" + queryName + ".sql");
        if (!resource.exists()) {
            throw new InvalidQueryException("Consulta não encontrada: " + queryName);
        }

        try (var inputStream = resource.getInputStream()) {
            String query = new String(inputStream.readAllBytes(), StandardCharsets.UTF_8).trim();
            if (query.isEmpty()) {
                throw new InvalidQueryException("Consulta vazia: " + queryName);
            }
            cache.put(queryName, query);
            return query;
        } catch (IOException error) {
            throw new InvalidQueryException("Não foi possível carregar a consulta: " + queryName, error);
        }
    }
}
