package usp.bd.api;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import usp.bd.sql.DatabaseController;
import usp.bd.sql.InvalidQueryException;
import usp.bd.sql.QueryExecutionException;
import usp.bd.sql.QueryRepository;
import usp.bd.sql.QueryValidator;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class QueryController {
    private final DatabaseController databaseController;
    private final QueryRepository queryRepository;

    public QueryController(DatabaseController databaseController, QueryRepository queryRepository) {
        this.databaseController = databaseController;
        this.queryRepository = queryRepository;
    }

    @PostMapping("/query")
    public ResponseEntity<?> receiveQuery(@RequestBody QueryRequest request)
            throws InvalidQueryException, QueryExecutionException {
        if (request == null) {
            throw new InvalidQueryException("O corpo da requisição é obrigatório.");
        }
        String sql = queryRepository.load(request.getQuery());
        List<Object> parameters = request.getParameters() == null
                ? List.of()
                : request.getParameters();
        QueryValidator.validateParameters(request.getQuery(), sql, parameters);
        return ResponseEntity.ok(Map.of(
                "message", "Query executed successfully",
                "data", databaseController.runQuery(sql, parameters)
        ));
    }

    @ExceptionHandler(InvalidQueryException.class)
    public ResponseEntity<Map<String, String>> handleInvalidQuery(InvalidQueryException error) {
        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(Map.of("message", error.getMessage()));
    }

    @ExceptionHandler(QueryExecutionException.class)
    public ResponseEntity<Map<String, String>> handleExecutionError(QueryExecutionException error) {
        return ResponseEntity.status(error.getStatus())
                .body(Map.of("message", error.getMessage()));
    }
}
