import request from 'supertest';
import { useAuthFixture } from './auth.fixture';
describe('Auth: no request limit', () => {
  const context = useAuthFixture();
  const { origin } = context;

  it('never answers 429 to repeated failed sign-ins', async () => {
    for (let i = 0; i < 6; i++) {
      await request(context.app.getHttpServer())
        .post('/api/auth/sign-in/email')
        .set('Origin', origin)
        .set('X-Forwarded-For', '192.0.2.20')
        .send({ email: 'admin@example.com', password: 'wrong' })
        .expect(401);
    }
  });
});
