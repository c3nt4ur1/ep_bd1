-- Migrações aplicadas depois de entities_setup.sql (e de sample_data.sql, quando usado).
-- O script é idempotente: pode ser executado várias vezes sem erro e sem duplicar
-- objetos. Ver specs/01-infraestrutura.md (seções 1.3 a 1.5).

-- ---------------------------------------------------------------------------
-- 1.3 Geração de IDs
-- ---------------------------------------------------------------------------
-- As chaves inteiras não tinham sequência. Cada execução reposiciona a sequência
-- logo após o maior código existente, para continuar funcionando depois de
-- cargas com IDs explícitos (como sample_data.sql).

CREATE SEQUENCE IF NOT EXISTS seq_status_voo OWNED BY status_voo.cod_status_voo;
SELECT setval('seq_status_voo',
              COALESCE((SELECT MAX(cod_status_voo) FROM status_voo), 0) + 1, false);
ALTER TABLE status_voo ALTER COLUMN cod_status_voo SET DEFAULT nextval('seq_status_voo');

CREATE SEQUENCE IF NOT EXISTS seq_status_aeronave OWNED BY status_aeronave.cod_status_aeronave;
SELECT setval('seq_status_aeronave',
              COALESCE((SELECT MAX(cod_status_aeronave) FROM status_aeronave), 0) + 1, false);
ALTER TABLE status_aeronave ALTER COLUMN cod_status_aeronave SET DEFAULT nextval('seq_status_aeronave');

CREATE SEQUENCE IF NOT EXISTS seq_manutencao_aeronave OWNED BY manutencao_aeronave.cod_manutencao;
SELECT setval('seq_manutencao_aeronave',
              COALESCE((SELECT MAX(cod_manutencao) FROM manutencao_aeronave), 0) + 1, false);
ALTER TABLE manutencao_aeronave ALTER COLUMN cod_manutencao SET DEFAULT nextval('seq_manutencao_aeronave');

CREATE SEQUENCE IF NOT EXISTS seq_passageiro OWNED BY passageiros.cod_passageiro;
SELECT setval('seq_passageiro',
              COALESCE((SELECT MAX(cod_passageiro) FROM passageiros), 0) + 1, false);
ALTER TABLE passageiros ALTER COLUMN cod_passageiro SET DEFAULT nextval('seq_passageiro');

-- ---------------------------------------------------------------------------
-- 1.5 Colunas e restrições adicionais
-- ---------------------------------------------------------------------------

-- Horário de embarque do voo (decisão 1 do README das specs).
ALTER TABLE voo ADD COLUMN IF NOT EXISTS datahora_embarque TIMESTAMP;

-- Um assento não pode ser ocupado por dois passageiros ativos no mesmo voo.
CREATE UNIQUE INDEX IF NOT EXISTS ux_passageiro_voo_assento
    ON passageiro_voo (cod_voo, datahora_estimado_partida, assento)
    WHERE assento IS NOT NULL AND status <> 'cancelado';

-- Uma aeronave tem no máximo uma manutenção em aberto.
CREATE UNIQUE INDEX IF NOT EXISTS ux_manutencao_aberta
    ON manutencao_aeronave (cod_aeronave)
    WHERE data_fim IS NULL;

-- Coerência de horários. Se os dados existentes violarem a regra, a restrição é
-- criada como NOT VALID: vale para novas linhas sem rejeitar as antigas.
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ck_voo_horario_estimado') THEN
        BEGIN
            ALTER TABLE voo ADD CONSTRAINT ck_voo_horario_estimado
                CHECK (datahora_estimado_chegada > datahora_estimado_partida);
        EXCEPTION WHEN check_violation THEN
            ALTER TABLE voo ADD CONSTRAINT ck_voo_horario_estimado
                CHECK (datahora_estimado_chegada > datahora_estimado_partida) NOT VALID;
        END;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ck_manutencao_periodo') THEN
        BEGIN
            ALTER TABLE manutencao_aeronave ADD CONSTRAINT ck_manutencao_periodo
                CHECK (data_fim IS NULL OR data_fim >= data_inicio);
        EXCEPTION WHEN check_violation THEN
            ALTER TABLE manutencao_aeronave ADD CONSTRAINT ck_manutencao_periodo
                CHECK (data_fim IS NULL OR data_fim >= data_inicio) NOT VALID;
        END;
    END IF;
END
$$;

-- ---------------------------------------------------------------------------
-- Índices para as consultas por data, aeroporto, aeronave e voo
-- ---------------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS ix_voo_partida ON voo (datahora_estimado_partida);
CREATE INDEX IF NOT EXISTS ix_voo_origem ON voo (cod_aeroporto_origem, datahora_estimado_partida);
CREATE INDEX IF NOT EXISTS ix_voo_destino ON voo (cod_aeroporto_destino, datahora_estimado_chegada);
CREATE INDEX IF NOT EXISTS ix_voo_aeronave ON voo (cod_aeronave, datahora_estimado_partida);
CREATE INDEX IF NOT EXISTS ix_status_voo_voo
    ON status_voo (cod_voo, datahora_estimado_partida, datahora);
CREATE INDEX IF NOT EXISTS ix_status_aeronave_aeronave
    ON status_aeronave (cod_aeronave, datahora);
CREATE INDEX IF NOT EXISTS ix_manutencao_aeronave_aeronave
    ON manutencao_aeronave (cod_aeronave, data_inicio);
CREATE INDEX IF NOT EXISTS ix_passageiro_voo_voo
    ON passageiro_voo (cod_voo, datahora_estimado_partida);
CREATE INDEX IF NOT EXISTS ix_bagagem_passageiro_voo
    ON bagagem (cod_passageiro, cod_voo, datahora_estimado_partida);
CREATE INDEX IF NOT EXISTS ix_bagagem_voo
    ON bagagem (cod_voo, datahora_estimado_partida);

-- ---------------------------------------------------------------------------
-- 1.4 Views de status atual
-- ---------------------------------------------------------------------------
-- O status atual é o registro mais recente; empates no horário são resolvidos
-- pelo maior código (o registro inserido por último).

CREATE OR REPLACE VIEW vw_status_atual_voo AS
SELECT DISTINCT ON (cod_voo, datahora_estimado_partida)
       cod_voo, datahora_estimado_partida, status, datahora, descricao
FROM status_voo
ORDER BY cod_voo, datahora_estimado_partida, datahora DESC, cod_status_voo DESC;

CREATE OR REPLACE VIEW vw_status_atual_aeronave AS
SELECT DISTINCT ON (cod_aeronave) cod_aeronave, status, datahora
FROM status_aeronave
ORDER BY cod_aeronave, datahora DESC, cod_status_aeronave DESC;
