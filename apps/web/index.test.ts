import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

test('a página inicial carrega o aplicativo em português', () => {
  const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
  expect(html).toContain('lang="pt-BR"');
  expect(html).toContain('src="/src/main.tsx"');
});
