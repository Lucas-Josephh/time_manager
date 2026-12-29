import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  createIpBanMiddleware,
  getClientIp,
} from '../src/common/security/ip-ban.middleware';

function fakeRequest(ip: string, forwarded?: string) {
  return {
    headers: forwarded ? { 'x-forwarded-for': forwarded } : {},
    socket: { remoteAddress: ip },
  } as unknown as IncomingMessage;
}

function fakeResponse() {
  const response = {
    statusCode: 200,
    headers: {} as Record<string, unknown>,
    body: '',
    setHeader(name: string, value: unknown) {
      response.headers[name] = value;
    },
    end(body: string) {
      response.body = body;
    },
  };
  return response;
}

describe('ip ban middleware', () => {
  let time: number;
  const setup = () => {
    time = 1_000_000;
    return createIpBanMiddleware({ now: () => time });
  };
  const send = (
    middleware: ReturnType<typeof createIpBanMiddleware>,
    ip = '10.0.0.1',
  ) => {
    const response = fakeResponse();
    const next = jest.fn();
    middleware(fakeRequest(ip), response as unknown as ServerResponse, next);
    return { response, passed: next.mock.calls.length === 1 };
  };

  it('lets an IP send 14 requests within a second', () => {
    const middleware = setup();
    for (let i = 0; i < 14; i++) expect(send(middleware).passed).toBe(true);
  });

  it('bans an IP on its 15th request within a second', () => {
    const middleware = setup();
    for (let i = 0; i < 14; i++) send(middleware);
    const { response, passed } = send(middleware);

    expect(passed).toBe(false);
    expect(response.statusCode).toBe(429);
    expect(JSON.parse(response.body)).toEqual({
      success: false,
      message: 'ip_banned',
      data: null,
    });
    expect(response.headers['Retry-After']).toBe(600);
  });

  it('keeps blocking a banned IP, then lets it back in after the ban', () => {
    const middleware = setup();
    for (let i = 0; i < 15; i++) send(middleware);

    time += 5 * 60_000;
    expect(send(middleware).passed).toBe(false);

    time += 5 * 60_000 + 1;
    expect(send(middleware).passed).toBe(true);
  });

  it('never limits a slower pace, however long it lasts', () => {
    const middleware = setup();
    for (let i = 0; i < 500; i++) {
      time += 100;
      expect(send(middleware).passed).toBe(true);
    }
  });

  it('counts each IP separately', () => {
    const middleware = setup();
    for (let i = 0; i < 15; i++) send(middleware, '10.0.0.1');

    expect(send(middleware, '10.0.0.1').passed).toBe(false);
    expect(send(middleware, '10.0.0.2').passed).toBe(true);
  });

  it('uses the last X-Forwarded-For entry, which a client cannot forge', () => {
    expect(getClientIp(fakeRequest('127.0.0.1', '1.1.1.1, 203.0.113.9'))).toBe(
      '203.0.113.9',
    );
    expect(getClientIp(fakeRequest('127.0.0.1'))).toBe('127.0.0.1');
  });
});
