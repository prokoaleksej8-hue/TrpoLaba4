const pool = require('../db');

async function calcCompletionPercent(operationId, statusCode) {
  if (statusCode !== 'ACTIVE') return null;
  const { rows } = await pool.query(
    `SELECT ss.weight_percent
     FROM stages s JOIN stage_statuses ss ON ss.code = s.status_code
     WHERE s.operation_id = $1`,
    [operationId]
  );
  if (!rows.length) return null;
  const sum = rows.reduce((acc, r) => acc + Number(r.weight_percent), 0);
  return Math.round(sum / rows.length);
}

module.exports = { calcCompletionPercent };