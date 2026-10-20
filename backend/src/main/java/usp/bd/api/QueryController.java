package usp.bd.api;

import org.springframework.web.bind.annotation.*;
import org.springframework.http.ResponseEntity;

import usp.bd.api.QueryRequest;

import java.util.Map;


@RestController
@RequestMapping("/api")
public class QueryController {

    @PostMapping("/query")
    public ResponseEntity<?> receiveQuery(@RequestBody QueryRequest request){

        String sql = request.getSql(); //Replace with the SQL caller function
        
        return ResponseEntity.ok(Map.of("message", "Request received", "data", sql));
    }

    
}
