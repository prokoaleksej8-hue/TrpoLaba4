const router = require('express').Router();
const { requireAuth } = require('../middleware/auth');

router.get('/', requireAuth, (req, res) => {
  const u = req.user;
  res.json({
    data: {
      id: u.id, email: u.email, fullName: u.full_name, callsign: u.callsign,
      role: u.role, emailConfirmed: u.email_confirmed, operationId: u.operation_id,
    },
  });
});

module.exports = router;