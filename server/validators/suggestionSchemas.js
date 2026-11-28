'use strict';
// Request rules for the suggestions box.
const { z } = require('zod');
const { safeText, queryEnum, queryInteger } = require('./common');
const { SUGGESTION_KIND, SUGGESTION_STATUS, values } = require('../constants/statuses');
const { SUGGESTION_MIN_LENGTH, SUGGESTION_MAX_LENGTH } = require('../constants/limits');

// POST /api/suggestions  { kind?, body }
const createSuggestionSchema = z.object({
  kind: z
    .enum(values(SUGGESTION_KIND), { error: 'Please choose what your suggestion is about' })
    .optional()
    .transform((kind) => kind ?? SUGGESTION_KIND.OTHER),
  body: safeText('Suggestion', {
    min: SUGGESTION_MIN_LENGTH,
    max: SUGGESTION_MAX_LENGTH,
    multiline: true,
  }),
});

// PATCH /api/admin/suggestions/:id  { status }
const updateSuggestionSchema = z.object({
  status: z.enum(values(SUGGESTION_STATUS), {
    error: `Status must be one of: ${values(SUGGESTION_STATUS).join(', ')}`,
  }),
});

// GET /api/admin/suggestions
const suggestionQuerySchema = z.object({
  status: queryEnum('Status', values(SUGGESTION_STATUS)),
  limit: queryInteger('Limit', { min: 1, max: 50 }),
  offset: queryInteger('Offset', { min: 0, max: 100000 }),
});

module.exports = { createSuggestionSchema, updateSuggestionSchema, suggestionQuerySchema };
