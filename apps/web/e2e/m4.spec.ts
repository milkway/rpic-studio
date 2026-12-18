import { test, expect } from "@playwright/test";

// Documentos m4 (Circuit_macros): o m4 (rm4) expande num worker, com a
// biblioteca servida em /circuit-macros/, e o rpic desenha o pic expandido.
test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForSelector('[data-testid="preview-stage"] svg', { timeout: 20_000 });
});

const stage = '[data-testid="preview-stage"] svg';
const selectAll = process.platform === "darwin" ? "Meta+a" : "Control+a";

async function loadM4Example(page: import("@playwright/test").Page) {
  await page.getByTestId("examples-menu").click();
  await page.getByRole("menuitem", { name: /Circuit_macros source|Fonte do Circuit_macros/ }).click();
  // o rótulo `load` só existe no circuito: não é o SVG do documento anterior
  await expect(page.locator(stage)).toContainText("load", { timeout: 20_000 });
}

test("o exemplo do Circuit_macros desenha o circuito e entra no modo m4", async ({ page }) => {
  await loadM4Example(page);
  await expect(page.getByTestId("compile-status")).toHaveAttribute("data-state", "ok");
  await expect(page.getByTestId("m4-badge")).toBeVisible();
  // o que depende das posições do fonte fica desligado
  await expect(page.getByTestId("defaults-button")).toHaveCount(0);
  // resistores em zigue-zague e a fonte: bem mais que as 3 formas das boas-vindas
  expect(await page.locator(`${stage} [id^="s"]`).count()).toBeGreaterThan(30);
  // exporta o fonte como .m4 e o pic expandido como .pic
  await page.getByTestId("export-button").click();
  await expect(page.getByTestId("export-m4")).toBeVisible();
  await expect(page.getByTestId("export-pic")).toBeVisible();
});

test("editar o fonte m4 redesenha; erro do m4 aponta a linha e mantém o desenho", async ({ page }) => {
  await loadM4Example(page);
  const code = page.locator('[data-testid="code-pane"] .cm-content');
  await code.click();
  await page.keyboard.press(selectAll);
  await page.keyboard.type(".PS\ncct_init\nresistor(right_ elen_); llabel(,peabiru,)\n.PE");
  await expect(page.locator(stage)).toContainText("peabiru", { timeout: 10_000 });

  await page.keyboard.press(selectAll);
  await page.keyboard.type(".PS\ncct_init\ninclude(`nao-existe.m4')\n.PE");
  const error = page.getByTestId("compile-error");
  await expect(error).toBeVisible({ timeout: 10_000 });
  await expect(error).toContainText("nao-existe.m4");
  await expect(page.getByTestId("compile-status")).toHaveAttribute("data-state", "error");
  // o último circuito bom continua na tela
  await expect(page.locator(stage)).toContainText("peabiru");
});

test("uma macro em laço não trava o editor", async ({ page }) => {
  await loadM4Example(page);
  const code = page.locator('[data-testid="code-pane"] .cm-content');
  await code.click();
  await page.keyboard.press(selectAll);
  await page.keyboard.type("# rpic: m4\ndefine(`f', `f(f($1))')f(x)");
  await expect(page.getByTestId("compile-error")).toBeVisible({ timeout: 20_000 });
  // e o editor segue vivo: um pic comum volta a desenhar
  await page.keyboard.press(selectAll);
  await page.keyboard.type('box "vivo"');
  await expect(page.locator(stage)).toContainText("vivo", { timeout: 10_000 });
  await expect(page.getByTestId("m4-badge")).toHaveCount(0);
  await expect(page.getByTestId("defaults-button")).toBeVisible();
});

test("sair do modo m4 devolve a edição do pic comum", async ({ page }) => {
  await loadM4Example(page);
  await page.getByTestId("examples-menu").click();
  await page.getByRole("menuitem").first().click();
  await expect(page.getByTestId("m4-badge")).toHaveCount(0);
  await expect(page.locator(stage)).not.toContainText("load", { timeout: 10_000 });
  await expect(page.getByTestId("compile-status")).toHaveAttribute("data-state", "ok");
});
