import type { Page } from '@playwright/test';
import { expect, flushWrites, test } from './fixtures';

const dialog = (page: Page) => page.getByRole('dialog');
const main = (page: Page) => page.getByRole('main');
const card = (page: Page, name: string) => main(page).getByRole('list', { name: 'Gatitos' }).getByRole('listitem').filter({ hasText: name });

const floor = (page: Page) => main(page).getByRole('group', { name: /Piso de oficinas/ });
const office = (page: Page, name: RegExp) => floor(page).getByRole('button', { name });

test.describe('vista de lista', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('lia-os.hub-view', 'list'));
    await page.goto('#/hub');
  });

  test('añadir mis proyectos crea un gatito por proyecto, sin duplicar', async ({ page }) => {
    await main(page).getByRole('button', { name: 'Añadir mis proyectos' }).first().click();
    await expect(page.getByText('7 gatitos llegaron al Hub')).toBeVisible();
    await expect(main(page).getByRole('list', { name: 'Gatitos' }).getByRole('listitem')).toHaveCount(7);
    await expect(card(page, 'Viaje de fin de año').getByRole('img', { name: /Luna, trabajando, en la zona Viajes/ })).toBeVisible();

    await main(page).getByRole('button', { name: 'Añadir mis proyectos' }).first().click();
    await expect(page.getByText('Tus proyectos ya tienen gatito')).toBeVisible();
    await expect(main(page).getByRole('list', { name: 'Gatitos' }).getByRole('listitem')).toHaveCount(7);
  });

  test('el chat abre la tarea en Claude Duet y solo acepta enlaces seguros', async ({ page }) => {
    await main(page).getByRole('button', { name: 'Nuevo gatito' }).click();
    await dialog(page)
      .getByLabel(/^Nombre del gatito/)
      .fill('Canela');
    await dialog(page)
      .getByLabel(/^¿En qué trabaja\?/)
      .fill('Venta de Navidad');
    await dialog(page).getByLabel('Zona de juego').selectOption('Navidad');
    await dialog(page).getByLabel('Enlace de la tarea en Claude Duet').fill('javascript:alert(1)');
    await page.getByRole('button', { name: 'Guardar gatito' }).click();
    await expect(dialog(page).getByText('Escribe una URL completa')).toBeVisible();
    await dialog(page).getByLabel('Enlace de la tarea en Claude Duet').fill('https://claude.ai/duet/tarea-navidad');
    await page.getByRole('button', { name: 'Guardar gatito' }).click();
    await expect(dialog(page)).toHaveCount(0);

    const chat = card(page, 'Canela').getByRole('link', { name: 'Abrir chat de Canela' });
    await expect(chat).toHaveAttribute('href', 'https://claude.ai/duet/tarea-navidad');
    await expect(chat).toHaveAttribute('target', '_blank');
    await expect(chat).toHaveAttribute('rel', /noopener/);
  });

  test('pedir permiso lo lleva a la sala de juntas; resolverlo lo devuelve a su zona', async ({ page }) => {
    await main(page).getByRole('button', { name: 'Añadir mis proyectos' }).first().click();
    await expect(main(page).getByRole('list', { name: 'Gatitos' }).getByRole('listitem')).toHaveCount(7);

    // Pasar a «Necesita tu permiso» abre la ficha para escribir qué necesita.
    await card(page, 'Viaje de fin de año').getByLabel('Estado de Luna').selectOption('Necesita tu permiso');
    await expect(dialog(page).getByLabel('Estado')).toHaveValue('Necesita tu permiso');
    await page.getByRole('button', { name: 'Guardar gatito' }).click();
    await expect(dialog(page).getByText('Escribe qué necesita')).toBeVisible();
    await dialog(page)
      .getByLabel(/^¿Qué necesita de ti\?/)
      .fill('Aprobar el hotel de Cartagena');
    await page.getByRole('button', { name: 'Guardar gatito' }).click();
    await expect(dialog(page)).toHaveCount(0);

    const room = main(page).getByRole('list', { name: 'Sala de juntas' });
    await expect(room.getByRole('listitem')).toHaveCount(1);
    await expect(room).toContainText('Aprobar el hotel de Cartagena');
    await expect(room.getByRole('button', { name: 'Añadir enlace de Duet' })).toBeVisible();
    await expect(card(page, 'Viaje de fin de año').getByRole('img', { name: /Luna, necesita tu permiso/ })).toBeVisible();

    // Inicio avisa.
    await flushWrites(page);
    await page.goto('#/overview');
    await page.getByRole('button', { name: /1 gatito te espera en la sala de juntas/ }).click();
    await expect(page).toHaveURL(/#\/hub$/);

    await room.getByRole('button', { name: 'Resuelto' }).click();
    await expect(page.getByText('Luna vuelve a trabajar')).toBeVisible();
    await expect(main(page).getByRole('list', { name: 'Sala de juntas' })).toHaveCount(0);
    await flushWrites(page);
    await page.reload();
    await expect(card(page, 'Viaje de fin de año').getByLabel('Estado de Luna')).toHaveValue('Trabajando');
  });

  test('un estado sin pedidos se cambia al instante', async ({ page }) => {
    await main(page).getByRole('button', { name: 'Añadir mis proyectos' }).first().click();
    await card(page, 'Rutina diaria').getByLabel('Estado de Miel').selectOption('En pausa');
    await expect(card(page, 'Rutina diaria').getByRole('img', { name: /Miel, en pausa/ })).toBeVisible();
    await card(page, 'Rutina diaria').getByLabel('Estado de Miel').selectOption('Terminado');
    await expect(card(page, 'Rutina diaria').getByRole('img', { name: /Miel, terminado/ })).toBeVisible();
  });
});

