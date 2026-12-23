import { test, expect } from "@playwright/test";

const RC = `RC low-pass
V1 in 0 PULSE(0 5 0 1u 1u 10m 20m)
R1 in out 1k
C1 out 0 1u
.tran 20u 5m
.end
`;

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});

test("uma netlist SPICE vira a figura do editor", async ({ page }) => {
  await page.getByTestId("netlist-button").click();
  await page.getByTestId("netlist-text").fill(RC);
  await page.getByTestId("netlist-draw").click();

  // o diálogo fecha e o documento é a figura, marcada para simular
  await expect(page.getByTestId("netlist-text")).toBeHidden({ timeout: 30_000 });
  const code = page.locator('[data-testid="code-pane"] .cm-content');
  await expect(code).toContainText("spice = 1");
  await expect(code).toContainText("R1: resistor(");
  await expect(code).toContainText(".tran 20u 5m");
  // e simula: a aba Simulate abre sozinha para uma figura `spice = 1`
  await expect(page.getByRole("tab", { name: /Simulate|SIM/ })).toHaveAttribute(
    "aria-selected",
    "true",
  );
});

test("um cartão que a figura não leva é apontado pela linha", async ({ page }) => {
  await page.getByTestId("netlist-button").click();
  await page.getByTestId("netlist-text").fill("t\nA1 a 0 V=1\nR1 a 0 1k\n.end\n");
  await page.getByTestId("netlist-draw").click();

  const problem = page.getByTestId("netlist-problem");
  await expect(problem).toBeVisible({ timeout: 30_000 });
  await expect(problem).toContainText("line 2");
  // o diálogo continua aberto, com a netlist
  await expect(page.getByTestId("netlist-text")).toHaveValue(/A1 a 0/);
});

test("uma netlist com subcircuito leva a definição na própria figura", async ({ page }) => {
  const deck = `divider in a subcircuit
V1 in 0 DC 10
X1 in out half
RL out 0 10k
.subckt half a b
R1 a b 1k
R2 b 0 1k
.ends
.op
.end
`;
  await page.getByTestId("netlist-button").click();
  await page.getByTestId("netlist-text").fill(deck);
  await page.getByTestId("netlist-draw").click();

  await expect(page.getByTestId("netlist-text")).toBeHidden({ timeout: 30_000 });
  const code = page.locator('[data-testid="code-pane"] .cm-content');
  await expect(code).toContainText(".subckt half a b");
  await expect(code).toContainText(". R1 a b 1k");
  await expect(code).toContainText(".ends");
});
