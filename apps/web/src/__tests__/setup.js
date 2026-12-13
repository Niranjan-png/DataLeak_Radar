import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterEach } from 'vitest';

class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}

globalThis.ResizeObserver = ResizeObserverMock;

// Console pages are code-split with React.lazy. The first dynamic import in a cold test worker
// includes Vite's on-demand transform, which can exceed the 1s default for findBy* queries.
configure({ asyncUtilTimeout: 5000 });

afterEach(() => {
  cleanup();
  document.cookie = 'dlr_csrf_token=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
});
