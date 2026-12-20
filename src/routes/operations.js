const router = require('express').Router();
const pool = require('../db');
const { ApiError } = require('../errors');
const { requireAuth, requireRoles } = require('../middleware/auth');
const { calcCompletionPercent } = require('../services/completion');

const OP_TRANSITIONS = {
  DRAFT: ['PENDING'],
  PENDING: ['ACTIVE', 'DRAFT'],
  ACTIVE: ['PAUSED', 'COMPLETED', 'FAILED'],
  PAUSED: ['ACTIVE'],
  COMPLETED: [],
  FAILED: [],
};

function canViewOp(user, op) {
  if (op.secrecy_code === 'OPEN') return true;
  if (!user) return false;
  if (user.role === 'OPERATOR' || user.role === 'ADMIN') return true;
  return user.role === 'USER' && user.operation_id === op.id;
}

async function fetchOperationDetails(operationId, user) {
  const { rows } = await pool.query(
    `SELECT o.*, tl.title AS threat_title, sl.title AS secrecy_title, os.title AS status_title
     FROM operations o
     JOIN threat_levels tl ON tl.code = o.threat_level_code
     JOIN secrecy_levels sl ON sl.code = o.secrecy_code
     JOIN operation_statuses os ON os.code = o.status_code
     WHERE o.id = $1`,
    [operationId]
  );
  const o = rows[0];
  if (!o) throw new ApiError(404, 'OPERATION_NOT_FOUND', 'Операция не найдена');
  if (!canViewOp(user, o)) throw new ApiError(403, 'FORBIDDEN', 'Операция закрыта для роли');

  const percent = await calcCompletionPercent(o.id, o.status_code);
  const payload = {
    id: o.id, codeName: o.code_name, title: o.title, description: o.description,
    threatLevel: { code: o.threat_level_code, title: o.threat_title },
    secrecy: { code: o.secrecy_code, title: o.secrecy_title },
    status: { code: o.status_code, title: o.status_title },
    startDate: o.start_date, plannedEndDate: o.planned_end_date, actualEndDate: o.actual_end_date,
    completionPercent: percent,
  };
  if (user) {
    payload.stages = (await pool.query(
      `SELECT s.id, s.number, s.title, s.description, s.status_code, ss.title AS status_title, ss.weight_percent
       FROM stages s JOIN stage_statuses ss ON ss.code = s.status_code
       WHERE s.operation_id = $1 ORDER BY s.number`,
      [o.id]
    )).rows;
    payload.team = (await pool.query(
      `SELECT id AS "accountId", full_name AS "fullName", callsign, operation_assigned_at AS "assignedAt"
       FROM accounts WHERE operation_id = $1`,
      [o.id]
    )).rows;
  }
  return payload;
}

router.get('/', async (req, res, next) => {
  try {
    const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100);
    const offset = Math.max(Number(req.query.offset) || 0, 0);
    const { rows } = await pool.query(
      `SELECT o.*, tl.title AS threat_title, sl.title AS secrecy_title, os.title AS status_title
       FROM operations o
       JOIN threat_levels tl ON tl.code = o.threat_level_code
       JOIN secrecy_levels sl ON sl.code = o.secrecy_code
       JOIN operation_statuses os ON os.code = o.status_code
       ORDER BY o.created_at DESC LIMIT $1 OFFSET $2`,
      [limit, offset]
    );
    const visible = rows.filter((o) => canViewOp(req.user, o));
    const data = await Promise.all(visible.map(async (o) => ({
      id: o.id, codeName: o.code_name, title: o.title,
      threatLevel: { code: o.threat_level_code, title: o.threat_title },
      secrecy: { code: o.secrecy_code, title: o.secrecy_title },
      status: { code: o.status_code, title: o.status_title },
      startDate: o.start_date, plannedEndDate: o.planned_end_date, actualEndDate: o.actual_end_date,
      completionPercent: await calcCompletionPercent(o.id, o.status_code),
    })));
    res.json({ data });
  } catch (e) { next(e); }
});

router.get('/:operationId', async (req, res, next) => {
  try {
    const payload = await fetchOperationDetails(req.params.operationId, req.user);
    res.json({ data: payload });
  } catch (e) { next(e); }
});

router.post('/', requireRoles('ADMIN'), async (req, res, next) => {
  try {
    const { codeName, title, description, threatLevelCode, secrecyCode, plannedEndDate } = req.body || {};
    if (!codeName || !title || !description || !threatLevelCode || !secrecyCode || !plannedEndDate) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Не все обязательные поля переданы');
    }
    const dup = await pool.query('SELECT 1 FROM operations WHERE code_name = $1', [codeName]);
    if (dup.rowCount) throw new ApiError(409, 'CODE_NAME_ALREADY_EXISTS', 'Кодовое имя занято');
    const { rows } = await pool.query(
      `INSERT INTO operations (code_name, title, description, threat_level_code, secrecy_code, status_code, planned_end_date)
       VALUES ($1, $2, $3, $4, $5, 'DRAFT', $6) RETURNING id, code_name, status_code, created_at`,
      [codeName, title, description, threatLevelCode, secrecyCode, plannedEndDate]
    );
    res.status(201).json({ data: { id: rows[0].id, codeName: rows[0].code_name, status: { code: 'DRAFT', title: 'Черновик' }, createdAt: rows[0].created_at } });
  } catch (e) { next(e); }
});

