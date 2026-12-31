import { expect, test, type Browser, type Page, type WebSocket } from "@playwright/test";

function partySockets(sockets: WebSocket[]): WebSocket[] {
  return sockets.filter((ws) => ws.url().includes("/parties/main/"));
}

function openPartySockets(sockets: WebSocket[]): WebSocket[] {
  return partySockets(sockets).filter((ws) => !ws.isClosed());
}

function trackSockets(page: Page): WebSocket[] {
  const sockets: WebSocket[] = [];
  page.on("websocket", (ws) => {
    sockets.push(ws);
  });
  return sockets;
}

async function expectNoRateLimit(page: Page) {
  await expect(page.getByText("Demasiados pedidos")).toHaveCount(0);
}

async function joinPlayer(browser: Browser, roomCode: string, nickname: string, avatar: string): Promise<Page> {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const sockets = trackSockets(page);
  await page.goto("/j/" + roomCode);
  await page.getByTestId("nickname").fill(nickname);
  const color = avatar.split("-")[0] || "cobalt";
  const accessory = avatar.split("-")[1] || "none";
  await page.getByTestId("color-" + color).click();
  await page.getByTestId("accessory-" + accessory).click();
  await page.getByTestId("join-submit").click();
  await expect(page.getByTestId("play-page")).toBeVisible();
  await expect(page.getByText(nickname)).toBeVisible();
  await expectNoRateLimit(page);
  await expect.poll(() => openPartySockets(sockets).length).toBe(1);
  return page;
}

async function answerIfPossible(player: Page): Promise<boolean> {
  const numeric = player.getByTestId("numeric-input");
  const choice = player.getByTestId("choice-A");
  const slider = player.getByTestId("slider-input");
  const grid = player.getByTestId("grid-1");
  const reaction = player.getByTestId("reaction-pad");
  if (await numeric.isVisible().catch(() => false)) {
    await numeric.fill("1");
    await player.getByTestId("submit-answer").click();
    return true;
  }
  if (await choice.isVisible().catch(() => false)) {
    await choice.click();
    return true;
  }
  if (await slider.isVisible().catch(() => false)) {
    await player.getByTestId("submit-answer").click();
    return true;
  }
  if (await grid.isVisible().catch(() => false)) {
    await grid.click();
    return true;
  }
  if (await reaction.isVisible().catch(() => false)) {
    await player.waitForTimeout(600);
    await reaction.click();
    return true;
  }
  return false;
}

test("TV + host + 3 players can finish a short game", async ({ browser }) => {
  const tvCtx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const tv = await tvCtx.newPage();
  const tvSockets = trackSockets(tv);
  await tv.goto("/tv");
  await tv.getByTestId("tv-start").click();
  await expect(tv.getByTestId("room-code")).toBeVisible({ timeout: 20_000 });
  await expect(tv.getByText("Anfitrião (uma vez)")).toBeVisible();
  await expect.poll(() => openPartySockets(tvSockets).length).toBe(1);
  const roomCode = (await tv.getByTestId("room-code").innerText()).trim();

  const hostCtx = await browser.newContext();
  const host = await hostCtx.newPage();
  const hostSockets = trackSockets(host);
  const hostKey = await tv.evaluate((code) => window.localStorage.getItem("quiz:host-preview:" + code), roomCode);
  expect(hostKey).toBeTruthy();
  await host.goto("/h/" + roomCode + "?k=" + hostKey);
  await expect(host.getByTestId("host-page")).toBeVisible();
  await expect(host.getByTestId("host-start")).toBeVisible();
  await expectNoRateLimit(host);
  await expect.poll(() => openPartySockets(hostSockets).length).toBe(1);

  const p1 = await joinPlayer(browser, roomCode, "Ana", "cobalt-none");
  const p2 = await joinPlayer(browser, roomCode, "Rui", "coral-hat");
  const p3 = await joinPlayer(browser, roomCode, "Ines", "mint-glasses");

  const p1ReloadSockets = trackSockets(p1);
  await p1.reload();
  await expect(p1.getByTestId("play-page")).toBeVisible();
  await expect(p1.getByText("Ana")).toBeVisible();
  await expectNoRateLimit(p1);
  await expect.poll(() => openPartySockets(p1ReloadSockets).length).toBe(1);

  await p1.evaluate(() => window.dispatchEvent(new Event("online")));
  await p1.waitForTimeout(400);
  await expectNoRateLimit(p1);

  await host.getByTestId("host-start").click();
  await host.getByTestId("host-pause").click();
  await expect(tv.getByText("Pausa")).toBeVisible();
  await expect(tv.getByTestId("tv-reissue")).toBeVisible();
  await host.getByTestId("host-pause").click();

  for (let round = 0; round < 3; round++) {
    await expect(p1.getByText("Responde")).toBeVisible({ timeout: 15_000 });
    let answered = 0;
    for (const player of [p1, p2, p3]) {
      if (await answerIfPossible(player)) answered += 1;
    }
    if (answered === 0) await host.getByTestId("host-skip").click();
    await expect(tv.getByTestId("tv-reveal")).toBeVisible({ timeout: 15_000 });
    await expectNoRateLimit(p1);
    await expectNoRateLimit(p2);
    await expectNoRateLimit(p3);
    await host.getByTestId("host-next").click();
    await host.getByTestId("host-next").click();
  }

  await expect(tv.getByTestId("podium-stage")).toBeVisible({ timeout: 20_000 });
  await host.getByTestId("host-again").click();
  await expect(tv.getByText("À espera do anfitrião")).toBeVisible();
  await expectNoRateLimit(tv);
});

