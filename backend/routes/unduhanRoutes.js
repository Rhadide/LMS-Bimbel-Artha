// ==============================================================================
// UNDUHAN ROUTES (backend/routes/unduhanRoutes.js)
// ==============================================================================

const express = require('express');
const router = express.Router();
const unduhanController = require('../controllers/unduhanController');
const authMiddleware = require('../middleware/authMiddleware');

router.get('/', authMiddleware, unduhanController.getUnduhan);
router.post('/', authMiddleware, unduhanController.recordUnduhan);

module.exports = router;
