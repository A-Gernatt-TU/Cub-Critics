'use strict';
// Suggestions box. Sending needs a login; the list of administrator endpoints lives in
// adminRoutes.js.
//   GET  /api/suggestions/kinds   choices for the form's menu (anyone)
//   POST /api/suggestions         { kind?: venue|menu|site|other, body: text }  (signed in)
const express = require('express');
const { createHandler } = require('../utils/handler');
const validate = require('../middleware/validate');
const requireAuth = require('../middleware/requireAuth');
const { suggestionWriteLimiters } = require('../middleware/rateLimiters');
const { createSuggestionSchema } = require('../validators/suggestionSchemas');
const suggestionController = require('../controllers/suggestionController');

const router = express.Router();

router.get(
  '/kinds',
  createHandler(() => ({}), suggestionController.listKinds)
);

router.post(
  '/',
  requireAuth,
  ...suggestionWriteLimiters,
  validate({ body: createSuggestionSchema }),
  createHandler(
    (req) => ({ userId: req.user.id, body: req.validated.body }),
    suggestionController.createSuggestion
  )
);

module.exports = router;
