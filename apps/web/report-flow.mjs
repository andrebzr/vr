/* global window, document */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import process from 'node:process';
import { test } from 'node:test';
import { chromium } from 'playwright-core';

// Run against the web app with Chrome installed: pnpm dev, then pnpm test:report.
test('montar, otimizar, salvar, reabrir e gerar PDF', async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const page = await browser.newPage({
      viewport: { width: 1366, height: 768 },
    });
    await page.goto(process.env.APP_URL || 'http://127.0.0.1:5173');
    const tab = (name) =>
      page
        .getByRole('navigation')
        .getByRole('button', { name, exact: true })
        .click();
    await tab('Array');
    const count = page.getByRole('spinbutton', {
      name: 'Caixas por array',
      exact: true,
    });
    await count.fill('6');
    await count.press('Enter');
    await page
      .getByRole('button', { name: 'Otimizar ângulos', exact: true })
      .click();
    await page
      .getByRole('button', { name: 'Aplicar', exact: true })
      .click({ timeout: 120000 });
    const angles = () =>
      page
        .locator('.splay-table select')
        .evaluateAll((selects) => selects.map((s) => s.value));
    const optimized = await angles();
    assert.equal(optimized.length, 5);
    await tab('Projeto');
    const name = 'Sonorização do auditório';
    await page.getByLabel('Nome do projeto', { exact: true }).fill(name);
    await page.getByLabel('Local', { exact: true }).fill('Auditório principal');
    await page.getByLabel('Data', { exact: true }).fill('2026-11-30');
    await page
      .getByRole('button', { name: 'Salvar projeto', exact: true })
      .click();
    await page
      .locator('.recent-projects button')
      .filter({ hasText: name })
      .waitFor();
    await page.reload();
    await tab('Projeto');
    await page
      .locator('.recent-projects button')
      .filter({ hasText: name })
      .click();
    await tab('Array');
    assert.deepEqual(await angles(), optimized);
    await page.getByRole('button', { name: 'Dispensar mensagem' }).click();
    await tab('Resultados');
    await page.locator('.curve-key').waitFor();
    const canvas = page
      .getByLabel('Vista lateral da plateia', { exact: true })
      .filter({ visible: true });
    await canvas.click({ position: { x: 210, y: 135 } });
    assert.ok(Number(await page.getByRole('slider').inputValue()) > 0);
    await page
      .locator('[aria-label="Resposta de frequência"] .uplot')
      .waitFor();
    const downloading = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Exportar CSV' }).click();
    const csv = await readFile(await (await downloading).path(), 'utf8');
    assert.equal(
      csv.split('\r\n').length,
      await page.locator('.points-scroll tr').count(),
    );
    assert.match(csv, /SPL RMS/);
    const screenshot = async (name) => {
      if (process.env.UPDATE_SCREENSHOTS)
        await page.screenshot({
          path: 'docs/screenshots/etapa-4b-' + name + '-1366x768.png',
        });
    };
    await page.evaluate(() => document.fonts.ready);
    await screenshot('resultados');
    await tab('Relatório');
    await page.getByText(/^Motor validado: 5\/5/).waitFor();
    await page.getByRole('heading', { name, exact: true }).waitFor();
    assert.equal(
      await page
        .locator('.report-columns section')
        .last()
        .locator('tbody tr')
        .count(),
      6,
    );
    await page.getByText('SPL pico', { exact: true }).waitFor();
    await screenshot('relatorio');
    await page.evaluate(() => {
      window.print = () => (document.body.dataset.printRequested = 'true');
    });
    await page.getByRole('button', { name: 'Imprimir / PDF' }).click();
    assert.equal(
      await page.locator('body').getAttribute('data-print-requested'),
      'true',
    );
    const pdf = await page.pdf({
      format: 'A4',
      printBackground: true,
      path: process.env.REPORT_PDF,
    });
    assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
    assert.ok(pdf.length > 10000);
  } finally {
    await browser.close();
  }
});