test.describe('vista de oficina', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('#/hub');
    await main(page).getByRole('button', { name: 'Añadir mis proyectos' }).first().click();
    await expect(page.getByText('7 gatitos llegaron al Hub')).toBeVisible();
  });

  test('cada gatito tiene su oficina y al tocarla se abre su ficha', async ({ page }) => {
    await expect(main(page).getByRole('button', { name: 'Oficina', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(floor(page).getByRole('button', { name: /^Oficina de / })).toHaveCount(7);
    await expect(office(page, /Sala de juntas: nadie espera/)).toBeVisible();

    await office(page, /Oficina de Luna: Viaje de fin de año, trabajando/).click();
    const ficha = page.getByRole('dialog', { name: 'Oficina de Luna' });
    await expect(ficha.getByRole('button', { name: 'Añadir enlace de Duet' })).toBeVisible();
    await ficha.getByLabel('Estado de Luna').selectOption('En pausa');
    await expect(office(page, /Oficina de Luna: Viaje de fin de año, en pausa/)).toHaveCount(1);
    await ficha.getByRole('button', { name: 'Cerrar' }).click();
    await expect(ficha).toHaveCount(0);

    // También con el teclado.
    await office(page, /Oficina de Miel/).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog', { name: 'Oficina de Miel' })).toBeVisible();
  });

  test('quien pide permiso se sienta en la sala de juntas hasta que lo resuelves', async ({ page }) => {
    await office(page, /Oficina de Luna/).click();
    await page.getByRole('dialog', { name: 'Oficina de Luna' }).getByLabel('Estado de Luna').selectOption('Necesita tu permiso');
    const form = page.getByRole('dialog', { name: 'Editar gatito' });
    await form.getByLabel(/^¿Qué necesita de ti\?/).fill('Aprobar el hotel de Cartagena');
    await form.getByRole('button', { name: 'Guardar gatito' }).click();
    await expect(form).toHaveCount(0);
    const ficha = page.getByRole('dialog', { name: 'Oficina de Luna' });
    await expect(ficha).toContainText('Aprobar el hotel de Cartagena');
    await ficha.getByRole('button', { name: 'Cerrar' }).click();

    await expect(office(page, /Oficina de Luna: Viaje de fin de año, necesita tu permiso/)).toBeVisible();
    await office(page, /Sala de juntas: 1 gatito espera/).click();
    const sala = page.getByRole('dialog', { name: 'Sala de juntas' });
    await expect(sala.getByRole('list', { name: 'Sala de juntas' })).toContainText('Aprobar el hotel de Cartagena');
    await sala.getByRole('button', { name: 'Resuelto' }).click();
    await expect(page.getByText('Luna vuelve a trabajar')).toBeVisible();
    await expect(sala).toContainText('Nadie te espera por ahora');
    await expect(office(page, /Oficina de Luna: Viaje de fin de año, trabajando/)).toHaveCount(1);
  });

  test('la vista elegida se recuerda', async ({ page }) => {
    await main(page).getByRole('button', { name: 'Lista' }).click();
    await expect(main(page).getByRole('list', { name: 'Gatitos' }).getByRole('listitem')).toHaveCount(7);
    await expect(floor(page)).toHaveCount(0);
    await flushWrites(page);
    await page.reload();
    await expect(main(page).getByRole('button', { name: 'Lista' })).toHaveAttribute('aria-pressed', 'true');
    await expect(main(page).getByRole('list', { name: 'Gatitos' }).getByRole('listitem')).toHaveCount(7);
  });
});
