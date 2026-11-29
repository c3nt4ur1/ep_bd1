-- Altera o assento de uma reserva ativa em um voo aberto.
SELECT *
FROM fn_alterar_assento_passageiro(
    CAST(? AS INTEGER),
    CAST(? AS INTEGER),
    CAST(? AS TIMESTAMP),
    CAST(? AS VARCHAR)
);
