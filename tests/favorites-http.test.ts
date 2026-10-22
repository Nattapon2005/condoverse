import 'dotenv/config';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { hash } from 'bcryptjs';
import { db } from '../src/lib/db';
import { publicRoomWhere } from '../src/lib/projects';

test('favorites save, persist and remove on both local origins; cross-site writes remain blocked', async () => {
  const password = `Fixture-${randomUUID()}`;
  const user = await db.user.create({ data: {
    name: 'Favorites regression fixture', email: `favorites-${randomUUID()}@example.invalid`, passwordHash: await hash(password, 10),
  } });
  try {
    const project = await db.project.findFirst({ where: { published: true, status: 'ACTIVE' }, select: { id: true } });
    const room = await db.room.findFirst({ where: publicRoomWhere, select: { id: true } });
    assert.ok(project, 'A public project is required for this integration test');
    assert.ok(room, 'A public room is required for this integration test');
    for (const base of ['http://127.0.0.1:3000', 'http://localhost:3000']) {
      const csrf = await fetch(`${base}/api/auth/csrf`);
      const cookies = csrf.headers.getSetCookie().map(value => value.split(';')[0]);
      const { csrfToken } = await csrf.json();
      const auth = await fetch(`${base}/api/auth/callback/credentials`, {
        method: 'POST', redirect: 'manual',
        headers: { cookie: cookies.join('; '), origin: base, 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ email: user.email, password, csrfToken, callbackUrl: `${base}/dashboard`, json: 'true' }),
      });
      cookies.push(...auth.headers.getSetCookie().map(value => value.split(';')[0]));
      assert.ok(cookies.some(value => value.startsWith('next-auth.session-token=')), `Login failed at ${base}`);
      const cookie = cookies.join('; ');
      const targets: Record<string, string>[] = [{ projectId: project.id }, { roomId: room.id }];
      for (const target of targets) {
        const query: URLSearchParams = new URLSearchParams(target);
        const read = (): Promise<{ saved: boolean }> => fetch(`${base}/api/account/favorites?${query}`, { headers: { cookie } }).then(r => r.json());
        const toggle = (origin = base): Promise<Response> => fetch(`${base}/api/account/favorites`, {
          method: 'POST', headers: { cookie, origin, 'Content-Type': 'application/json' }, body: JSON.stringify(target),
        });
        assert.equal((await read()).saved, false);
        const saved = await toggle();
        assert.equal(saved.status, 200, await saved.clone().text());
        assert.equal((await saved.json()).saved, true);
        assert.equal((await read()).saved, true, 'Saved state must survive a fresh request');
        assert.equal((await toggle('https://untrusted.invalid')).status, 403);
        assert.equal((await read()).saved, true, 'Rejected requests must not modify favorites');
        assert.equal((await toggle()).status, 200);
        assert.equal((await read()).saved, false);
      }
      const guest: Response = await fetch(`${base}/api/account/favorites`, {
        method: 'POST', headers: { origin: base, 'Content-Type': 'application/json' }, body: JSON.stringify({ projectId: project.id }),
      });
      assert.equal(guest.status, 401, 'Guests should be asked to sign in, not rejected for local origin');
    }
  } finally {
    await db.user.delete({ where: { id: user.id } });
    await db.$disconnect();
  }
});
