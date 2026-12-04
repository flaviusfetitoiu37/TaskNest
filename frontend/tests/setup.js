import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach } from 'vitest';
import { resetMockData } from '../src/mock/server.js';

beforeEach(() => {
  localStorage.clear();
  resetMockData();
});

afterEach(() => cleanup());
