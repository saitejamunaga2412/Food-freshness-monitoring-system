const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');

const app = require('../server');
const { getJwtSecret, isPresentationModeEnabled } = require('../middleware/auth');
const User = require('../models/User');
const ScanHistory = require('../models/ScanHistory');

function startServer(expressApp) {
  return new Promise((resolve) => {
    const srv = expressApp.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      resolve({ srv, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

function stopServer(srv) {
  return new Promise((resolve) => srv.close(resolve));
}

function createFakeMlServer(handler) {
  return new Promise((resolve) => {
    const srv = http.createServer(handler);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      resolve({ srv, url: `http://127.0.0.1:${port}` });
    });
  });
}

function withEnv(vars, fn) {
  const previous = {};
  for (const key of Object.keys(vars)) {
    previous[key] = process.env[key];
    if (vars[key] === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = vars[key];
    }
  }
  return Promise.resolve()
    .then(fn)
    .finally(() => {
      for (const key of Object.keys(vars)) {
        if (previous[key] === undefined) {
          delete process.env[key];
        } else {
          process.env[key] = previous[key];
        }
      }
    });
}

async function uploadImage(baseUrl, token, fieldName = 'image', filename = 'rotten_apple.jpg') {
  const form = new FormData();
  const blob = new Blob([Buffer.from('fake-jpeg-bytes')], { type: 'image/jpeg' });
  form.append(fieldName, blob, filename);

  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${baseUrl}/api/analysis/scan`, {
    method: 'POST',
    headers,
    body: form
  });
  const body = await res.json();
  return { status: res.status, body };
}

test('Authentication security & presentation mode controls', async (t) => {
  const { srv, baseUrl } = await startServer(app);
  t.after(() => stopServer(srv));

  await t.test('1. Production + MongoDB unavailable + registration -> 503', async () => {
    await withEnv(
      { NODE_ENV: 'production', ALLOW_PRESENTATION_MODE: 'true', JWT_SECRET: 'prod-secret' },
      async () => {
        assert.equal(isPresentationModeEnabled(), false);
        const res = await fetch(`${baseUrl}/api/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: 'Test User', email: 'prod@test.com', password: 'Password123!' })
        });
        assert.equal(res.status, 503);
      }
    );
  });

  await t.test('2. Production + MongoDB unavailable + login -> 503', async () => {
    await withEnv(
      { NODE_ENV: 'production', ALLOW_PRESENTATION_MODE: 'true', JWT_SECRET: 'prod-secret' },
      async () => {
        const res = await fetch(`${baseUrl}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: 'prod@test.com', password: 'Password123!' })
        });
        assert.equal(res.status, 503);
      }
    );
  });

  await t.test('3. Production + missing JWT_SECRET throws instead of using dev fallback', async () => {
    await withEnv({ NODE_ENV: 'production', JWT_SECRET: undefined }, async () => {
      assert.throws(() => getJwtSecret(), /JWT_SECRET environment variable is required in production/);
    });
  });

  await t.test('4. Development + presentation mode enabled -> demo register/login work with Staff role', async () => {
    await withEnv({ NODE_ENV: 'development', ALLOW_PRESENTATION_MODE: 'true' }, async () => {
      assert.equal(isPresentationModeEnabled(), true);
      const regRes = await fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Demo User',
          email: 'demo@test.com',
          password: 'Password123!',
          role: 'Admin'
        })
      });
      assert.equal(regRes.status, 201);
      const regData = await regRes.json();
      assert.ok(regData.token);
      assert.equal(regData.user.role, 'Staff');

      const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'demo@test.com', password: 'Password123!' })
      });
      assert.equal(loginRes.status, 200);
      const loginData = await loginRes.json();
      assert.ok(loginData.token);
      assert.equal(loginData.user.role, 'Staff');
    });
  });

  await t.test('5. Development + presentation mode disabled + MongoDB unavailable -> 503', async () => {
    await withEnv({ NODE_ENV: 'development', ALLOW_PRESENTATION_MODE: 'false' }, async () => {
      assert.equal(isPresentationModeEnabled(), false);
      const regRes = await fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Dev User', email: 'dev@test.com', password: 'Password123!' })
      });
      assert.equal(regRes.status, 503);

      const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'dev@test.com', password: 'Password123!' })
      });
      assert.equal(loginRes.status, 503);
    });
  });

  await t.test('6 & 7. Connected DB registration (ignores role: Admin) & login password verification', async () => {
    const usersStore = new Map();
    const origReadyState = Object.getOwnPropertyDescriptor(mongoose.connection, 'readyState');
    const origFindOne = User.findOne;
    const origSave = User.prototype.save;

    Object.defineProperty(mongoose.connection, 'readyState', { configurable: true, get: () => 1 });
    User.findOne = async ({ email }) => usersStore.get(email) || null;
    User.prototype.save = async function saveMock() {
      usersStore.set(this.email, this);
      return this;
    };

    try {
      await withEnv({ NODE_ENV: 'production', JWT_SECRET: 'test-prod-secret' }, async () => {
        const regRes = await fetch(`${baseUrl}/api/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: 'DB Inspector',
            email: 'Inspector@Test.com',
            password: 'StrongPassword1!',
            role: 'Admin'
          })
        });
        assert.equal(regRes.status, 201);
        const regData = await regRes.json();
        assert.equal(regData.user.role, 'Staff');
        assert.equal(regData.user.email, 'inspector@test.com');

        // Wrong password -> 401
        const badLogin = await fetch(`${baseUrl}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: 'inspector@test.com', password: 'WrongPassword!' })
        });
        assert.equal(badLogin.status, 401);

        // Correct password -> 200
        const goodLogin = await fetch(`${baseUrl}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: 'inspector@test.com', password: 'StrongPassword1!' })
        });
        assert.equal(goodLogin.status, 200);
        const goodData = await goodLogin.json();
        assert.ok(goodData.token);
        assert.equal(goodData.user.role, 'Staff');
      });
    } finally {
      if (origReadyState) {
        Object.defineProperty(mongoose.connection, 'readyState', origReadyState);
      } else {
        delete mongoose.connection.readyState;
      }
      User.findOne = origFindOne;
      User.prototype.save = origSave;
    }
  });
});

