IF OBJECT_ID('dbo.grupo_fenologico', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.grupo_fenologico (
    id_grupo_fenologico INT IDENTITY(1,1) PRIMARY KEY,
    nombre_grupo VARCHAR(100) NOT NULL,
    descripcion VARCHAR(255) NULL,
    estado BIT NOT NULL DEFAULT 1
  );
END;

IF OBJECT_ID('dbo.gen_especie_grupo_fenologico', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.gen_especie_grupo_fenologico (
    id INT IDENTITY(1,1) PRIMARY KEY,
    gen_especie INT NOT NULL,
    id_grupo_fenologico INT NOT NULL,
    estado BIT NOT NULL DEFAULT 1
  );
END;

IF OBJECT_ID('dbo.grupo_fenologico_estado', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.grupo_fenologico_estado (
    id INT IDENTITY(1,1) PRIMARY KEY,
    id_grupo_fenologico INT NOT NULL,
    id_estadofenologico INT NOT NULL,
    orden INT NULL,
    estado BIT NOT NULL DEFAULT 1
  );
END;

IF NOT EXISTS (
  SELECT 1
  FROM sys.indexes
  WHERE name = 'UX_grupo_fenologico_nombre_grupo'
    AND object_id = OBJECT_ID('dbo.grupo_fenologico')
)
BEGIN
  CREATE UNIQUE INDEX UX_grupo_fenologico_nombre_grupo
    ON dbo.grupo_fenologico (nombre_grupo);
END;

IF NOT EXISTS (
  SELECT 1
  FROM sys.indexes
  WHERE name = 'UX_gen_especie_grupo_fenologico'
    AND object_id = OBJECT_ID('dbo.gen_especie_grupo_fenologico')
)
BEGIN
  CREATE UNIQUE INDEX UX_gen_especie_grupo_fenologico
    ON dbo.gen_especie_grupo_fenologico (gen_especie, id_grupo_fenologico);
END;

IF NOT EXISTS (
  SELECT 1
  FROM sys.indexes
  WHERE name = 'UX_grupo_fenologico_estado'
    AND object_id = OBJECT_ID('dbo.grupo_fenologico_estado')
)
BEGIN
  CREATE UNIQUE INDEX UX_grupo_fenologico_estado
    ON dbo.grupo_fenologico_estado (id_grupo_fenologico, id_estadofenologico);
END;

IF NOT EXISTS (SELECT 1 FROM dbo.grupo_fenologico WHERE nombre_grupo = 'UVA_DE_MESA')
BEGIN
  INSERT INTO dbo.grupo_fenologico (nombre_grupo, descripcion)
  VALUES ('UVA_DE_MESA', 'Estados fenologicos para uva de mesa');
END;

IF NOT EXISTS (SELECT 1 FROM dbo.grupo_fenologico WHERE nombre_grupo = 'FRUTAL_PERSISTENTE')
BEGIN
  INSERT INTO dbo.grupo_fenologico (nombre_grupo, descripcion)
  VALUES ('FRUTAL_PERSISTENTE', 'Estados fenologicos para frutales persistentes');
END;

UPDATE dbo.grupo_fenologico
SET estado = 1
WHERE nombre_grupo IN ('UVA_DE_MESA', 'FRUTAL_PERSISTENTE');

IF NOT EXISTS (
  SELECT 1
  FROM dbo.estado_fenologico
  WHERE nom_estadofenologico = N'Crecimiento de fruto'
)
BEGIN
  INSERT INTO dbo.estado_fenologico (nom_estadofenologico)
  VALUES (N'Crecimiento de fruto');
END;

IF NOT EXISTS (
  SELECT 1
  FROM dbo.estado_fenologico
  WHERE nom_estadofenologico = N'Maduración'
)
BEGIN
  INSERT INTO dbo.estado_fenologico (nom_estadofenologico)
  VALUES (N'Maduración');
END;

INSERT INTO dbo.gen_especie_grupo_fenologico (gen_especie, id_grupo_fenologico)
SELECT ge.Gen_especie, gf.id_grupo_fenologico
FROM dbo.GEN_ESPECIE ge
INNER JOIN dbo.grupo_fenologico gf ON gf.nombre_grupo = 'UVA_DE_MESA'
WHERE UPPER(LTRIM(RTRIM(ge.Nombre))) = 'UVA DE MESA'
  AND NOT EXISTS (
    SELECT 1
    FROM dbo.gen_especie_grupo_fenologico gegf
    WHERE gegf.gen_especie = ge.Gen_especie
      AND gegf.id_grupo_fenologico = gf.id_grupo_fenologico
  );

INSERT INTO dbo.gen_especie_grupo_fenologico (gen_especie, id_grupo_fenologico)
SELECT ge.Gen_especie, gf.id_grupo_fenologico
FROM dbo.GEN_ESPECIE ge
INNER JOIN dbo.grupo_fenologico gf ON gf.nombre_grupo = 'FRUTAL_PERSISTENTE'
WHERE UPPER(LTRIM(RTRIM(ge.Nombre))) IN ('PALTOS', 'MANDARINA')
  AND NOT EXISTS (
    SELECT 1
    FROM dbo.gen_especie_grupo_fenologico gegf
    WHERE gegf.gen_especie = ge.Gen_especie
      AND gegf.id_grupo_fenologico = gf.id_grupo_fenologico
  );

UPDATE gegf
SET estado = 1
FROM dbo.gen_especie_grupo_fenologico gegf
INNER JOIN dbo.GEN_ESPECIE ge ON ge.Gen_especie = gegf.gen_especie
INNER JOIN dbo.grupo_fenologico gf ON gf.id_grupo_fenologico = gegf.id_grupo_fenologico
WHERE (
    gf.nombre_grupo = 'UVA_DE_MESA'
    AND UPPER(LTRIM(RTRIM(ge.Nombre))) = 'UVA DE MESA'
  )
  OR (
    gf.nombre_grupo = 'FRUTAL_PERSISTENTE'
    AND UPPER(LTRIM(RTRIM(ge.Nombre))) IN ('PALTOS', 'MANDARINA')
  );

DECLARE @EstadosUva TABLE (nombre NVARCHAR(100) NOT NULL);

INSERT INTO @EstadosUva (nombre)
VALUES
  (N'Receso'),
  (N'Yema Algodonosa'),
  (N'Puntas Verdes'),
  (N'Brotación'),
  (N'Floración'),
  (N'Cuaja'),
  (N'Pinta'),
  (N'Cosecha'),
  (N'Post Cosecha'),
  (N'Caliptra Cuarteada'),
  (N'Crecimiento de baya'),
  (N'Formacion'),
  (N'Pre flor'),
  (N'Pre cosecha');

INSERT INTO dbo.grupo_fenologico_estado (id_grupo_fenologico, id_estadofenologico)
SELECT gf.id_grupo_fenologico, ef.id_estadofenologico
FROM @EstadosUva estados
INNER JOIN dbo.estado_fenologico ef
  ON ef.nom_estadofenologico = estados.nombre
INNER JOIN dbo.grupo_fenologico gf
  ON gf.nombre_grupo = 'UVA_DE_MESA'
WHERE NOT EXISTS (
  SELECT 1
  FROM dbo.grupo_fenologico_estado gfe
  WHERE gfe.id_grupo_fenologico = gf.id_grupo_fenologico
    AND gfe.id_estadofenologico = ef.id_estadofenologico
);

UPDATE gfe
SET estado = 1
FROM dbo.grupo_fenologico_estado gfe
INNER JOIN dbo.grupo_fenologico gf ON gf.id_grupo_fenologico = gfe.id_grupo_fenologico
INNER JOIN dbo.estado_fenologico ef ON ef.id_estadofenologico = gfe.id_estadofenologico
INNER JOIN @EstadosUva estados ON estados.nombre = ef.nom_estadofenologico
WHERE gf.nombre_grupo = 'UVA_DE_MESA';

DECLARE @EstadosFrutalPersistente TABLE (nombre NVARCHAR(100) NOT NULL);

INSERT INTO @EstadosFrutalPersistente (nombre)
VALUES
  (N'Brotación'),
  (N'Floración'),
  (N'Cuaja'),
  (N'Crecimiento de fruto'),
  (N'Maduración'),
  (N'Cosecha'),
  (N'Receso');

INSERT INTO dbo.grupo_fenologico_estado (id_grupo_fenologico, id_estadofenologico)
SELECT gf.id_grupo_fenologico, ef.id_estadofenologico
FROM @EstadosFrutalPersistente estados
INNER JOIN dbo.estado_fenologico ef
  ON ef.nom_estadofenologico = estados.nombre
INNER JOIN dbo.grupo_fenologico gf
  ON gf.nombre_grupo = 'FRUTAL_PERSISTENTE'
WHERE NOT EXISTS (
  SELECT 1
  FROM dbo.grupo_fenologico_estado gfe
  WHERE gfe.id_grupo_fenologico = gf.id_grupo_fenologico
    AND gfe.id_estadofenologico = ef.id_estadofenologico
);

UPDATE gfe
SET estado = 1
FROM dbo.grupo_fenologico_estado gfe
INNER JOIN dbo.grupo_fenologico gf ON gf.id_grupo_fenologico = gfe.id_grupo_fenologico
INNER JOIN dbo.estado_fenologico ef ON ef.id_estadofenologico = gfe.id_estadofenologico
INNER JOIN @EstadosFrutalPersistente estados ON estados.nombre = ef.nom_estadofenologico
WHERE gf.nombre_grupo = 'FRUTAL_PERSISTENTE';
