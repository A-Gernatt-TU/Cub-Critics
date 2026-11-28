// Suggestions box: users send ideas, administrators read and handle them.
const request = require('supertest');
const app = require('../../app');
const { Suggestion, AuditLog } = require('../../models');
const { resetDb, closeAll, loginAs, createUser } = require('./helpers');

beforeEach(resetDb);
afterAll(closeAll);

const field = (res, name) => res.body.error.details.find((d) => d.field === name)?.message;
const send = (agent, body) => agent.post('/api/suggestions').send(body);
const loginAdmin = () =>
  loginAs(app, { role: 'administrator', username: 'sug_admin', email: 'sug.admin@example.com' });

describe('GET /api/suggestions/kinds', () => {
  test('lists the choices for the form menu, for anyone', async () => {
    const res = await request(app).get('/api/suggestions/kinds');
    expect(res.status).toBe(200);
    expect(res.body.kinds).toEqual([
      { value: 'venue', label: 'Suggest a new venue' },
      { value: 'menu', label: 'Menu or hours correction' },
      { value: 'site', label: 'Website feedback' },
      { value: 'other', label: 'Something else' },
    ]);
  });
});

describe('POST /api/suggestions', () => {
  test('a signed-in user sends a suggestion and it is stored as new', async () => {
    const me = await loginAs(app, { username: 'suggester_1' });
    const res = await send(me.agent, { kind: 'venue', body: '  Please add Chick-fil-A  ' });

    expect(res.status).toBe(201);
    expect(res.body.suggestion).toEqual({
      id: expect.any(Number),
      kind: 'venue',
      status: 'new',
      createdAt: expect.any(String),
    });
    const stored = await Suggestion.findByPk(res.body.suggestion.id);
    expect(stored).toMatchObject({
      user_id: me.user.id,
      kind: 'venue',
      body: 'Please add Chick-fil-A',
      status: 'new',
      handled_at: null,
      handled_by: null,
    });
  });

  test('the kind is optional and defaults to "other"', async () => {
    const me = await loginAs(app);
    const res = await send(me.agent, { body: 'The site is great, thanks!' });
    expect(res.status).toBe(201);
    expect(res.body.suggestion.kind).toBe('other');
  });

  test('guests must sign in first', async () => {
    const res = await request(app).post('/api/suggestions').send({ body: 'Please add a venue' });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
    expect(await Suggestion.count()).toBe(0);
  });

  test('rejects missing, too short, too long, and unsafe text', async () => {
    const me = await loginAs(app);

    const missing = await send(me.agent, {});
    expect(missing.status).toBe(400);
    expect(field(missing, 'body')).toBe('Suggestion is required');

    const short = await send(me.agent, { body: 'hi' });
    expect(short.status).toBe(400);
    expect(field(short, 'body')).toMatch(/at least 5 characters/);

    const long = await send(me.agent, { body: 'x'.repeat(1001) });
    expect(long.status).toBe(400);
    expect(field(long, 'body')).toMatch(/1000 characters or fewer/);

    const control = await send(me.agent, { body: 'hidden\u0007 characters here' });
    expect(control.status).toBe(400);
    expect(field(control, 'body')).toMatch(/not allowed/);

    expect(await Suggestion.count()).toBe(0);
  });

  test('rejects an unknown kind', async () => {
    const me = await loginAs(app);
    const res = await send(me.agent, { kind: 'bogus', body: 'A perfectly fine suggestion' });
    expect(res.status).toBe(400);
    expect(field(res, 'kind')).toMatch(/choose/i);
  });

  test('a user cannot set the status or the author', async () => {
    const me = await loginAs(app);
    const other = await createUser({ username: 'someone_else' });
    const res = await send(me.agent, {
      body: 'Trying to sneak extra fields in',
      status: 'done',
      user_id: other.user.id,
    });
    expect(res.status).toBe(201);
    const stored = await Suggestion.findByPk(res.body.suggestion.id);
    expect(stored).toMatchObject({ user_id: me.user.id, status: 'new' });
  });
});

