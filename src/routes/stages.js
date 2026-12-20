const router = require('express').Router({ mergeParams: true });
const pool = require('../db');
const { ApiError } = require('../errors');
const { requireAuth, requireRoles } = require('../middleware/auth');
const { calcCompletionPercent } = require('../services/completion');

const USER_ALLOWED = { PLANNED: ['IN_PROGRESS'], IN_PROGRESS: ['REVIEW'] };
const STAFF_ALLOWED = { PLANNED: ['IN_PROGRESS', 'REVIEW', 'DONE'], IN_PROGRESS: ['REVIEW', 'DONE', 'PLANNED'], REVIEW: ['IN_PROGRESS', 'DONE'], DONE: [] };

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT s.id, s.number, s.title, s.status_code, ss.title AS status_title, ss.weight_percent AS "weightPercent"
       FROM stages s JOIN stage_statuses ss ON ss.code = s.status_code
       WHERE s.operation_id = $1 ORDER BY s.number`,
      [req.params.operationId]
    );
    res.json({ data: rows.map((r) => ({ id: r.id, number: r.number, title: r.title, status: { code: r.status_code, title: r.status_title }, weightPercent: r.weightPercent })) });
  } catch (e) { next(e); }
});

router.get('/:stageId', requireAuth, async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT s.id, s.operation_id AS "operationId", s.number, s.title, s.description, s.status_code, ss.title AS status_title, ss.weight_percent AS "weightPercent"
       FROM stages s JOIN stage_statuses ss ON ss.code = s.status_code
       WHERE s.id = $1 AND s.operation_id = $2`,
      [req.params.stageId, req.params.operationId]
    );
    if (!rows[0]) throw new ApiError(404, 'STAGE_NOT_FOUND', 'Этап не найден');
    const r = rows[0];
    res.json({ data: { id: r.id, operationId: r.operationId, number: r.number, title: r.title, description: r.description, status: { code: r.status_code, title: r.status_title }, weightPercent: r.weightPercent } });
  } catch (e) { next(e); }
});

router.post('/', requireRoles('OPERATOR', 'ADMIN'), async (req, res, next) => {
  try {
    const { number, title, description = '', statusCode = 'PLANNED' } = req.body || {};
    if (!number || !title) throw new ApiError(400, 'VALIDATION_ERROR', 'Нужны number и title');
    const dup = await pool.query('SELECT 1 FROM stages WHERE operation_id = $1 AND number = $2', [req.params.operationId, number]);
    if (dup.rowCount) throw new ApiError(409, 'STAGE_NUMBER_ALREADY_EXISTS', 'Номер этапа уже занят');
    const { rows } = await pool.query(
      'INSERT INTO stages (operation_id, number, title, description, status_code) VALUES ($1, $2, $3, $4, $5) RETURNING id, number, status_code',
      [req.params.operationId, number, title, description, statusCode]
    );
    const t = (await pool.query('SELECT title FROM stage_statuses WHERE code = $1', [statusCode])).rows[0]?.title || statusCode;
    res.status(201).json({ data: { id: rows[0].id, number: rows[0].number, status: { code: statusCode, title: t } } });
  } catch (e) { next(e); }
});

router.patch('/:stageId', requireRoles('OPERATOR', 'ADMIN'), async (req, res, next) => {
  try {
    const { number, title, description } = req.body || {};
    const fields = []; const vals = []; let i = 1;
    if (number !== undefined) { fields.push(`number = $${i++}`); vals.push(number); }
    if (title !== undefined) { fields.push(`title = $${i++}`); vals.push(title); }
    if (description !== undefined) { fields.push(`description = $${i++}`); vals.push(description); }
    if (!fields.length) throw new ApiError(400, 'VALIDATION_ERROR', 'Пустой набор изменений');
    fields.push('updated_at = now()'); vals.push(req.params.stageId, req.params.operationId);
    const { rows } = await pool.query(`UPDATE stages SET ${fields.join(', ')} WHERE id = $${i++} AND operation_id = $${i} RETURNING id`, vals);
    if (!rows[0]) throw new ApiError(404, 'STAGE_NOT_FOUND', 'Этап не найден');
    res.json({ data: { id: rows[0].id, updated: true } });
  } catch (e) { next(e); }
});

router.patch('/:stageId/status', requireAuth, async (req, res, next) => {
  try {
    const { operationId, stageId } = req.params;
    const { statusCode } = req.body || {};
    const op = (await pool.query('SELECT id, status_code FROM operations WHERE id = $1', [operationId])).rows[0];
    if (!op) throw new ApiError(404, 'OPERATION_NOT_FOUND', 'Операция не найдена');
    const st = (await pool.query('SELECT id, status_code FROM stages WHERE id = $1 AND operation_id = $2', [stageId, operationId])).rows[0];
    if (!st) throw new ApiError(404, 'STAGE_NOT_FOUND', 'Этап не найден');

    if (req.user.role === 'USER') {
      if (req.user.operation_id !== operationId || statusCode === 'DONE' || !(USER_ALLOWED[st.status_code] || []).includes(statusCode)) {
        throw new ApiError(403, 'FORBIDDEN', 'Переход запрещён для роли USER');
      }
    } else if (!(STAFF_ALLOWED[st.status_code] || []).includes(statusCode)) {
      throw new ApiError(409, 'STAGE_STATUS_TRANSITION_NOT_ALLOWED', 'Недопустимый переход этапа');
    }

    await pool.query('UPDATE stages SET status_code = $1, updated_at = now() WHERE id = $2', [statusCode, stageId]);
    const percent = await calcCompletionPercent(operationId, op.status_code);
    const t = (await pool.query('SELECT title FROM stage_statuses WHERE code = $1', [statusCode])).rows[0]?.title || statusCode;
    res.json({ data: { id: stageId, status: { code: statusCode, title: t }, operationCompletionPercent: percent } });
  } catch (e) { next(e); }
});

router.delete('/:stageId', requireRoles('OPERATOR', 'ADMIN'), async (req, res, next) => {
  try {
    const { rowCount } = await pool.query('DELETE FROM stages WHERE id = $1 AND operation_id = $2', [req.params.stageId, req.params.operationId]);
    if (!rowCount) throw new ApiError(404, 'STAGE_NOT_FOUND', 'Этап не найден');
    res.json({ data: { deleted: true } });
  } catch (e) { next(e); }
});

module.exports = router;