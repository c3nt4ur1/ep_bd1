SELECT cod_passageiro, nome, nacionalidade, data_nascimento FROM passageiros
WHERE CAST(cod_passageiro AS TEXT) = NULLIF(?, '')
   OR nome ILIKE NULLIF(?, '');