package usp.bd.api;

import org.springframework.web.bind.annotation.*;

import java.util.Map;

import org.springframework.http.ResponseEntity;

@RestController
@RequestMapping("/api")
public class APIController {

    @GetMapping("/health")
    public ResponseEntity<Map<String, String>> health() {
        return ResponseEntity.ok(
            Map.of("status", "UP")
        );
    }
}
