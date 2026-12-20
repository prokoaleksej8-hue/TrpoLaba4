const router = require('express').Router();
const pool = require('../db');
const { ApiError } = require('../errors');
const { requireRoles } = require('../middleware/auth');

router.get('/', requireRoles('OPERATOR', 'ADMIN'), async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, full_name AS "fullName", callsign, email, operation_id AS "operationId"
       FROM accounts WHERE role = 'USER' ORDER BY full_name`
    );
    res.json({ data: rows });
  } catch (e) { next(e); }
});

router.patch('/:accountId', requireRoles('OPERATOR', 'ADMIN'), async (req, res, next) => {
  try {
    const { callsign, operationId } = req.body || {};
    const fields = []; const vals = []; let i = 1;
    if (callsign !== undefined) { fields.push(`callsign = $${i++}`); vals.push(callsign); }
    if (operationId !== undefined) {
      fields.push(`operation_id = $${i++}`, `operation_assigned_at = ${operationId ? 'now()' : 'NULL'}`);
      vals.push(operationId);
    }
    if (!fields.length) throw new ApiError(400, 'VALIDATION_ERROR', 'Пустой набор изменений');
    fields.push('updated_at = now()'); vals.push(req.params.accountId);
    const { rows } = await pool.query(
      `UPDATE accounts SET ${fields.join(', ')} WHERE id = $${i} AND role = 'USER' RETURNING id, callsign, operation_id AS "operationId"`,
      vals
    );
    if (!rows[0]) throw new ApiError(404, 'ACCOUNT_NOT_FOUND', 'Пользователь не найден');
    res.json({ data: rows[0] });
  } catch (e) { next(e); }
});

module.exports = router;