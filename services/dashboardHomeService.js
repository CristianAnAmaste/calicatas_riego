'use strict';

const { sql, poolPromise } = require('../db');

const isTrue = (value) => value === 1 || value === true || value === '1';

function formatDate(value) {
  if (!value) return null;

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  return date.toISOString().slice(0, 10);
}

function buildUnavailableCard({ tipo, titulo, detalle }) {
  return {
    tipo,
    titulo,
    valor: 'Sin informacion',
    detalle,
    estado: 'warning',
  };
}

function getUsuarioId(usuario) {
  const parsed = Number.parseInt(usuario?.id ?? usuario?.id_usuario, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

async function resolverAlcanceCalicatas(usuario) {
  if (isTrue(usuario?.es_admin)) {
    return { tipo: 'global' };
  }

  const idUsuario = getUsuarioId(usuario);
  if (!idUsuario) {
    console.warn('Usuario no admin sin id valido para resolver alcance de calicatas.');
    return { tipo: 'fundos', idUsuario: null, fundos: [] };
  }

  const pool = await poolPromise;
  const result = await pool.request()
    .input('id_usuario', sql.Int, idUsuario)
    .query(`
      SELECT DISTINCT gen_fundo
      FROM usuario_fundo
      WHERE id_usuario = @id_usuario
      ORDER BY gen_fundo;
    `);

  const fundos = result.recordset
    .map(row => Number(row.gen_fundo))
    .filter(Number.isInteger);

  if (!fundos.length) {
    console.warn(`Usuario ${idUsuario} sin fundos asignados para resumen de calicatas.`);
  }

  return { tipo: 'fundos', idUsuario, fundos };
}

function getCalicatasScopeJoin(alcance) {
  if (alcance?.tipo !== 'fundos') return '';

  return `
      INNER JOIN usuario_fundo UF
        ON UF.gen_fundo = C.gen_fundo
       AND UF.id_usuario = @id_usuario
    `;
}

function createCalicatasRequest(pool, alcance) {
  const request = pool.request();
  if (alcance?.tipo === 'fundos') {
    request.input('id_usuario', sql.Int, alcance.idUsuario);
  }
  return request;
}

function buildSinFundosCards() {
  return [
    {
      tipo: 'calicatas',
      titulo: 'Calicatas registradas',
      valor: 'Sin fundos asignados',
      detalle: 'No hay alcance configurado',
      estado: 'warning',
      icono: 'bi-moisture',
    },
    {
      tipo: 'calicatas',
      titulo: 'Ultima calicata',
      valor: 'Sin informacion',
      detalle: 'Sin fundos asignados',
      estado: 'warning',
      icono: 'bi-calendar-check',
    },
    {
      tipo: 'calicatas',
      titulo: 'Calicatas del mes',
      valor: 'Sin informacion',
      detalle: 'Sin fundos asignados',
      estado: 'warning',
      icono: 'bi-calendar3',
    },
  ];
}

async function getResumenCalicatas(usuario) {
  const alcance = await resolverAlcanceCalicatas(usuario);

  if (alcance.tipo === 'fundos' && !alcance.fundos.length) {
    return buildSinFundosCards();
  }

  const pool = await poolPromise;
  const scopeJoin = getCalicatasScopeJoin(alcance);
  const detalleAlcance = alcance.tipo === 'global'
    ? 'Vista global'
    : 'Datos de tus fundos asignados';

  const [totalResult, mesResult, ultimaResult] = await Promise.all([
    createCalicatasRequest(pool, alcance).query(`
      SELECT COUNT(DISTINCT C.id_calicata) AS total
      FROM VW_Calicatas_PBI C
      ${scopeJoin};
    `),
    createCalicatasRequest(pool, alcance).query(`
      SELECT COUNT(DISTINCT C.id_calicata) AS total
      FROM VW_Calicatas_PBI C
      ${scopeJoin}
      WHERE C.fecha >= DATEFROMPARTS(YEAR(GETDATE()), MONTH(GETDATE()), 1)
        AND C.fecha < DATEADD(MONTH, 1, DATEFROMPARTS(YEAR(GETDATE()), MONTH(GETDATE()), 1));
    `),
    createCalicatasRequest(pool, alcance).query(`
      SELECT TOP 1
        C.id_calicata,
        C.fecha,
        C.nombre_campo,
        C.nombre_cuartel
      FROM VW_Calicatas_PBI C
      ${scopeJoin}
      ORDER BY C.fecha DESC, C.id_calicata DESC;
    `),
  ]);

  const ultima = ultimaResult.recordset[0] || null;
  const fechaUltima = formatDate(ultima?.fecha);
  const detalleUltima = ultima
    ? [ultima.nombre_campo, ultima.nombre_cuartel, fechaUltima].filter(Boolean).join(' / ')
    : 'Sin registros disponibles';

  return [
    {
      tipo: 'calicatas',
      titulo: 'Calicatas registradas',
      valor: Number(totalResult.recordset[0]?.total || 0).toLocaleString('es-CL'),
      detalle: `Total unico registrado | ${detalleAlcance}`,
      icono: 'bi-moisture',
    },
    {
      tipo: 'calicatas',
      titulo: 'Ultima calicata',
      valor: ultima ? `#${ultima.id_calicata}` : 'Sin registros',
      detalle: detalleUltima,
      icono: 'bi-calendar-check',
    },
    {
      tipo: 'calicatas',
      titulo: 'Calicatas del mes',
      valor: Number(mesResult.recordset[0]?.total || 0).toLocaleString('es-CL'),
      detalle: `Segun fecha de calicata | ${detalleAlcance}`,
      icono: 'bi-calendar3',
    },
  ];
}

async function getResumenMonitoreo() {
  const pool = await poolPromise;

  const [totalResult, mesResult, ultimaResult] = await Promise.all([
    pool.request().query(`
      SELECT COUNT(*) AS total
      FROM dbo.moni_cabeceramonitoreo;
    `),
    pool.request().query(`
      SELECT COUNT(*) AS total
      FROM dbo.moni_cabeceramonitoreo
      WHERE fecha_monitoreo >= DATEFROMPARTS(YEAR(GETDATE()), MONTH(GETDATE()), 1)
        AND fecha_monitoreo < DATEADD(MONTH, 1, DATEFROMPARTS(YEAR(GETDATE()), MONTH(GETDATE()), 1));
    `),
    pool.request().query(`
      SELECT TOP 1
        MC.id_monitoreo,
        MC.fecha_monitoreo,
        C.Nombre AS nombre_campo,
        COALESCE(MC.codigo_cuartel, Q.CODIGO) AS codigo_cuartel
      FROM dbo.moni_cabeceramonitoreo MC
      LEFT JOIN dbo.GEN_CAMPO C ON C.gen_campo = MC.gen_campo
      LEFT JOIN dbo.GEN_CUARTEL Q ON Q.gen_cuartel = MC.gen_cuartel
      ORDER BY MC.fecha_monitoreo DESC, MC.id_monitoreo DESC;
    `),
  ]);

  const ultimo = ultimaResult.recordset[0] || null;
  const fechaUltimo = formatDate(ultimo?.fecha_monitoreo);
  const detalleUltimo = ultimo
    ? [ultimo.nombre_campo, ultimo.codigo_cuartel, fechaUltimo].filter(Boolean).join(' / ')
    : 'Sin registros disponibles';

  return [
    {
      tipo: 'monitoreo',
      titulo: 'Monitoreos registrados',
      valor: Number(totalResult.recordset[0]?.total || 0).toLocaleString('es-CL'),
      detalle: 'Total de monitoreos',
      icono: 'bi-shield-check',
    },
    {
      tipo: 'monitoreo',
      titulo: 'Ultimo monitoreo',
      valor: ultimo ? `#${ultimo.id_monitoreo}` : 'Sin registros',
      detalle: detalleUltimo,
      icono: 'bi-calendar-check',
    },
    {
      tipo: 'monitoreo',
      titulo: 'Monitoreos del mes',
      valor: Number(mesResult.recordset[0]?.total || 0).toLocaleString('es-CL'),
      detalle: 'Segun fecha de monitoreo',
      icono: 'bi-calendar3',
    },
  ];
}

async function safeLoadCards(loader, fallbackCard, logLabel) {
  try {
    return await loader();
  } catch (error) {
    console.error(`Error obteniendo resumen home ${logLabel}:`, error);
    return [fallbackCard];
  }
}

async function getDashboardResumenHome(usuario) {
  const canCalicatas = Boolean(usuario) && !isTrue(usuario.es_monitoreo);
  const canMonitoreo = Boolean(usuario) && isTrue(usuario.es_monitoreo);
  const isAdmin = Boolean(usuario) && isTrue(usuario.es_admin);

  const tasks = [];

  if (isAdmin || canCalicatas) {
    tasks.push(safeLoadCards(
      () => getResumenCalicatas(usuario),
      buildUnavailableCard({
        tipo: 'calicatas',
        titulo: 'Resumen de calicatas',
        detalle: 'No se pudo cargar en este momento',
      }),
      'calicatas'
    ));
  }

  if (isAdmin || canMonitoreo) {
    tasks.push(safeLoadCards(
      getResumenMonitoreo,
      buildUnavailableCard({
        tipo: 'monitoreo',
        titulo: 'Resumen de monitoreo',
        detalle: 'No se pudo cargar en este momento',
      }),
      'monitoreo'
    ));
  }

  const groups = await Promise.all(tasks);
  const cards = groups.flat();

  return cards.length ? { cards } : null;
}

module.exports = {
  getDashboardResumenHome,
};
