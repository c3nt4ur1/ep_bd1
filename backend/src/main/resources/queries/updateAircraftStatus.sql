-- RF09: altera o status da aeronave sem manutenção (aeronave, status, horário; horário vazio = agora).
SELECT *
FROM fn_atualizar_status_aeronave(
    CAST(? AS INTEGER),
    CAST(? AS VARCHAR),
    CAST(NULLIF(CAST(? AS VARCHAR), '') AS TIMESTAMP)
);
