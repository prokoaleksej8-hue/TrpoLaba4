const router = require('express').Router();
const pool = require('../db');
const { requireAuth } = require('../middleware/auth');

router.get('/operation-statuses', async (req, res, next) => {
  try {
    const { rows } = await pool.query('SELECT code, title, sort_order AS "sortOrder" FROM operation_statuses ORDER BY sort_order');
    res.json({ data: rows });
  } catch (e) { next(e); }
});

router.get('/stage-statuses', requireAuth, async (req, res, next) => {
  try {
    const { rows } = await pool.query('SELECT code, title, weight_percent AS "weightPercent", sort_order AS "sortOrder" FROM stage_statuses ORDER BY sort_order');
    res.json({ data: rows });
  } catch (e) { next(e); }
});

router.get('/threat-levels', async (req, res, next) => {
  try {
    const { rows } = await pool.query('SELECT code, title, sort_order AS "sortOrder" FROM threat_levels ORDER BY sort_order');
    res.json({ data: rows });
  } catch (e) { next(e); }
});

module.exports = router;