describe('GET /api/admin/suggestions', () => {
  test('an administrator sees suggestions newest first, with the sender username', async () => {
    const admin = await loginAdmin();
    const student = await createUser({ username: 'idea_person' });
    await Suggestion.create({
      user_id: student.user.id,
      kind: 'menu',
      body: 'older idea',
      created_at: new Date('2026-11-01T12:00:00Z'),
    });
    await Suggestion.create({
      user_id: student.user.id,
      kind: 'venue',
      body: 'newer idea',
      created_at: new Date('2026-11-10T12:00:00Z'),
    });

    const res = await admin.agent.get('/api/admin/suggestions');
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(2);
    expect(res.body.suggestions.map((s) => s.body)).toEqual(['newer idea', 'older idea']);
    expect(res.body.suggestions[0]).toEqual({
      id: expect.any(Number),
      kind: 'venue',
      kindLabel: 'Suggest a new venue',
      status: 'new',
      body: 'newer idea',
      createdAt: expect.any(String),
      handledAt: null,
      author: { id: student.user.id, username: 'idea_person' },
    });
    // Never the sender's email or password hash.
    expect(JSON.stringify(res.body)).not.toMatch(/email|password/i);
  });

  test('can filter by status and page through results', async () => {
    const admin = await loginAdmin();
    const student = await createUser({ username: 'idea_person' });
    for (let i = 1; i <= 3; i += 1) {
      await Suggestion.create({
        user_id: student.user.id,
        body: `idea number ${i}`,
        created_at: new Date(`2026-11-0${i}T12:00:00Z`),
      });
    }
    await Suggestion.create({ user_id: student.user.id, body: 'finished idea', status: 'done' });

    const onlyNew = await admin.agent.get('/api/admin/suggestions?status=new');
    expect(onlyNew.body.total).toBe(3);
    expect(onlyNew.body.suggestions.every((s) => s.status === 'new')).toBe(true);

    const page = await admin.agent.get('/api/admin/suggestions?status=new&limit=2&offset=2');
    expect(page.body.total).toBe(3);
    expect(page.body.suggestions.map((s) => s.body)).toEqual(['idea number 1']);

    expect((await admin.agent.get('/api/admin/suggestions?status=bogus')).status).toBe(400);
    expect((await admin.agent.get('/api/admin/suggestions?limit=0')).status).toBe(400);
  });

  test('students cannot read the list', async () => {
    const me = await loginAs(app);
    expect((await me.agent.get('/api/admin/suggestions')).status).toBe(403);
  });
});

describe('PATCH /api/admin/suggestions/:id', () => {
  async function aSuggestion() {
    const student = await createUser({ username: 'idea_person' });
    return Suggestion.create({ user_id: student.user.id, kind: 'venue', body: 'Add a taco truck' });
  }

  test('marks a suggestion done, recording who handled it and when', async () => {
    const admin = await loginAdmin();
    const suggestion = await aSuggestion();

    const res = await admin.agent
      .patch(`/api/admin/suggestions/${suggestion.id}`)
      .send({ status: 'done' });
    expect(res.status).toBe(200);
    expect(res.body.suggestion).toMatchObject({
      id: suggestion.id,
      status: 'done',
      handledAt: expect.any(String),
      author: { username: 'idea_person' },
    });
    const stored = await Suggestion.findByPk(suggestion.id);
    expect(stored).toMatchObject({ status: 'done', handled_by: admin.user.id });
    expect(stored.handled_at).not.toBeNull();
  });

  test('can dismiss, and can put a suggestion back to new', async () => {
    const admin = await loginAdmin();
    const suggestion = await aSuggestion();
    const url = `/api/admin/suggestions/${suggestion.id}`;

    expect((await admin.agent.patch(url).send({ status: 'dismissed' })).body.suggestion.status).toBe(
      'dismissed'
    );
    const reopened = await admin.agent.patch(url).send({ status: 'new' });
    expect(reopened.body.suggestion).toMatchObject({ status: 'new', handledAt: null });
    expect(await Suggestion.findByPk(suggestion.id)).toMatchObject({
      status: 'new',
      handled_at: null,
      handled_by: null,
    });
  });

  test('the change is written to the audit log', async () => {
    const admin = await loginAdmin();
    const suggestion = await aSuggestion();
    await admin.agent.patch(`/api/admin/suggestions/${suggestion.id}`).send({ status: 'done' });

    const entry = await AuditLog.findOne({ where: { event_type: 'suggestion_updated' } });
    expect(entry).toMatchObject({
      actor_id: admin.user.id,
      entity_type: 'suggestion',
      entity_id: suggestion.id,
      details: { status: 'done' },
    });
  });

  test('rejects a missing or unknown status and unknown ids', async () => {
    const admin = await loginAdmin();
    const suggestion = await aSuggestion();
    const url = `/api/admin/suggestions/${suggestion.id}`;

    expect((await admin.agent.patch(url).send({})).status).toBe(400);
    expect((await admin.agent.patch(url).send({ status: 'bogus' })).status).toBe(400);
    expect((await admin.agent.patch('/api/admin/suggestions/99999').send({ status: 'done' })).status).toBe(
      404
    );
    expect((await admin.agent.patch('/api/admin/suggestions/abc').send({ status: 'done' })).status).toBe(
      404
    );
    expect((await Suggestion.findByPk(suggestion.id)).status).toBe('new');
  });

  test('students cannot change a suggestion', async () => {
    const me = await loginAs(app);
    const suggestion = await aSuggestion();
    const res = await me.agent
      .patch(`/api/admin/suggestions/${suggestion.id}`)
      .send({ status: 'done' });
    expect(res.status).toBe(403);
    expect((await Suggestion.findByPk(suggestion.id)).status).toBe('new');
  });
});
