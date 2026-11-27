-- RF06: registra embarque, decolagem ou pouso do voo (voo, partida, evento, horário; horário vazio = agora).
SELECT *
FROM fn_registrar_evento_voo(
    CAST(? AS INTEGER),
    CAST(? AS TIMESTAMP),
    CAST(? AS VARCHAR),
    CAST(NULLIF(CAST(? AS VARCHAR), '') AS TIMESTAMP)
);
