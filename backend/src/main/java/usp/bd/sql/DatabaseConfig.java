package usp.bd.sql;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;

import javax.sql.DataSource;
import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.time.Duration;

/**
 * Builds the HikariCP connection pool from the project's connection settings.
 *
 * <p>Settings are read from the Spring {@link Environment}, which includes
 * environment variables, system properties (where {@code Main} loads the
 * {@code .env} file) and test properties:</p>
 * <ul>
 *     <li>{@code POSTGRE_CONNECTION_STRING} or {@code DATABASE_URL}
 *     ({@code postgresql://user:password@host:port/database?options});</li>
 *     <li>{@code POSTGRE_HOST}, {@code POSTGRE_PORT}, {@code POSTGRE_DATABASE},
 *     {@code POSTGRE_USER} / {@code DB_USER} and {@code POSTGRE_PASSWORD} /
 *     {@code DB_PASSWORD}, which override the matching parts of the string;</li>
 *     <li>{@code DB_POOL_SIZE} (default 5).</li>
 * </ul>
 */
@Configuration
public class DatabaseConfig {

    private final Environment environment;

    public DatabaseConfig(Environment environment) {
        this.environment = environment;
    }

    @Bean(destroyMethod = "close")
    public HikariDataSource dataSource() {
        String connectionString = configurationValue(
                "POSTGRE_CONNECTION_STRING",
                "DATABASE_URL"
        );
        if (connectionString == null) {
            throw new IllegalStateException(
                    "POSTGRE_CONNECTION_STRING or DATABASE_URL must be configured"
            );
        }

        URI databaseURI;
        try {
            databaseURI = URI.create(connectionString);
            if (!"postgresql".equalsIgnoreCase(databaseURI.getScheme())
                    || databaseURI.getHost() == null
                    || databaseURI.getPath() == null
                    || databaseURI.getPath().isBlank()) {
                throw new IllegalArgumentException();
            }
        } catch (IllegalArgumentException error) {
            throw new IllegalStateException(
                    "The PostgreSQL connection string is invalid",
                    error
            );
        }

        HikariConfig config = new HikariConfig();
        config.setPoolName("ep-bd1");
        config.setJdbcUrl(jdbcUrl(databaseURI));
        String user = connectionUser(databaseURI);
        if (user != null) {
            config.setUsername(user);
        }
        String password = connectionPassword(databaseURI);
        if (password != null) {
            config.setPassword(password);
        }
        config.setMaximumPoolSize(environment.getProperty("DB_POOL_SIZE", Integer.class, 5));
        config.setMinimumIdle(1);
        // Poolers such as Supabase's close idle connections: keep them alive and
        // recycle them well before the server-side limits.
        config.setKeepaliveTime(Duration.ofMinutes(2).toMillis());
        config.setIdleTimeout(Duration.ofMinutes(5).toMillis());
        config.setMaxLifetime(Duration.ofMinutes(15).toMillis());
        config.setConnectionTimeout(Duration.ofSeconds(10).toMillis());
        return new HikariDataSource(config);
    }

    @Bean
    public DatabaseController databaseController(DataSource dataSource, ObjectMapper objectMapper) {
        return new DatabaseController(dataSource, objectMapper);
    }

    private String jdbcUrl(URI databaseURI) {
        String configuredHost = configurationValue("POSTGRE_HOST");
        String configuredPort = configurationValue("POSTGRE_PORT");
        String configuredDatabase = configurationValue("POSTGRE_DATABASE");
        StringBuilder url = new StringBuilder("jdbc:postgresql://")
                .append(configuredHost == null ? databaseURI.getHost() : configuredHost);
        if (configuredPort != null) {
            url.append(":").append(configuredPort);
        } else if (databaseURI.getPort() != -1) {
            url.append(":").append(databaseURI.getPort());
        }
        if (configuredDatabase != null) {
            url.append("/").append(configuredDatabase);
        } else {
            url.append(databaseURI.getPath());
        }
        String query = queryParameters(databaseURI.getQuery());
        if (!query.isEmpty()) {
            url.append(query);
        }
        return url.toString();
    }

    private String connectionUser(URI databaseURI) {
        String configuredUser = configurationValue("POSTGRE_USER", "DB_USER");
        if (configuredUser != null) {
            return configuredUser;
        }
        if (databaseURI.getRawUserInfo() == null) {
            return null;
        }
        return URLDecoder.decode(
                databaseURI.getRawUserInfo().split(":", 2)[0],
                StandardCharsets.UTF_8
        );
    }

    private String connectionPassword(URI databaseURI) {
        String userInfo = databaseURI.getRawUserInfo();
        if (userInfo == null || !userInfo.contains(":")) {
            return configurationValue("POSTGRE_PASSWORD", "DB_PASSWORD");
        }
        return URLDecoder.decode(
                userInfo.substring(userInfo.indexOf(':') + 1),
                StandardCharsets.UTF_8
        );
    }

    private static String queryParameters(String query) {
        String parameters = query == null ? "" : query;
        if (!parameters.toLowerCase().contains("sslmode=")) {
            parameters = appendParameter(parameters, "sslmode=require");
        }
        if (!parameters.toLowerCase().contains("connecttimeout=")) {
            parameters = appendParameter(parameters, "connectTimeout=10");
        }
        return parameters.isEmpty() ? "" : "?" + parameters;
    }

    private static String appendParameter(String query, String parameter) {
        return query.isEmpty() ? parameter : query + "&" + parameter;
    }

    private String configurationValue(String... names) {
        for (String name : names) {
            String value = environment.getProperty(name);
            if (value != null && !value.isBlank()) {
                return value;
            }
        }
        return null;
    }
}
