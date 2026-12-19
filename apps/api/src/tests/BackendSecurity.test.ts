import assert from 'node:assert/strict';
import test from 'node:test';
import type { Request, Response } from 'express';
import { AuthController } from '../controllers/auth.controller';
import { MovieController } from '../controllers/movie.controller';
import { PaymentController } from '../controllers/payment.controller';
import type { AuthRequest } from '../middlewares/auth.middleware';
import { SecurityGuard } from '../middlewares/SecurityGuard';
import { MemoryStore } from '../services/MemoryStore';
import { CryptoHelper } from '../utils/crypto';
import { ImageProxy } from '../utils/ImageProxy';

async function createTestStore() {
  const db = new MemoryStore();
  const helper = new CryptoHelper();
  await db.user.create({
    data: {
      username: 'user',
      email: 'user@user.com',
      password: helper.hashPassword('user123'),
      isVerified: true,
      role: 'user',
      profile: { create: { fullName: 'Test User' } },
      balance: { create: { balance: 100_000 } },
    },
  });
  await db.user.create({
    data: {
      username: 'user2',
      email: 'user2@user.com',
      password: helper.hashPassword('user2-123'),
      isVerified: true,
      role: 'user',
      profile: { create: { fullName: 'Second User' } },
      balance: { create: { balance: 50_000 } },
    },
  });
  return db;
}

function createMockResponse() {
  const result: { statusCode: number; body: unknown } = {
    statusCode: 200,
    body: null,
  };
  const res = {
    status(code: number) {
      result.statusCode = code;
      return res;
    },
    send(payload: unknown) {
      result.body = payload;
      return res;
    },
    json(payload: unknown) {
      result.body = payload;
      return res;
    },
    setHeader() {
      return res;
    },
  };
  return { res: res as unknown as Response, result };
}

test('CryptoHelper hashes with 100k PBKDF2 and verifies using timingSafeEqual', () => {
  const helper = new CryptoHelper();
  const hash = helper.hashPassword('supersecret123');
  assert.ok(hash.includes(':100000:'));
  assert.equal(helper.comparePassword('supersecret123', hash), true);
  assert.equal(helper.comparePassword('wrongpassword', hash), false);
});

test('SecurityGuard blocks SQLi, XSS, prototype pollution, and enforces numeric bounds', () => {
  const guard = new SecurityGuard();
  assert.ok(guard.inspectValue("' OR 1=1 --", 'email'));
  assert.ok(guard.inspectValue("'OR'1'='1", 'search'));
  assert.ok(guard.inspectValue('UNION SELECT * FROM users', 'search'));
  assert.ok(guard.inspectValue('<script>alert(1)</script>', 'title'));
  assert.ok(guard.inspectValue('javascript:alert(1)', 'imdbLink'));
  assert.ok(guard.inspectValue({ ['__proto__']: { admin: true } }));

  // Passwords containing symbols should not trigger SQLi false positives
  assert.equal(guard.inspectValue("MyP@ss'123=ok", 'password'), null);

  assert.equal(SecurityGuard.parsePositiveInt('42', 1, 100), 42);
  assert.equal(SecurityGuard.parsePositiveInt('-5', 1, 100), null);
  assert.equal(SecurityGuard.parseBoundedNumber('50000', 10000, 10000000), 50000);
  assert.equal(SecurityGuard.parseBoundedNumber('500', 10000, 10000000), null);
  assert.equal(SecurityGuard.parseBoundedNumber('not-a-number', 10000, 10000000), null);
});

