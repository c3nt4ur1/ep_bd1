package usp.bd.sql;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;

import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.Properties;
import java.util.List;
import java.util.Map;
import java.util.ArrayList;
import java.util.LinkedHashMap;

public class DatabaseController {

    protected Connection databaseConnection;

    public boolean startConnection(URI databaseURI){
        try {
            String url = jdbcUrl(databaseURI);
            Properties properties = new Properties();
            String user = connectionUser(databaseURI);
            String password = connectionPassword(databaseURI);
            if (user == null) {
                user = configurationValue("POSTGRE_USER", "DB_USER");
            }
            if (user != null) {
                properties.setProperty("user", user);
            }
            if (password != null) {
                properties.setProperty("password", password);
            }

            databaseConnection = properties.isEmpty()
                    ? DriverManager.getConnection(url)
                    : DriverManager.getConnection(url, properties);

            return true;

        } catch (SQLException e) {
            System.err.println("Database connection failed: " + e.getMessage());
            e.printStackTrace(System.err);
            return false;
        }
    }

    private String jdbcUrl(URI databaseURI) {
        String configuredHost = configurationValue("POSTGRE_HOST");
        String configuredPort = configurationValue("POSTGRE_PORT");
        String configuredDatabase = configurationValue("POSTGRE_DATABASE");
        StringBuilder url = new StringBuilder("jdbc:postgresql://")
                .append(configuredHost == null || configuredHost.isBlank()
                        ? databaseURI.getHost()
                        : configuredHost);
        if (configuredPort != null && !configuredPort.isBlank()) {
            url.append(":").append(configuredPort);
        } else if (databaseURI.getPort() != -1) {
            url.append(":").append(databaseURI.getPort());
        }
        if (configuredDatabase != null && !configuredDatabase.isBlank()) {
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
        if (configuredUser != null && !configuredUser.isBlank()) {
            return configuredUser;
        }
        if (databaseURI.getUserInfo() == null) {
            return null;
        }
        return URLDecoder.decode(
                databaseURI.getUserInfo().split(":", 2)[0],
                StandardCharsets.UTF_8
        );
    }

    private String connectionPassword(URI databaseURI) {
        String userInfo = databaseURI.getUserInfo();
        if (userInfo == null || !userInfo.contains(":")) {
            return configurationValue("POSTGRE_PASSWORD", "DB_PASSWORD");
        }
        return URLDecoder.decode(
                userInfo.substring(userInfo.indexOf(':') + 1),
                StandardCharsets.UTF_8
        );
    }

    private String queryParameters(String query) {
        String parameters = query == null ? "" : query;
        if (!parameters.toLowerCase().contains("sslmode=")) {
            parameters = appendParameter(parameters, "sslmode=require");
        }
        if (!parameters.toLowerCase().contains("connecttimeout=")) {
            parameters = appendParameter(parameters, "connectTimeout=10");
        }
        return parameters.isEmpty() ? "" : "?" + parameters;
    }

    private String appendParameter(String query, String parameter) {
        return query.isEmpty() ? parameter : query + "&" + parameter;
    }


    public List<Map<String, Object>> runQuery(String query, List<Object> parameters)
            throws InvalidQueryException {
        if (!QueryValidator.authorizeQuery(query)) {
            throw new InvalidQueryException("The query was rejected by the query validator.");
        }

        try (PreparedStatement preparedQuery = databaseConnection.prepareStatement(query)) {
            for (int index = 0; index < parameters.size(); index++) {
                preparedQuery.setObject(index + 1, parameters.get(index));
            }

            try (ResultSet result = preparedQuery.executeQuery()) {
                List<Map<String, Object>> rows = new ArrayList<>();
                int columnCount = result.getMetaData().getColumnCount();
                while (result.next()) {
                    Map<String, Object> row = new LinkedHashMap<>();
                    for (int column = 1; column <= columnCount; column++) {
                        row.put(result.getMetaData().getColumnLabel(column), result.getObject(column));
                    }
                    rows.add(row);
                }
                return rows;
            }
        } catch (SQLException error) {
            throw new InvalidQueryException("Could not execute query.", error);
        }
    }

    private String configurationValue(String... names) {
        for (String name : names) {
            String environmentValue = System.getenv(name);
            if (environmentValue != null && !environmentValue.isBlank()) {
                return environmentValue;
            }

            String propertyValue = System.getProperty(name);
            if (propertyValue != null && !propertyValue.isBlank()) {
                return propertyValue;
            }
        }
        return null;
    }
    
}
