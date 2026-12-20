const router = require('express').Router();
const bcrypt = require('bcryptjs');
const pool = require('../db');
const { ApiError } = require('../errors');
const { requireRoles } = require('../middleware/auth');

router.get('/', requireRoles('ADMIN'), async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, full_name AS "fullName", callsign, email, is_blocked AS "isBlocked"
       FROM accounts WHERE role = 'OPERATOR' ORDER BY full_name`
    );
    res.json({ data: rows });
  } catch (e) { next(e); }
});

router.get('/:accountId', requireRoles('ADMIN'), async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, full_name AS "fullName", callsign, email, is_blocked AS "isBlocked", created_at AS "createdAt"
       FROM accounts WHERE id = $1 AND role = 'OPERATOR'`,
      [req.params.accountId]
    );
    if (!rows[0]) throw new ApiError(404, 'ACCOUNT_NOT_FOUND', 'Оператор не найден');
    res.json({ data: rows[0] });
  } catch (e) { next(e); }
});

router.post('/', requireRoles('ADMIN'), async (req, res, next) => {
  try {
    const { email, password, fullName, callsign } = req.body || {};
    if (!email || !password || !fullName || !callsign) throw new ApiError(400, 'VALIDATION_ERROR', 'Не все поля переданы');
    const hash = await bcrypt.hash(password, 10);
    const { rows } = await pool.query(
      `INSERT INTO accounts (email, password_hash, full_name, callsign, role, email_confirmed)
       VALUES ($1, $2, $3, $4, 'OPERATOR', true) RETURNING id, email, role, email_confirmed AS "emailConfirmed"`,
      [email.trim().toLowerCase(), hash, fullName.trim(), callsign.trim()]
    );
    res.status(201).json({ data: rows[0] });
  } catch (e) { next(e); }
});

router.patch('/:accountId', requireRoles('ADMIN'), async (req, res, next) => {
  try {
    const { fullName, email, callsign, password } = req.body || {};
    const fields = []; const vals = []; let i = 1;
    if (fullName !== undefined) { fields.push(`full_name = $${i++}`); vals.push(fullName); }
    if (email !== undefined) { fields.push(`email = $${i++}`); vals.push(email.trim().toLowerCase()); }
    if (callsign !== undefined) { fields.push(`callsign = $${i++}`); vals.push(callsign); }
    if (password !== undefined) { fields.push(`password_hash = $${i++}`); vals.push(await bcrypt.hash(password, 10)); }
    if (!fields.length) throw new ApiError(400, 'VALIDATION_ERROR', 'Пустой набор изменений');
    fields.push('updated_at = now()'); vals.push(req.params.accountId);
    const { rows } = await pool.query(
      `UPDATE accounts SET ${fields.join(', ')} WHERE id = $${i} AND role = 'OPERATOR' RETURNING id, full_name AS "fullName", email, callsign`,
      vals
    );
    if (!rows[0]) throw new ApiError(404, 'ACCOUNT_NOT_FOUND', 'Оператор не найден');
    res.json({ data: rows[0] });
  } catch (e) { next(e); }
});

router.patch('/:accountId/block', requireRoles('ADMIN'), async (req, res, next) => {
  try {
    if (typeof req.body?.blocked !== 'boolean') throw new ApiError(400, 'VALIDATION_ERROR', 'blocked должен быть boolean');
    const { rows } = await pool.query(
      `UPDATE accounts SET is_blocked = $1, is_logged_in = CASE WHEN $1 THEN false ELSE is_logged_in END, updated_at = now()
       WHERE id = $2 AND role = 'OPERATOR' RETURNING id, is_blocked AS "isBlocked"`,
      [req.body.blocked, req.params.accountId]
    );
    if (!rows[0]) throw new ApiError(404, 'ACCOUNT_NOT_FOUND', 'Оператор не найден');
    res.json({ data: rows[0] });
  } catch (e) { next(e); }
});

module.exports = router;