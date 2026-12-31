import { expect, test, type Browser, type Page } from "@playwright/test";

async function joinPlayer(browser: Browser, roomCode: string, nickname: string, avatar: string): Promise<Page> {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.goto("/j/" + roomCode);
  await page.getByTestId("nickname").fill(nickname);
  await page.getByTestId("avatar-" + avatar).click();
  await page.getByTestId("join-submit").click();
  await expect(page.getByTestId("play-page")).toBeVisible();
  return page;
}

test("TV + host + 3 players can finish a short game", async ({ browser }) => {
  const tvCtx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const tv = await tvCtx.newPage();
  await tv.goto("/tv");
  await tv.getByTestId("tv-start").click();
  await expect(tv.getByTestId("room-code")).toBeVisible({ timeout: 20_000 });
  const roomCode = (await tv.getByTestId("room-code").innerText()).trim();

  const hostCtx = await browser.newContext();
  const host = await hostCtx.newPage();
  const hostKey = await tv.evaluate((code) => window.localStorage.getItem("quiz:host-preview:" + code), roomCode);
  expect(hostKey).toBeTruthy();
  await host.goto("/h/" + roomCode + "?k=" + hostKey);
  await expect(host.getByTestId("host-page")).toBeVisible();

  const p1 = await joinPlayer(browser, roomCode, "Ana", "raposa");
  const p2 = await joinPlayer(browser, roomCode, "Rui", "polvo");
  const p3 = await joinPlayer(browser, roomCode, "Ines", "cacto");

  await p1.reload();
  await expect(p1.getByTestId("play-page")).toBeVisible();
  await expect(p1.getByText("Ana")).toBeVisible();

  await host.getByTestId("host-start").click();
  await host.getByTestId("host-pause").click();
  await expect(tv.getByText("Pausa")).toBeVisible();
  await host.getByTestId("host-pause").click();

  for (let round = 0; round < 3; round++) {
    await expect(p1.getByText("Responde")).toBeVisible({ timeout: 15_000 });
    for (const player of [p1, p2, p3]) {
      const numeric = player.getByTestId("numeric-input");
      const choice = player.getByTestId("choice-A");
      if (await numeric.isVisible().catch(() => false)) {
        await numeric.fill("1");
        await player.getByTestId("submit-answer").click();
      } else if (await choice.isVisible().catch(() => false)) {
        await choice.click();
      } else {
        await host.getByTestId("host-skip").click();
        break;
      }
    }
    await host.getByTestId("host-next").click();
    await host.getByTestId("host-next").click();
  }

  await expect(tv.getByText("Pódio").or(tv.locator(".podium"))).toBeVisible({ timeout: 20_000 });
  await host.getByTestId("host-again").click();
  await expect(tv.getByText("À espera do anfitrião")).toBeVisible();
});
