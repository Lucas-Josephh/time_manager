import type { AxiosAdapter } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiClient, request } from './client';

describe('request', () => {
  const initialAdapter = apiClient.defaults.adapter;
  const adapter = vi.fn<AxiosAdapter>();

  beforeEach(() => {
    let count = 0;
    adapter.mockReset().mockImplementation(async (config) => ({
      data: { success: true, message: 'ok', data: ++count },
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    }));
    apiClient.defaults.adapter = adapter;
  });

  afterEach(() => {
    apiClient.defaults.adapter = initialAdapter;
  });

  it('sends identical reads once while the first is under way', async () => {
    const read = () => request({ url: '/clock', params: { page: 1 } });

    await expect(Promise.all([read(), read()])).resolves.toEqual([1, 1]);
    await expect(read()).resolves.toBe(2);
    expect(adapter).toHaveBeenCalledTimes(2);
  });

  it('keeps reads with other parameters, and every write, apart', async () => {
    await Promise.all([
      request({ url: '/clock', params: { page: 1 } }),
      request({ url: '/clock', params: { page: 2 } }),
      request({ url: '/clock', method: 'post' }),
      request({ url: '/clock', method: 'post' }),
    ]);
    expect(adapter).toHaveBeenCalledTimes(4);
  });

  it('does not share a read sent before a change', async () => {
    const send = adapter.getMockImplementation()!;
    let answer = () => {};
    adapter.mockImplementationOnce(async (config) => {
      await new Promise<void>((resolve) => (answer = resolve));
      return send(config);
    });
    const outdated = request({ url: '/clock' });
    await request({ url: '/clock', method: 'post' });
    await request({ url: '/clock' });

    expect(adapter).toHaveBeenCalledTimes(3);
    answer();
    await outdated;
  });

  it('asks again after a failure', async () => {
    adapter.mockRejectedValueOnce(new ApiError('network_error'));

    await expect(request({ url: '/clock' })).rejects.toThrow('network_error');
    await expect(request({ url: '/clock' })).resolves.toBe(1);
  });
});
