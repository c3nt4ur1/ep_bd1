-- Cadastra um passageiro e gera seu codigo a partir da sequencia de passageiros.
WITH dados AS (
    SELECT NULLIF(TRIM(CAST(? AS VARCHAR)), '') AS nome,
           regexp_replace(CAST(? AS VARCHAR), '\D', '', 'g') AS cpf,
           CAST(NULLIF(TRIM(CAST(? AS VARCHAR)), '') AS DATE) AS data_nascimento,
           NULLIF(TRIM(CAST(? AS VARCHAR)), '') AS nacionalidade
)
INSERT INTO passageiros (cod_passageiro, nome, cpf, data_nascimento, nacionalidade)
SELECT nextval('seq_passageiro'), nome, cpf, data_nascimento, nacionalidade
FROM dados
WHERE nome IS NOT NULL
  AND LENGTH(cpf) = 11
  AND data_nascimento IS NOT NULL
  AND nacionalidade IS NOT NULL
RETURNING cod_passageiro, nome, cpf, nacionalidade, data_nascimento;
