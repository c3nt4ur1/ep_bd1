package usp.bd.sql;

import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.nio.charset.StandardCharsets;

@Component
public class QueryRepository {
    private static final String QUERY_NAME_PATTERN = "[A-Za-z0-9_-]+";

    public String load(String queryName) throws InvalidQueryException {
        if (queryName == null || !queryName.matches(QUERY_NAME_PATTERN)) {
            throw new InvalidQueryException("Invalid query name.");
        }

        ClassPathResource resource = new ClassPathResource("queries/" + queryName + ".sql");
        if (!resource.exists()) {
            throw new InvalidQueryException("Query not found: " + queryName);
        }

        try (var inputStream = resource.getInputStream()) {
            String query = new String(inputStream.readAllBytes(), StandardCharsets.UTF_8).trim();
            if (query.isEmpty()) {
                throw new InvalidQueryException("Query cannot be empty: " + queryName);
            }
            return query;
        } catch (IOException error) {
            throw new InvalidQueryException("Could not load query: " + queryName, error);
        }
    }
}
