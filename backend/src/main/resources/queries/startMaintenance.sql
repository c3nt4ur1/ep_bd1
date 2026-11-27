-- RF09: coloca a aeronave em manutenção (aeronave, tipo, descrição, início; início vazio = agora).
SELECT *
FROM fn_iniciar_manutencao(
    CAST(? AS INTEGER),
    CAST(? AS VARCHAR),
    CAST(NULLIF(CAST(? AS VARCHAR), '') AS VARCHAR),
    CAST(NULLIF(CAST(? AS VARCHAR), '') AS TIMESTAMP)
);