test("each client keeps one party socket and never shows RATE_LIMITED", async ({ browser }) => {
  const tv = await (await browser.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
  const tvSockets = trackSockets(tv);
  await tv.goto("/tv");
  await tv.getByTestId("tv-start").click();
  await expect(tv.getByTestId("room-code")).toBeVisible({ timeout: 20_000 });
  await expect(tv.getByText("Anfitrião (uma vez)")).toBeVisible();
  const roomCode = (await tv.getByTestId("room-code").innerText()).trim();
  await expect.poll(() => openPartySockets(tvSockets).length).toBe(1);
  expect(partySockets(tvSockets).length).toBe(1);

  const tvReloadSockets = trackSockets(tv);
  await tv.reload();
  await expect(tv.getByTestId("room-code")).toBeVisible();
  await expect.poll(() => openPartySockets(tvReloadSockets).length).toBe(1);
  expect(partySockets(tvReloadSockets).length).toBe(1);

  const host = await (await browser.newContext()).newPage();
  const hostSockets = trackSockets(host);
  const hostKey = await tv.evaluate((code) => window.localStorage.getItem("quiz:host-preview:" + code), roomCode);
  await host.goto("/h/" + roomCode + "?k=" + hostKey);
  await expect(host.getByTestId("host-page")).toBeVisible();
  await expect(host.getByTestId("host-start")).toBeVisible();
  await expectNoRateLimit(host);
  await expect.poll(() => openPartySockets(hostSockets).length).toBe(1);

  const player = await joinPlayer(browser, roomCode, "Ana", "cobalt-none");
  const playSockets = trackSockets(player);
  await player.reload();
  await expect(player.getByTestId("play-page")).toBeVisible();
  await expectNoRateLimit(player);
  await expect.poll(() => openPartySockets(playSockets).length).toBe(1);
  expect(partySockets(playSockets).length).toBe(1);

  await player.evaluate(() => window.dispatchEvent(new Event("online")));
  await player.waitForTimeout(500);
  await expectNoRateLimit(player);
  await expect.poll(() => openPartySockets(playSockets).length).toBe(1);
});

test("closing the phone tab and reopening the join link resumes the same player", async ({ browser }) => {
  const tv = await (await browser.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
  await tv.goto("/tv");
  await tv.getByTestId("tv-start").click();
  await expect(tv.getByTestId("room-code")).toBeVisible({ timeout: 20_000 });
  const roomCode = (await tv.getByTestId("room-code").innerText()).trim();
  const hostKey = await tv.evaluate((code) => window.localStorage.getItem("quiz:host-preview:" + code), roomCode);
  const host = await (await browser.newContext()).newPage();
  await host.goto("/h/" + roomCode + "?k=" + hostKey);

  const phoneCtx = await browser.newContext();
  const phone = await phoneCtx.newPage();
  await phone.goto("/j/" + roomCode);
  await phone.getByTestId("nickname").fill("Ana");
  await phone.getByTestId("join-submit").click();
  await expect(phone.getByTestId("play-page")).toBeVisible();
  await expect(phone.getByText("Ana")).toBeVisible();
  const token = await phone.evaluate((code) => window.localStorage.getItem("quiz:session:" + code), roomCode);
  expect(token).toBeTruthy();
  await phone.close();

  const again = await phoneCtx.newPage();
  await again.goto("/j/" + roomCode);
  await expect(again.getByTestId("play-page")).toBeVisible({ timeout: 15_000 });
  await expect(again.getByText("Ana")).toBeVisible();
  await expect(again.getByTestId("nickname")).toHaveCount(0);
  await expect(host.getByText("Ana")).toBeVisible();
  await expect(host.getByRole("button", { name: "Expulsar" })).toHaveCount(1);
  const resumed = await again.evaluate((code) => window.localStorage.getItem("quiz:session:" + code), roomCode);
  expect(resumed).toBe(token);
});

test("kicked player can rejoin with a new seat", async ({ browser }) => {
  const tv = await (await browser.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
  await tv.goto("/tv");
  await tv.getByTestId("tv-start").click();
  await expect(tv.getByTestId("room-code")).toBeVisible({ timeout: 20_000 });
  const roomCode = (await tv.getByTestId("room-code").innerText()).trim();
  const hostKey = await tv.evaluate((code) => window.localStorage.getItem("quiz:host-preview:" + code), roomCode);
  const host = await (await browser.newContext()).newPage();
  await host.goto("/h/" + roomCode + "?k=" + hostKey);
  const player = await joinPlayer(browser, roomCode, "Ana", "cobalt-none");
  await host.getByRole("button", { name: "Expulsar" }).click();
  await expect(player.getByTestId("nickname")).toBeVisible({ timeout: 10_000 });
  await expect(player.getByText("Foste expulso")).toBeVisible();
  await player.getByTestId("nickname").fill("Ana");
  await player.getByTestId("color-cobalt").click();
  await player.getByTestId("join-submit").click();
  await expect(player.getByTestId("play-page")).toBeVisible();
  await expectNoRateLimit(player);
});

test("favicon is served", async ({ request }) => {
  const res = await request.get("/favicon.ico");
  expect(res.status()).toBe(200);
});
