package usp.bd;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.extension.ConditionEvaluationResult;
import org.junit.jupiter.api.extension.ExecutionCondition;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.api.extension.ExtensionContext;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.testcontainers.DockerClientFactory;
import org.testcontainers.containers.PostgreSQLContainer;

import javax.sql.DataSource;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.Arrays;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

/**
 * Base class for tests that run the registered queries against a disposable
 * PostgreSQL started with Testcontainers. Before each test the schema is
 * recreated with the same scripts used by {@code setup/run_entities_setup.py}
 * (entities, sample data, migrations and operations), so tests that write data
 * do not affect each other.
 *
 * <p>The tests are skipped when Docker is not available. With Docker Engine 29
 * or newer the Docker API version is set by the {@code docker.api.version}
 * property in {@code pom.xml}.</p>
 */
@ExtendWith(DatabaseTest.RequiresDocker.class)
@SpringBootTest
@AutoConfigureMockMvc
public abstract class DatabaseTest {

    private static final List<String> SETUP_SCRIPTS = List.of(
            "entities_setup.sql",
            "sample_data.sql",
            "migrations.sql",
            "operations.sql"
    );

    private static final PostgreSQLContainer<?> POSTGRES = startContainer();

    @Autowired
    protected MockMvc mockMvc;

    @Autowired
    protected ObjectMapper objectMapper;

    @Autowired
    protected DataSource dataSource;

    private static PostgreSQLContainer<?> startContainer() {
        if (!DockerClientFactory.instance().isDockerAvailable()) {
            return null;
        }
        PostgreSQLContainer<?> container = new PostgreSQLContainer<>("postgres:17-alpine");
        container.start();
        return container;
    }

    /** Skips the whole test class, before Spring starts, when Docker is not available. */
    static class RequiresDocker implements ExecutionCondition {
        @Override
        public ConditionEvaluationResult evaluateExecutionCondition(ExtensionContext context) {
            return POSTGRES != null
                    ? ConditionEvaluationResult.enabled("PostgreSQL test container is running")
                    : ConditionEvaluationResult.disabled("Docker is not available: skipping database tests");
        }
    }

    @DynamicPropertySource
    static void databaseProperties(DynamicPropertyRegistry registry) {
        registry.add("POSTGRE_CONNECTION_STRING", () -> String.format(
                "postgresql://%s:%d/%s?sslmode=disable&prepareThreshold=0",
                POSTGRES.getHost(), POSTGRES.getFirstMappedPort(), POSTGRES.getDatabaseName()));
        registry.add("POSTGRE_HOST", () -> POSTGRES.getHost());
        registry.add("POSTGRE_PORT", () -> POSTGRES.getFirstMappedPort());
        registry.add("POSTGRE_DATABASE", () -> POSTGRES.getDatabaseName());
        registry.add("POSTGRE_USER", () -> POSTGRES.getUsername());
        registry.add("POSTGRE_PASSWORD", () -> POSTGRES.getPassword());
    }

    @BeforeEach
    void resetDatabase() throws SQLException, IOException {
        try (Connection connection = dataSource.getConnection();
             Statement statement = connection.createStatement()) {
            statement.execute("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
            for (String script : SETUP_SCRIPTS) {
                statement.execute(Files.readString(queriesDirectory().resolve(script), StandardCharsets.UTF_8));
            }
        }
    }

    /** Runs a SQL statement directly, bypassing the API (for test setup and checks). */
    protected void executeSql(String sql) throws SQLException {
        try (Connection connection = dataSource.getConnection();
             Statement statement = connection.createStatement()) {
            statement.execute(sql);
        }
    }

    /** Calls {@code POST /api/query} and returns the {@code data} array; fails unless HTTP 200. */
    protected JsonNode query(String name, Object... parameters) throws Exception {
        QueryResponse response = call(name, parameters);
        assertEquals(200, response.status(), () -> name + " failed: " + response.message());
        return response.body().get("data");
    }

    /** Calls {@code POST /api/query} and returns the status and message, whatever they are. */
    protected QueryResponse call(String name, Object... parameters) throws Exception {
        String body = objectMapper.writeValueAsString(Map.of(
                "query", name,
                "parameters", Arrays.asList(parameters)
        ));
        MvcResult result = mockMvc.perform(post("/api/query")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andReturn();
        JsonNode json = objectMapper.readTree(result.getResponse().getContentAsString(StandardCharsets.UTF_8));
        return new QueryResponse(result.getResponse().getStatus(), json);
    }

    private static Path queriesDirectory() {
        Path directory = Path.of("").toAbsolutePath();
        while (directory != null) {
            Path candidate = directory.resolve("queries");
            if (Files.isRegularFile(candidate.resolve("entities_setup.sql"))) {
                return candidate;
            }
            directory = directory.getParent();
        }
        throw new IllegalStateException("Could not find the queries/ directory");
    }

    protected record QueryResponse(int status, JsonNode body) {
        public String message() {
            return body.path("message").asText();
        }

        public JsonNode data() {
            return body.get("data");
        }
    }
}
