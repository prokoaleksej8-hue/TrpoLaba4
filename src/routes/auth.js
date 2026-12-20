const router = require('express').Router();
const bcrypt = require('bcryptjs');
const pool = require('../db');
const { ApiError } = require('../errors');
const { guestOnly, requireAuth } = require('../middleware/auth');

const strongPwd = (p) => typeof p === 'string' && p.length >= 8 && p.length <= 128 && /[A-Za-z]/.test(p) && /\d/.test(p);

router.post('/register', guestOnly, async (req, res, next) => {
  try {
    let { email, password, fullName, callsign } = req.body || {};
    email = String(email || '').trim().toLowerCase();
    fullName = String(fullName || '').trim();
    callsign = String(callsign || '').trim();
    const details = [];
    if (!email || !email.includes('@') || email.length > 320) details.push({ field: 'email', message: 'Некорректный email' });
    if (!strongPwd(password)) details.push({ field: 'password', message: 'Пароль: 8-128 символов, буква и цифра' });
    if (!fullName || fullName.length > 200) details.push({ field: 'fullName', message: 'Укажите ФИО' });
    if (callsign.length < 2 || callsign.length > 50) details.push({ field: 'callsign', message: 'Позывной: 2-50 символов' });
    if (details.length) throw new ApiError(400, 'VALIDATION_ERROR', 'Ошибка валидации', details);

    if ((await pool.query('SELECT 1 FROM accounts WHERE email = $1', [email])).rowCount) throw new ApiError(409, 'EMAIL_ALREADY_EXISTS', 'Email занят');
    if ((await pool.query('SELECT 1 FROM accounts WHERE callsign = $1', [callsign])).rowCount) throw new ApiError(409, 'CALLSIGN_ALREADY_EXISTS', 'Позывной занят');

    const hash = await bcrypt.hash(password, 10);
    const { rows } = await pool.query(
      `INSERT INTO accounts (email, password_hash, full_name, callsign, role, email_confirmed, is_logged_in)
       VALUES ($1, $2, $3, $4, 'USER', false, false) RETURNING id, email, email_confirmed`,
      [email, hash, fullName, callsign]
    );
    res.status(201).json({ data: { accountId: rows[0].id, email: rows[0].email, emailConfirmed: rows[0].email_confirmed } });
  } catch (e) { next(e); }
});

router.post('/confirm-email', guestOnly, async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!email) throw new ApiError(400, 'VALIDATION_ERROR', 'Email обязателен', [{ field: 'email', message: 'Пустой email' }]);
    const { rows } = await pool.query('SELECT id, email_confirmed FROM accounts WHERE email = $1', [email]);
    if (!rows[0]) throw new ApiError(404, 'ACCOUNT_NOT_FOUND', 'Аккаунт не найден');
    if (rows[0].email_confirmed) throw new ApiError(409, 'EMAIL_ALREADY_CONFIRMED', 'Email уже подтверждён');
    await pool.query('UPDATE accounts SET email_confirmed = true, updated_at = now() WHERE id = $1', [rows[0].id]);
    res.json({ data: { emailConfirmed: true } });
  } catch (e) { next(e); }
});

router.post('/login', guestOnly, async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    if (!email || !password) throw new ApiError(400, 'VALIDATION_ERROR', 'Нужны email и пароль');
    const { rows } = await pool.query('SELECT * FROM accounts WHERE email = $1', [email]);
    const acc = rows[0];
    if (!acc) throw new ApiError(401, 'INVALID_CREDENTIALS', 'Неверные данные');
    if (acc.is_blocked) throw new ApiError(403, 'ACCOUNT_BLOCKED', 'Учётная запись заблокирована');
    if (!acc.email_confirmed) throw new ApiError(403, 'EMAIL_NOT_CONFIRMED', 'Email не подтверждён');
    const ok = await bcrypt.compare(password, acc.password_hash);
    if (!ok) throw new ApiError(401, 'INVALID_CREDENTIALS', 'Неверные данные');
    await pool.query('UPDATE accounts SET is_logged_in = true, updated_at = now() WHERE id = $1', [acc.id]);
    res.json({ data: { id: acc.id, email: acc.email, fullName: acc.full_name, callsign: acc.callsign, role: acc.role } });
  } catch (e) { next(e); }
});

router.post('/password-reset', guestOnly, async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const newPassword = String(req.body?.newPassword || '');
    if (!email || !strongPwd(newPassword)) throw new ApiError(400, 'VALIDATION_ERROR', 'Неверные данные');
    const { rows } = await pool.query('SELECT id, email_confirmed FROM accounts WHERE email = $1', [email]);
    if (!rows[0]) throw new ApiError(404, 'ACCOUNT_NOT_FOUND', 'Аккаунт не найден');
    if (!rows[0].email_confirmed) throw new ApiError(403, 'EMAIL_NOT_CONFIRMED', 'Email не подтверждён');
    const hash = await bcrypt.hash(newPassword, 10);
    await pool.query('UPDATE accounts SET password_hash = $1, is_logged_in = false, updated_at = now() WHERE id = $2', [hash, rows[0].id]);
    res.json({ data: { passwordChanged: true } });
  } catch (e) { next(e); }
});

router.post('/logout', requireAuth, async (req, res, next) => {
  try {
    await pool.query('UPDATE accounts SET is_logged_in = false, updated_at = now() WHERE id = $1', [req.user.id]);
    res.json({ data: { loggedOut: true } });
  } catch (e) { next(e); }
});

module.exports = router;