test('ML analysis forwarding, validation, and failure handling', async (t) => {
  const { srv, baseUrl } = await startServer(app);
  t.after(() => stopServer(srv));

  const prodSecret = 'ml-test-prod-secret';
  const token = jwt.sign({ id: 'user-123', role: 'Staff', email: 'qa@test.com', name: 'QA' }, prodSecret);

  await t.test('1, 5 & 7. Python ML available + image field -> returns actual ML result and saves ScanHistory', async () => {
    let seenMultipartField = false;
    const ml = await createFakeMlServer((req, res) => {
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', () => {
        const raw = Buffer.concat(chunks).toString('utf8');
        seenMultipartField = raw.includes('name="file"');
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          filename: 'rotten_apple.jpg',
          analysis: {
            foodName: 'Apple',
            score: 98,
            status: 'FRESH',
            confidence: 28.8,
            details: { predicted_class: 'Apple_Fresh', model_type: 'Deep Learning (MobileNetV2)' }
          }
        }));
      });
    });

    const savedDocs = [];
    const origReadyState = Object.getOwnPropertyDescriptor(mongoose.connection, 'readyState');
    const origSave = ScanHistory.prototype.save;
    Object.defineProperty(mongoose.connection, 'readyState', { configurable: true, get: () => 1 });
    ScanHistory.prototype.save = async function saveScan() {
      savedDocs.push(this);
      return this;
    };

    try {
      await withEnv(
        { NODE_ENV: 'production', JWT_SECRET: prodSecret, PYTHON_API_URL: ml.url },
        async () => {
          const { status, body } = await uploadImage(baseUrl, token, 'image', 'rotten_apple.jpg');
          assert.equal(status, 200);
          assert.equal(seenMultipartField, true);
          assert.equal(body.foodName, 'Apple');
          assert.equal(body.status, 'FRESH');
          assert.equal(body.score, 98);
          assert.ok(Math.abs(body.confidence - 0.288) < 1e-6);
          assert.equal(body.historySaved, true);
          assert.equal(savedDocs.length, 1);
          assert.equal(savedDocs[0].user_id, 'user-123');
        }
      );
    } finally {
      await stopServer(ml.srv);
      if (origReadyState) Object.defineProperty(mongoose.connection, 'readyState', origReadyState);
      else delete mongoose.connection.readyState;
      ScanHistory.prototype.save = origSave;
    }
  });

  await t.test('2 & 6. Python ML unavailable in production (even with ALLOW_PRESENTATION_MODE=true) -> 503, no fake prediction, no ScanHistory', async () => {
    const savedDocs = [];
    const origReadyState = Object.getOwnPropertyDescriptor(mongoose.connection, 'readyState');
    const origSave = ScanHistory.prototype.save;
    Object.defineProperty(mongoose.connection, 'readyState', { configurable: true, get: () => 1 });
    ScanHistory.prototype.save = async function saveScan() {
      savedDocs.push(this);
      return this;
    };

    try {
      await withEnv(
        {
          NODE_ENV: 'production',
          ALLOW_PRESENTATION_MODE: 'true',
          JWT_SECRET: prodSecret,
          PYTHON_API_URL: 'http://127.0.0.1:59999'
        },
        async () => {
          const { status, body } = await uploadImage(baseUrl, token, 'image', 'rotten_banana.jpg');
          assert.equal(status, 503);
          assert.equal(body.foodName, undefined);
          assert.equal(body.score, undefined);
          assert.match(body.message, /unavailable/i);
          assert.equal(savedDocs.length, 0);
        }
      );
    } finally {
      if (origReadyState) Object.defineProperty(mongoose.connection, 'readyState', origReadyState);
      else delete mongoose.connection.readyState;
      ScanHistory.prototype.save = origSave;
    }
  });

  await t.test('3. Python ML timeout -> 503, no fake prediction', async () => {
    const ml = await createFakeMlServer((_req, _res) => {
      // Intentionally hang to trigger timeout
    });

    try {
      await withEnv(
        {
          NODE_ENV: 'production',
          JWT_SECRET: prodSecret,
          PYTHON_API_URL: ml.url,
          PYTHON_API_TIMEOUT_MS: '150'
        },
        async () => {
          const { status, body } = await uploadImage(baseUrl, token, 'image', 'fresh_apple.jpg');
          assert.equal(status, 503);
          assert.equal(body.foodName, undefined);
          assert.match(body.message, /unavailable/i);
        }
      );
    } finally {
      await stopServer(ml.srv);
    }
  });

  await t.test('4 & 6. Strict ML validation rejects invalid score, confidence, and error status variants -> 502', async () => {
    const invalidPayloads = [
      { label: 'score: null', analysis: { foodName: 'Apple', status: 'FRESH', score: null, confidence: 90 } },
      { label: 'confidence: ""', analysis: { foodName: 'Apple', status: 'FRESH', score: 90, confidence: '' } },
      { label: 'score: "abc"', analysis: { foodName: 'Apple', status: 'FRESH', score: 'abc', confidence: 90 } },
      { label: 'confidence: Infinity (serialized as null)', analysis: { foodName: 'Apple', status: 'FRESH', score: 90, confidence: Infinity } },
      { label: 'confidence: "Infinity"', analysis: { foodName: 'Apple', status: 'FRESH', score: 90, confidence: 'Infinity' } },
      { label: 'status: "error"', analysis: { foodName: 'Apple', status: 'error', score: 90, confidence: 90 } },
      { label: 'status: " Error "', analysis: { foodName: 'Apple', status: ' Error ', score: 90, confidence: 90 } },
      { label: 'status: "UNKNOWN"', analysis: { foodName: 'Apple', status: 'UNKNOWN', score: 90, confidence: 90 } },
      { label: 'score: -1 (below min)', analysis: { foodName: 'Apple', status: 'FRESH', score: -1, confidence: 90 } },
      { label: 'score: 101 (above max)', analysis: { foodName: 'Apple', status: 'FRESH', score: 101, confidence: 90 } },
      { label: 'confidence: -0.1 (below min)', analysis: { foodName: 'Apple', status: 'FRESH', score: 90, confidence: -0.1 } },
      { label: 'confidence: 100.1 (above max)', analysis: { foodName: 'Apple', status: 'FRESH', score: 90, confidence: 100.1 } }
    ];

    for (const tc of invalidPayloads) {
      const ml = await createFakeMlServer((_req, res) => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ analysis: tc.analysis }));
      });

      const savedDocs = [];
      const origReadyState = Object.getOwnPropertyDescriptor(mongoose.connection, 'readyState');
      const origSave = ScanHistory.prototype.save;
      Object.defineProperty(mongoose.connection, 'readyState', { configurable: true, get: () => 1 });
      ScanHistory.prototype.save = async function saveScan() {
        savedDocs.push(this);
        return this;
      };

      try {
        await withEnv(
          { NODE_ENV: 'production', JWT_SECRET: prodSecret, PYTHON_API_URL: ml.url },
          async () => {
            const { status, body } = await uploadImage(baseUrl, token, 'image', 'tomato.jpg');
            assert.equal(status, 502, `Expected 502 for ${tc.label}`);
            assert.equal(body.foodName, undefined, `No fabricated foodName for ${tc.label}`);
            assert.match(body.message, /invalid response/i);
            assert.equal(savedDocs.length, 0, `No ScanHistory saved for ${tc.label}`);
          }
        );
      } finally {
        await stopServer(ml.srv);
        if (origReadyState) Object.defineProperty(mongoose.connection, 'readyState', origReadyState);
        else delete mongoose.connection.readyState;
        ScanHistory.prototype.save = origSave;
      }
    }
  });

  await t.test('Valid ML responses at supported boundaries (0, 1, 100, FRESH, SPOILED) -> 200', async () => {
    const boundaryCases = [
      {
        input: { foodName: 'Banana', status: 'SPOILED', score: 0, confidence: 0 },
        expectedConfidence: 0
      },
      {
        input: { foodName: 'Apple', status: 'FRESH', score: 100, confidence: 100 },
        expectedConfidence: 1
      },
      {
        input: { foodName: 'Guava', status: 'FRESH', score: 85, confidence: 1 },
        expectedConfidence: 1
      }
    ];

    for (const tc of boundaryCases) {
      const ml = await createFakeMlServer((_req, res) => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ analysis: tc.input }));
      });

      try {
        await withEnv(
          { NODE_ENV: 'production', JWT_SECRET: prodSecret, PYTHON_API_URL: ml.url },
          async () => {
            const { status, body } = await uploadImage(baseUrl, token, 'image', 'sample.jpg');
            assert.equal(status, 200);
            assert.equal(body.foodName, tc.input.foodName);
            assert.equal(body.status, tc.input.status);
            assert.equal(body.score, tc.input.score);
            assert.equal(body.confidence, tc.expectedConfidence);
          }
        );
      } finally {
        await stopServer(ml.srv);
      }
    }
  });

  await t.test('MongoDB disconnected GET /api/analysis/history -> 503', async () => {
    await withEnv({ NODE_ENV: 'production', JWT_SECRET: prodSecret }, async () => {
      const res = await fetch(`${baseUrl}/api/analysis/history`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      assert.equal(res.status, 503);
      const body = await res.json();
      assert.match(body.message, /database unavailable/i);
    });
  });

  await t.test('MongoDB save failure during scan preserves ML result and communicates historySaved: false', async () => {
    const ml = await createFakeMlServer((_req, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        analysis: {
          foodName: 'Banana',
          score: 92,
          status: 'FRESH',
          confidence: 88.5
        }
      }));
    });

    const origReadyState = Object.getOwnPropertyDescriptor(mongoose.connection, 'readyState');
    const origSave = ScanHistory.prototype.save;
    Object.defineProperty(mongoose.connection, 'readyState', { configurable: true, get: () => 1 });
    ScanHistory.prototype.save = async function failingSave() {
      throw new Error('Simulated Mongo write failure');
    };

    try {
      await withEnv(
        { NODE_ENV: 'production', JWT_SECRET: prodSecret, PYTHON_API_URL: ml.url },
        async () => {
          const { status, body } = await uploadImage(baseUrl, token, 'image', 'banana.jpg');
          assert.equal(status, 200);
          assert.equal(body.foodName, 'Banana');
          assert.equal(body.score, 92);
          assert.equal(body.historySaved, false);
          assert.match(body.historyWarning, /could not be saved/i);
        }
      );
    } finally {
      await stopServer(ml.srv);
      if (origReadyState) Object.defineProperty(mongoose.connection, 'readyState', origReadyState);
      else delete mongoose.connection.readyState;
      ScanHistory.prototype.save = origSave;
    }
  });
});

