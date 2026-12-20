const pool = require('../db');
const { ApiError } = require('../errors');

async function attachUser(req, res, next) {
  const userId = req.header('X-User-Id');
  if (!userId) { req.user = null; return next(); }
  const { rows } = await pool.query(
    `SELECT id, email, full_name, callsign, role, email_confirmed, is_logged_in, is_blocked, operation_id, operation_assigned_at
     FROM accounts WHERE id = $1`,
    [userId]
  );
  if (!rows[0] || !rows[0].is_logged_in) return next(new ApiError(401, 'UNAUTHORIZED', 'Требуется активный вход'));
  if (rows[0].is_blocked) return next(new ApiError(403, 'ACCOUNT_BLOCKED', 'Учётная запись заблокирована'));
  req.user = rows[0];
  next();
}

const guestOnly = (req, res, next) => (req.user ? next(new ApiError(403, 'ALREADY_AUTHENTICATED', 'Уже выполнен вход')) : next());
const requireAuth = (req, res, next) => (!req.user ? next(new ApiError(401, 'UNAUTHORIZED', 'Не передан X-User-Id')) : next());
const requireRoles = (...roles) => (req, res, next) => {
  if (!req.user) return next(new ApiError(401, 'UNAUTHORIZED', 'Требуется авторизация'));
  if (!roles.includes(req.user.role)) return next(new ApiError(403, 'FORBIDDEN', 'Недостаточно прав'));
  next();
};

module.exports = { attachUser, guestOnly, requireAuth, requireRoles };