router.patch('/:operationId', requireRoles('ADMIN'), async (req, res, next) => {
  try {
    const { title, description, threatLevelCode, secrecyCode, plannedEndDate } = req.body || {};
    const fields = []; const vals = []; let i = 1;
    if (title !== undefined) { fields.push(`title = $${i++}`); vals.push(title); }
    if (description !== undefined) { fields.push(`description = $${i++}`); vals.push(description); }
    if (threatLevelCode !== undefined) { fields.push(`threat_level_code = $${i++}`); vals.push(threatLevelCode); }
    if (secrecyCode !== undefined) { fields.push(`secrecy_code = $${i++}`); vals.push(secrecyCode); }
    if (plannedEndDate !== undefined) { fields.push(`planned_end_date = $${i++}`); vals.push(plannedEndDate); }
    if (!fields.length) throw new ApiError(400, 'VALIDATION_ERROR', 'Пустой набор изменений');
    fields.push('updated_at = now()'); vals.push(req.params.operationId);
    const { rowCount } = await pool.query(`UPDATE operations SET ${fields.join(', ')} WHERE id = $${i}`, vals);
    if (!rowCount) throw new ApiError(404, 'OPERATION_NOT_FOUND', 'Операция не найдена');
    const payload = await fetchOperationDetails(req.params.operationId, req.user);
    res.json({ data: payload });
  } catch (e) { next(e); }
});

router.patch('/:operationId/status', requireRoles('OPERATOR', 'ADMIN'), async (req, res, next) => {
  try {
    const { statusCode } = req.body || {};
    const { rows } = await pool.query('SELECT id, status_code, start_date FROM operations WHERE id = $1', [req.params.operationId]);
    const op = rows[0];
    if (!op) throw new ApiError(404, 'OPERATION_NOT_FOUND', 'Операция не найдена');
    if (!(OP_TRANSITIONS[op.status_code] || []).includes(statusCode)) {
      throw new ApiError(409, 'INVALID_STATUS_TRANSITION', 'Недопустимый переход статуса');
    }
    const startDate = statusCode === 'ACTIVE' && !op.start_date ? new Date().toISOString().slice(0, 10) : op.start_date;
    const actualEnd = ['COMPLETED', 'FAILED'].includes(statusCode) ? new Date().toISOString().slice(0, 10) : null;
    await pool.query(
      'UPDATE operations SET status_code = $1, start_date = $2, actual_end_date = $3, updated_at = now() WHERE id = $4',
      [statusCode, startDate, actualEnd, op.id]
    );
    const percent = await calcCompletionPercent(op.id, statusCode);
    const t = (await pool.query('SELECT title FROM operation_statuses WHERE code = $1', [statusCode])).rows[0]?.title || statusCode;
    res.json({ data: { id: op.id, status: { code: statusCode, title: t }, actualEndDate: actualEnd, completionPercent: percent } });
  } catch (e) { next(e); }
});

router.delete('/:operationId', requireRoles('ADMIN'), async (req, res, next) => {
  try {
    const { rowCount } = await pool.query('DELETE FROM operations WHERE id = $1', [req.params.operationId]);
    if (!rowCount) throw new ApiError(404, 'OPERATION_NOT_FOUND', 'Операция не найдена');
    res.json({ data: { deleted: true } });
  } catch (e) { next(e); }
});

router.get('/:operationId/team', requireAuth, async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT id AS "accountId", full_name AS "fullName", callsign, operation_assigned_at AS "assignedAt"
       FROM accounts WHERE operation_id = $1`,
      [req.params.operationId]
    );
    res.json({ data: rows });
  } catch (e) { next(e); }
});

router.post('/:operationId/team', requireRoles('OPERATOR', 'ADMIN'), async (req, res, next) => {
  try {
    const { accountId } = req.body || {};
    const op = (await pool.query('SELECT id FROM operations WHERE id = $1', [req.params.operationId])).rows[0];
    if (!op) throw new ApiError(404, 'OPERATION_NOT_FOUND', 'Операция не найдена');
    const acc = (await pool.query("SELECT id, operation_id FROM accounts WHERE id = $1 AND role = 'USER'", [accountId])).rows[0];
    if (!acc) throw new ApiError(404, 'ACCOUNT_NOT_FOUND', 'Агент не найден');
    if (acc.operation_id === op.id) throw new ApiError(409, 'AGENT_ALREADY_ASSIGNED', 'Агент уже закреплён');
    await pool.query('UPDATE accounts SET operation_id = $1, operation_assigned_at = now(), updated_at = now() WHERE id = $2', [op.id, accountId]);
    res.status(201).json({ data: { accountId, operationId: op.id, assignedAt: new Date().toISOString() } });
  } catch (e) { next(e); }
});

router.delete('/:operationId/team/:accountId', requireRoles('OPERATOR', 'ADMIN'), async (req, res, next) => {
  try {
    const { rowCount } = await pool.query(
      'UPDATE accounts SET operation_id = NULL, operation_assigned_at = NULL, updated_at = now() WHERE id = $1 AND operation_id = $2',
      [req.params.accountId, req.params.operationId]
    );
    if (!rowCount) throw new ApiError(404, 'AGENT_NOT_ASSIGNED', 'Агент не закреплён за операцией');
    res.json({ data: { unassigned: true } });
  } catch (e) { next(e); }
});

module.exports = router;