test('ImageProxy enforces HTTPS whitelist, raster MIME types, and blocks SSRF targets', async () => {
  const proxy = new ImageProxy(['lh3.googleusercontent.com', 'picsum.photos']);
  await assert.rejects(
    proxy.validateTargetUrl('http://picsum.photos/200'),
    /HTTPS/,
  );
  await assert.rejects(
    proxy.validateTargetUrl('https://127.0.0.1/secret'),
    /blocked/,
  );
  await assert.rejects(
    proxy.validateTargetUrl('https://localhost/admin'),
    /blocked/,
  );
  await assert.rejects(
    proxy.validateTargetUrl('https://169.254.169.254/latest/meta-data/'),
    /blocked/,
  );
  await assert.rejects(
    proxy.validateTargetUrl('https://evil.example.com/image.png'),
    /whitelist/,
  );
  assert.equal(proxy.isAllowedContentType('image/png'), true);
  assert.equal(proxy.isAllowedContentType('image/svg+xml'), false);
  assert.equal(proxy.isAllowedContentType('text/html'), false);
  assert.equal(proxy.isPrivateIp('10.0.0.5'), true);
  assert.equal(proxy.isPrivateIp('172.16.0.1'), true);
  assert.equal(proxy.isPrivateIp('192.168.1.10'), true);
  assert.equal(proxy.isPrivateIp('8.8.8.8'), false);
});

test('AuthController blocks role escalation on register, hides password hash, and checks ownership', async () => {
  const db = await createTestStore();
  const controller = new AuthController(db);

  const regMock = createMockResponse();
  await controller.register(
    {
      body: {
        fullName: 'Test Member',
        username: 'testmember',
        email: 'member@example.com',
        password: 'password123',
        role: 'admin',
      },
    } as Request,
    regMock.res,
  );
  assert.equal(regMock.result.statusCode, 201);
  const regPayload = regMock.result.body as {
    data: { role: string };
  };
  assert.equal(regPayload.data.role, 'user');

  const loginMock = createMockResponse();
  await controller.login(
    {
      body: { email: 'user@user.com', password: 'user123' },
    } as Request,
    loginMock.res,
  );
  assert.equal(loginMock.result.statusCode, 200);
  const loginPayload = loginMock.result.body as {
    success: boolean;
    data: { token: string; user: Record<string, unknown> };
  };
  assert.equal(loginPayload.success, true);
  assert.ok(loginPayload.data.token);
  assert.equal('password' in loginPayload.data.user, false);

  const unauthDel = createMockResponse();
  await controller.deleteAccount({ body: { id: 1 } } as AuthRequest, unauthDel.res);
  assert.equal(unauthDel.result.statusCode, 401);

  const crossDel = createMockResponse();
  await controller.deleteAccount(
    {
      user: { id: 2, email: 'user2@user.com', username: 'user2', role: 'user' },
      body: { id: 1 },
    } as AuthRequest,
    crossDel.res,
  );
  assert.equal(crossDel.result.statusCode, 403);
});

test('PaymentController prevents concurrent withdrawal race conditions', async () => {
  const db = await createTestStore();
  const payment = new PaymentController(db);

  const badWithdraw = createMockResponse();
  await payment.withdraw(
    {
      user: { id: 1, email: 'user@user.com', username: 'user', role: 'user' },
      body: { amount: 'abc' },
    } as AuthRequest,
    badWithdraw.res,
  );
  assert.equal(badWithdraw.result.statusCode, 400);

  // User starts with 100000; issue two simultaneous 80000 withdrawals
  const w1 = createMockResponse();
  const w2 = createMockResponse();
  await Promise.all([
    payment.withdraw(
      {
        user: { id: 1, email: 'user@user.com', username: 'user', role: 'user' },
        body: { amount: 80000 },
      } as AuthRequest,
      w1.res,
    ),
    payment.withdraw(
      {
        user: { id: 1, email: 'user@user.com', username: 'user', role: 'user' },
        body: { amount: 80000 },
      } as AuthRequest,
      w2.res,
    ),
  ]);

  const statuses = [w1.result.statusCode, w2.result.statusCode].sort();
  assert.deepEqual(statuses, [200, 400]);

  const finalBalance = await db.userBalance.findUnique({ where: { userId: 1 } });
  assert.equal(finalBalance?.balance, 20000);
});

test('MovieController rejects unsafe non-HTTPS external links', async () => {
  const db = new MemoryStore();
  const movieController = new MovieController(db);

  const mock = createMockResponse();
  await movieController.createMovie(
    {
      user: { id: 1, email: 'superadmin@superadmin.com', username: 'superadmin', role: 'superadmin' },
      body: {
        title: 'Unsafe Movie',
        imdbLink: 'javascript:alert(1)',
      },
    } as unknown as AuthRequest,
    mock.res,
  );
  assert.equal(mock.result.statusCode, 400);
});
