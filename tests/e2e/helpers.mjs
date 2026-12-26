// Lo que comparten las pruebas en Chrome: servir la página compilada, abrirla y manejar el tapete.
import { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
import { preview } from 'vite';

const SHOTS = process.env.SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
let server, browser, url;
let broken = null;
/** El servidor responde con error a lo que coincida, también a lo que pide un Worker. Con `null` vuelve a la normalidad. */
export const breakRequests = (pattern) => { broken = pattern; };
const launch = () => puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', headless: true, args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
export function useBrowser() {
  before(async () => {
    // Con SITE se prueba una página ya publicada en vez de la compilada aquí.
    if (process.env.SITE) { url = `${process.env.SITE.replace(/\/$/, '')}/`; browser = await launch(); return; }
    server = await preview({ root: 'apps/web', logLevel: 'error', preview: { port: 0, host: '127.0.0.1' } });
    const [serve] = server.httpServer.listeners('request');
    server.httpServer.removeListener('request', serve);
    server.httpServer.on('request', (req, res) => { if (broken?.test(req.url)) { res.statusCode = 503; res.end(); } else serve(req, res); });
    url = server.resolvedUrls.local[0];
    browser = await launch();
  });
  after(async () => { await browser?.close(); await server?.close(); });
}

/** Abre la página en `path` con un perfil nuevo. Al terminar, no debe haber errores en la consola. */
export async function open(t, path, width, height, touch = false) {
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.setViewport({ width, height, hasTouch: touch, isMobile: touch });
  await page.goto(`${url}#/${path}`, { waitUntil: 'networkidle0' });
  t.after(async () => {
    if (SHOTS && !t.passed) await page.screenshot({ path: `${SHOTS}/fallo-${t.name.slice(0, 20).replace(/\W+/g, '-')}.png` });
    await ctx.close();
    assert.deepEqual(errors, []);
  });
  const shot = (name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png` });
  /** Coordenadas de pantalla de un punto del tapete. */
  const at = (x, y) => page.evaluate((x, y) => {
    const m = document.querySelector('.flat > svg > g').getScreenCTM();
    return { x: m.a * x + m.e, y: m.d * y + m.f };
  }, x, y);
  const col = (c, rowY) => at(233 + 14 * (c - 1), rowY);
  const drag = async (a, b) => { await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 4 }); await page.mouse.move(b.x, b.y, { steps: 6 }); await page.mouse.up(); };
  const tile = async (n) => { const b = await (await page.$(`.part:nth-child(${n})`)).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
  const text = (sel) => page.$eval(sel, (e) => e.innerText);
  const button = (name) => page.evaluate((n) => [...document.querySelectorAll('button')].find((b) => b.offsetParent && b.innerText.trim() === n).click(), name);
  const waitText = (s, timeout = 5000) => page.waitForFunction((s) => document.body.innerText.includes(s), { timeout }, s);
  const done = () => page.$$eval('.mark[data-done]', (m) => m.length);
  /** Espera a que el tapete se reajuste tras cambiar de tamaño. */
  const settled = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
  return { page, errors, settled, shot, at, col, drag, tile, text, button, waitText, done };
}

/** Guarda un progreso y vuelve a abrir la página. */
export const seed = async (page, progress) => { await page.evaluate((p) => localStorage.setItem('learn-micro', JSON.stringify(p)), progress); await page.reload({ waitUntil: 'networkidle0' }); };
export const stored = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('learn-micro')));
/** Cambia el programa escribiendo en el editor, como lo haría un estudiante. */
export const type = async (page, source) => {
  await page.waitForSelector('.cm-content');
  await page.click('.cm-content');
  await page.keyboard.down('Control'); await page.keyboard.press('a'); await page.keyboard.up('Control');
  await page.keyboard.press('Backspace');
  await page.evaluate((s) => document.execCommand('insertText', false, s), source);
};

/** Pasa a 3D y espera a que la cámara se quede quieta. */
export const to3d = async (page, button) => { await button('3D'); await still(page); };
export const still = (page) => page.waitForFunction(() => document.querySelector('.space')?.toScreen?.('bb.a1'), { timeout: 20000 });
export const on = (page, p) => page.evaluate((p) => document.querySelector('.space').toScreen(p), p);
export const card = (page, text) => page.waitForFunction((t) => document.querySelector('.info-card')?.innerText.includes(t), { timeout: 5000 }, text);
