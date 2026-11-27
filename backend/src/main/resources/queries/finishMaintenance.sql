-- RF09: encerra a manutenção em aberto da aeronave (aeronave, fim; fim vazio = agora).
SELECT *
FROM fn_encerrar_manutencao(
    CAST(? AS INTEGER),
    CAST(NULLIF(CAST(? AS VARCHAR), '') AS TIMESTAMP)
);
