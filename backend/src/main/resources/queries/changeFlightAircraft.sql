-- RF04: troca a aeronave do voo (voo, partida, nova aeronave, motivo opcional).
SELECT *
FROM fn_trocar_aeronave(
    CAST(? AS INTEGER),
    CAST(? AS TIMESTAMP),
    CAST(? AS INTEGER),
    CAST(NULLIF(CAST(? AS VARCHAR), '') AS VARCHAR)
);
