const request = require('supertest');
const createApp = require('../src/app');
const { Item } = require('../src/models/Item');
const { startDB, clearDB, stopDB, validItem, daysAgo } = require('./helpers');

const app = createApp();

beforeAll(startDB);
afterEach(clearDB);
afterAll(stopDB);

// Creates an item through the API and returns { item, editKey }.
async function postItem(overrides) {
  const res = await request(app).post('/api/items').send(validItem(overrides)).expect(201);
  return res.body;
}

describe('general API behaviour', () => {
  test('GET /api/health returns ok', async () => {
    const res = await request(app).get('/api/health').expect(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  test('unknown routes return a JSON 404', async () => {
    const res = await request(app).get('/api/nope').expect(404);
    expect(res.body.error.message).toMatch(/not found/i);
  });

  test('malformed JSON returns 400 instead of crashing', async () => {
    const res = await request(app)
      .post('/api/items')
      .set('Content-Type', 'application/json')
      .send('{"title": ')
      .expect(400);
    expect(res.body.error.message).toBe('Request body is not valid JSON');
  });
});

describe('POST /api/items', () => {
  test('creates an item, returns 201, an edit key and a Location header', async () => {
    const res = await request(app).post('/api/items').send(validItem()).expect(201);

    expect(res.headers.location).toBe(`/api/items/${res.body.item.id}`);
    expect(res.body.editKey).toMatch(/^[a-f0-9]{32}$/);
    expect(res.body.item).toMatchObject({ type: 'lost', status: 'open', category: 'electronics' });
    expect(res.body.item).not.toHaveProperty('editKeyHash');
    expect(res.body.item).not.toHaveProperty('_id');
  });

  test('stores the item in MongoDB with only a hash of the edit key', async () => {
    const { item, editKey } = await postItem();
    const stored = await Item.findById(item.id).select('+editKeyHash').lean();

    expect(stored.title).toBe('Black HP laptop charger');
    expect(stored.editKeyHash).toMatch(/^[a-f0-9]{64}$/);
    expect(stored.editKeyHash).not.toBe(editKey);
  });

  test('trims text and lower-cases the email', async () => {
    const { item } = await postItem({ title: '  Red umbrella  ', contactEmail: ' Someone@Example.EDU ' });
    expect(item.title).toBe('Red umbrella');
    expect(item.contactEmail).toBe('someone@example.edu');
  });

  test('defaults description to an empty string', async () => {
    const body = validItem();
    delete body.description;
    const res = await request(app).post('/api/items').send(body).expect(201);
    expect(res.body.item.description).toBe('');
  });

  test('rejects missing required fields with per-field messages', async () => {
    const res = await request(app).post('/api/items').send({}).expect(400);
    const fields = res.body.error.details.map((d) => d.field);
    expect(res.body.error.message).toBe('Validation failed');
    expect(fields).toEqual(
      expect.arrayContaining(['type', 'title', 'category', 'location', 'date', 'contactName', 'contactEmail']),
    );
    expect(await Item.countDocuments()).toBe(0);
  });

  test.each([
    ['an invalid email', { contactEmail: 'not-an-email' }, 'contactEmail'],
    ['a too short title', { title: 'ab' }, 'title'],
    ['an unknown category', { category: 'pets' }, 'category'],
    ['an invalid type', { type: 'stolen' }, 'type'],
    ['a future date', { date: daysAgo(-3) }, 'date'],
    ['a date over a year old', { date: daysAgo(400) }, 'date'],
    ['a non-date', { date: 'yesterday-ish' }, 'date'],
  ])('rejects %s', async (_label, override, field) => {
    const res = await request(app).post('/api/items').send(validItem(override)).expect(400);
    expect(res.body.error.details.map((d) => d.field)).toContain(field);
  });

  test('rejects fields the client must not set (e.g. status)', async () => {
    const res = await request(app).post('/api/items').send(validItem({ status: 'resolved' })).expect(400);
    expect(res.body.error.message).toBe('Validation failed');
  });

  test("accepts today's date", async () => {
    await postItem({ date: new Date().toISOString().slice(0, 10) });
  });
});

describe('GET /api/items', () => {
  beforeEach(async () => {
    await postItem({ title: 'Lost blue bottle', category: 'accessories', date: daysAgo(3) });
    await postItem({ type: 'found', title: 'Found ID card', category: 'id-cards', location: 'Canteen', date: daysAgo(1) });
    const { item, editKey } = await postItem({ type: 'found', title: 'Found keys', category: 'keys', date: daysAgo(2) });
    await request(app).patch(`/api/items/${item.id}/resolve`).set('X-Edit-Key', editKey).expect(200);
  });

  test('lists only open items by default, newest first', async () => {
    const res = await request(app).get('/api/items').expect(200);
    expect(res.body.total).toBe(2);
    expect(res.body.items.map((i) => i.title)).toEqual(['Found ID card', 'Lost blue bottle']);
  });

  test('status=all includes resolved items', async () => {
    const res = await request(app).get('/api/items?status=all').expect(200);
    expect(res.body.total).toBe(3);
  });

  test('filters by type and category', async () => {
    const byType = await request(app).get('/api/items?type=found&status=all').expect(200);
    expect(byType.body.items.every((i) => i.type === 'found')).toBe(true);
    expect(byType.body.total).toBe(2);

    const byCategory = await request(app).get('/api/items?category=accessories').expect(200);
    expect(byCategory.body.items).toHaveLength(1);
    expect(byCategory.body.items[0].title).toBe('Lost blue bottle');
  });

  test('searches title, description and location case-insensitively', async () => {
    const byTitle = await request(app).get('/api/items?q=BOTTLE').expect(200);
    expect(byTitle.body.items.map((i) => i.title)).toEqual(['Lost blue bottle']);

    const byLocation = await request(app).get('/api/items?q=canteen').expect(200);
    expect(byLocation.body.items.map((i) => i.title)).toEqual(['Found ID card']);
  });

  test('treats regex characters in the search text literally', async () => {
    const res = await request(app).get('/api/items?q=(.*').expect(200);
    expect(res.body.total).toBe(0);
  });

  test('paginates results', async () => {
    const res = await request(app).get('/api/items?status=all&limit=2&page=2').expect(200);
    expect(res.body).toMatchObject({ page: 2, limit: 2, total: 3, totalPages: 2 });
    expect(res.body.items).toHaveLength(1);
  });

  test('rejects invalid query parameters', async () => {
    await request(app).get('/api/items?limit=500').expect(400);
    await request(app).get('/api/items?type=stolen').expect(400);
    await request(app).get('/api/items?page=999999999').expect(400);
  });

  test('does not expose contact emails in the list (only on the detail page)', async () => {
    const res = await request(app).get('/api/items').expect(200);
    expect(res.body.items.length).toBeGreaterThan(0);
    for (const item of res.body.items) expect(item).not.toHaveProperty('contactEmail');

    const detail = await request(app).get(`/api/items/${res.body.items[0].id}`).expect(200);
    expect(detail.body.contactEmail).toBe('student@example.edu');
  });
});

describe('GET /api/items/stats', () => {
  test('counts items by type and status', async () => {
    await postItem();
    await postItem({ type: 'found' });
    const { item, editKey } = await postItem({ type: 'found' });
    await request(app).patch(`/api/items/${item.id}/resolve`).set('X-Edit-Key', editKey);

    const res = await request(app).get('/api/items/stats').expect(200);
    expect(res.body).toEqual({ lost: { open: 1, resolved: 0 }, found: { open: 1, resolved: 1 } });
  });

  test('ignores documents with unexpected values instead of crashing', async () => {
    await postItem();
    // Inserted directly into the collection, bypassing Mongoose validation.
    await Item.collection.insertOne({ type: 'stolen', status: 'open' });
    await Item.collection.insertOne({ type: 'lost', status: 'archived' });

    const res = await request(app).get('/api/items/stats').expect(200);
    expect(res.body).toEqual({ lost: { open: 1, resolved: 0 }, found: { open: 0, resolved: 0 } });
  });
});

describe('GET /api/items/:id', () => {
  test('returns one item', async () => {
    const { item } = await postItem();
    const res = await request(app).get(`/api/items/${item.id}`).expect(200);
    expect(res.body.id).toBe(item.id);
    expect(res.body).not.toHaveProperty('editKeyHash');
  });

  test('returns 404 for an id that does not exist', async () => {
    await request(app).get('/api/items/64b000000000000000000000').expect(404);
  });

  test('returns 400 for a malformed id', async () => {
    const res = await request(app).get('/api/items/not-an-id').expect(400);
    expect(res.body.error.details[0].message).toBe('Invalid item id');
  });
});

describe('PATCH /api/items/:id', () => {
  test('401 without an edit key, 403 with a wrong one', async () => {
    const { item } = await postItem();
    await request(app).patch(`/api/items/${item.id}`).send({ title: 'Changed' }).expect(401);
    await request(app)
      .patch(`/api/items/${item.id}`)
      .set('X-Edit-Key', 'f'.repeat(32))
      .send({ title: 'Changed' })
      .expect(403);
    expect((await Item.findById(item.id)).title).toBe('Black HP laptop charger');
  });

  test('updates only the fields sent', async () => {
    const { item, editKey } = await postItem();
    const res = await request(app)
      .patch(`/api/items/${item.id}`)
      .set('X-Edit-Key', editKey)
      .send({ location: 'Library ground floor' })
      .expect(200);

    expect(res.body.location).toBe('Library ground floor');
    expect(res.body.description).toBe('65W charger with a sticker'); // untouched
    expect((await Item.findById(item.id)).location).toBe('Library ground floor');
  });

  test('rejects an empty update and changing the type', async () => {
    const { item, editKey } = await postItem();
    await request(app).patch(`/api/items/${item.id}`).set('X-Edit-Key', editKey).send({}).expect(400);
    await request(app).patch(`/api/items/${item.id}`).set('X-Edit-Key', editKey).send({ type: 'found' }).expect(400);
  });

  test('404 when the item does not exist', async () => {
    await request(app)
      .patch('/api/items/64b000000000000000000000')
      .set('X-Edit-Key', 'f'.repeat(32))
      .send({ title: 'Changed' })
      .expect(404);
  });
});

describe('PATCH /api/items/:id/resolve', () => {
  test('marks an item resolved, then refuses to resolve or edit it again', async () => {
    const { item, editKey } = await postItem();

    const res = await request(app).patch(`/api/items/${item.id}/resolve`).set('X-Edit-Key', editKey).expect(200);
    expect(res.body.status).toBe('resolved');
    expect(new Date(res.body.resolvedAt).getTime()).not.toBeNaN();

    await request(app).patch(`/api/items/${item.id}/resolve`).set('X-Edit-Key', editKey).expect(409);
    await request(app).patch(`/api/items/${item.id}`).set('X-Edit-Key', editKey).send({ title: 'New title' }).expect(409);
  });

  test('when several resolve requests arrive at once, exactly one succeeds', async () => {
    const { item, editKey } = await postItem();
    const resolve = () => request(app).patch(`/api/items/${item.id}/resolve`).set('X-Edit-Key', editKey);

    const responses = await Promise.all([resolve(), resolve(), resolve()]);
    const statuses = responses.map((r) => r.status).sort();

    expect(statuses).toEqual([200, 409, 409]);
    const winner = responses.find((r) => r.status === 200);
    const stored = await Item.findById(item.id).lean();
    expect(stored.resolvedAt.toISOString()).toBe(winner.body.resolvedAt); // not overwritten by a loser
  });
});

describe('DELETE /api/items/:id', () => {
  test('deletes with the right key and returns 204', async () => {
    const { item, editKey } = await postItem();
    await request(app).delete(`/api/items/${item.id}`).set('X-Edit-Key', 'f'.repeat(32)).expect(403);
    await request(app).delete(`/api/items/${item.id}`).set('X-Edit-Key', editKey).expect(204);

    expect(await Item.findById(item.id)).toBeNull();
    await request(app).get(`/api/items/${item.id}`).expect(404);
  });
});

describe('rate limiting of write requests', () => {
  const limitedApp = createApp({ writeRateLimit: 2 });

  test('returns 429 after the limit, while reads keep working', async () => {
    await request(limitedApp).post('/api/items').send(validItem()).expect(201);
    await request(limitedApp).post('/api/items').send(validItem()).expect(201);

    const res = await request(limitedApp).post('/api/items').send(validItem()).expect(429);
    expect(res.body.error.message).toMatch(/too many requests/i);
    expect(res.headers).toHaveProperty('ratelimit-policy');
    expect(await Item.countDocuments()).toBe(2);

    await request(limitedApp).get('/api/items').expect(200);
  });
});
