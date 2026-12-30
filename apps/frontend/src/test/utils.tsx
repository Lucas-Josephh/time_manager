import { cleanup, render } from '@testing-library/react';
import { ConfigProvider } from 'antd';
import enUS from 'antd/locale/en_US';
import frFR from 'antd/locale/fr_FR';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, vi } from 'vitest';
import en from '../../messages/en.json';
import fr from '../../messages/fr.json';

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
  // jsdom does not implement pseudo-element styles used by Ant Design's scroll lock.
  const getComputedStyle = window.getComputedStyle.bind(window);
  vi.spyOn(window, 'getComputedStyle').mockImplementation((element) =>
    getComputedStyle(element),
  );
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

export function renderLocalized(
  children: ReactNode,
  locale: 'fr' | 'en' = 'fr',
) {
  return render(children, {
    wrapper: ({ children }) => (
      <NextIntlClientProvider
        locale={locale}
        messages={locale === 'fr' ? fr : en}
        timeZone="Europe/Paris"
      >
        <ConfigProvider
          locale={locale === 'fr' ? frFR : enUS}
          virtual={false}
          theme={{ token: { motion: false } }}
        >
          {children}
        </ConfigProvider>
      </NextIntlClientProvider>
    ),
  });
}

export function apiResponse(data: unknown, status = 200) {
  return Response.json({ success: status < 400, data }, { status });
}

export function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}
