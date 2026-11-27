-- RF13: check-in (passageiro, voo, partida, assento opcional) e cartão de embarque.
SELECT *
FROM fn_realizar_checkin(
    CAST(? AS INTEGER),
    CAST(? AS INTEGER),
    CAST(? AS TIMESTAMP),
    CAST(NULLIF(CAST(? AS VARCHAR), '') AS VARCHAR)
);