test('Inventory fail-closed DB handling, presentation mode, and cross-user isolation', async (t) => {
  const { srv, baseUrl } = await startServer(app);
  t.after(() => stopServer(srv));

  const prodSecret = 'inv-test-prod-secret';
  const tokenA = jwt.sign({ id: 'user-a', role: 'Staff', email: 'a@test.com', name: 'User A' }, prodSecret);
  const tokenB = jwt.sign({ id: 'user-b', role: 'Staff', email: 'b@test.com', name: 'User B' }, prodSecret);
  const tokenAdmin = jwt.sign({ id: 'admin-1', role: 'Admin', email: 'admin@test.com', name: 'Admin' }, prodSecret);

  await t.test('GET /api/inventory with MongoDB disconnected and presentation mode disabled -> 503 (no dummy data)', async () => {
    await withEnv(
      { NODE_ENV: 'production', ALLOW_PRESENTATION_MODE: 'true', JWT_SECRET: prodSecret },
      async () => {
        const res = await fetch(`${baseUrl}/api/inventory`, {
          headers: { Authorization: `Bearer ${tokenAdmin}` }
        });
        assert.equal(res.status, 503);
        const body = await res.json();
        assert.equal(Array.isArray(body), false);
      }
    );
  });

  await t.test('POST /api/inventory with MongoDB disconnected and presentation mode disabled -> 503', async () => {
    await withEnv(
      { NODE_ENV: 'development', ALLOW_PRESENTATION_MODE: 'false', JWT_SECRET: prodSecret },
      async () => {
        const res = await fetch(`${baseUrl}/api/inventory`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
          body: JSON.stringify({ name: 'Apple', category: 'Produce', score: 90, status: 'Fresh' })
        });
        assert.equal(res.status, 503);
      }
    );
  });

  await t.test('PUT /api/inventory/:id with MongoDB disconnected and presentation mode disabled -> 503', async () => {
    await withEnv(
      { NODE_ENV: 'production', ALLOW_PRESENTATION_MODE: 'false', JWT_SECRET: prodSecret },
      async () => {
        const res = await fetch(`${baseUrl}/api/inventory/1`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
          body: JSON.stringify({ score: 85 })
        });
        assert.equal(res.status, 503);
      }
    );
  });

  await t.test('DELETE /api/inventory/:id with MongoDB disconnected and presentation mode disabled -> 503', async () => {
    await withEnv(
      { NODE_ENV: 'production', ALLOW_PRESENTATION_MODE: 'false', JWT_SECRET: prodSecret },
      async () => {
        const res = await fetch(`${baseUrl}/api/inventory/1`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${tokenA}` }
        });
        assert.equal(res.status, 503);
      }
    );
  });

  await t.test('Presentation mode PUT updates only allowed fields and cannot overwrite _id or addedBy', async () => {
    await withEnv(
      { NODE_ENV: 'development', ALLOW_PRESENTATION_MODE: 'true', JWT_SECRET: prodSecret },
      async () => {
        const postRes = await fetch(`${baseUrl}/api/inventory`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
          body: JSON.stringify({ name: 'Mango', category: 'Produce', score: 90, status: 'Fresh' })
        });
        assert.equal(postRes.status, 201);
        const created = await postRes.json();

        const putRes = await fetch(`${baseUrl}/api/inventory/${created._id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
          body: JSON.stringify({ _id: 'hijacked-id', addedBy: 'user-b', score: 77 })
        });
        assert.equal(putRes.status, 200);
        const updated = await putRes.json();
        assert.equal(updated._id, created._id);
        assert.equal(updated.addedBy, 'user-a');
        assert.equal(updated.score, 77);

        await fetch(`${baseUrl}/api/inventory/${created._id}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${tokenA}` }
        });
      }
    );
  });

  await t.test('Staff cannot modify (PUT -> 403) or delete (DELETE -> 403) another user inventory item', async () => {
    await withEnv(
      { NODE_ENV: 'development', ALLOW_PRESENTATION_MODE: 'true', JWT_SECRET: prodSecret },
      async () => {
        const postRes = await fetch(`${baseUrl}/api/inventory`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
          body: JSON.stringify({ name: 'Pear', category: 'Produce', score: 91, status: 'Fresh' })
        });
        assert.equal(postRes.status, 201);
        const created = await postRes.json();

        const listB = await fetch(`${baseUrl}/api/inventory`, {
          headers: { Authorization: `Bearer ${tokenB}` }
        });
        assert.equal(listB.status, 200);
        const itemsB = await listB.json();
        assert.equal(itemsB.some((i) => i._id === created._id), false);

        const putB = await fetch(`${baseUrl}/api/inventory/${created._id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenB}` },
          body: JSON.stringify({ score: 10 })
        });
        assert.equal(putB.status, 403);

        const delB = await fetch(`${baseUrl}/api/inventory/${created._id}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${tokenB}` }
        });
        assert.equal(delB.status, 403);

        await fetch(`${baseUrl}/api/inventory/${created._id}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${tokenA}` }
        });
      }
    );
  });

  await t.test('Admin can list, update, and delete another user inventory item', async () => {
    await withEnv(
      { NODE_ENV: 'development', ALLOW_PRESENTATION_MODE: 'true', JWT_SECRET: prodSecret },
      async () => {
        const postRes = await fetch(`${baseUrl}/api/inventory`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
          body: JSON.stringify({ name: 'Guava', category: 'Produce', score: 94, status: 'Fresh' })
        });
        assert.equal(postRes.status, 201);
        const created = await postRes.json();

        const listAdmin = await fetch(`${baseUrl}/api/inventory`, {
          headers: { Authorization: `Bearer ${tokenAdmin}` }
        });
        assert.equal(listAdmin.status, 200);
        const adminItems = await listAdmin.json();
        assert.equal(adminItems.some((i) => i._id === created._id), true);

        const putAdmin = await fetch(`${baseUrl}/api/inventory/${created._id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenAdmin}` },
          body: JSON.stringify({ score: 80 })
        });
        assert.equal(putAdmin.status, 200);
        const updated = await putAdmin.json();
        assert.equal(updated.score, 80);

        const delAdmin = await fetch(`${baseUrl}/api/inventory/${created._id}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${tokenAdmin}` }
        });
        assert.equal(delAdmin.status, 200);
      }
    );
  });
});
