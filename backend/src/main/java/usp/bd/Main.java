package usp.bd;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;

@SpringBootApplication
public class Main {

    public static void main(String[] args) {
        loadDotEnv();
        SpringApplication.run(Main.class, args);
    }

    private static void loadDotEnv() {
        Path directory = Path.of("").toAbsolutePath().normalize();

        while (directory != null) {
            Path envFile = directory.resolve(".env");
            if (Files.isRegularFile(envFile)) {
                try {
                    for (String line : Files.readAllLines(
                            envFile,
                            StandardCharsets.UTF_8
                    )) {
                        String trimmed = line.trim();
                        if (trimmed.isEmpty() || trimmed.startsWith("#")) {
                            continue;
                        }

                        int separator = trimmed.indexOf('=');
                        if (separator <= 0) {
                            continue;
                        }

                        String name = trimmed.substring(0, separator).trim();
                        String value = trimmed.substring(separator + 1).trim();
                        if (value.length() >= 2
                                && value.startsWith("\"")
                                && value.endsWith("\"")) {
                            value = value.substring(1, value.length() - 1);
                        } else if (value.length() >= 2
                                && value.startsWith("'")
                                && value.endsWith("'")) {
                            value = value.substring(1, value.length() - 1);
                        }

                        if (System.getenv(name) == null
                                && System.getProperty(name) == null) {
                            System.setProperty(name, value);
                        }
                    }
                } catch (IOException error) {
                    throw new IllegalStateException(
                            "Could not read " + envFile,
                            error
                    );
                }
                return;
            }
            directory = directory.getParent();
        }
    }
}
