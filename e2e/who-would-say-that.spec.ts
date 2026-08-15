import { test, expect, BrowserContext } from '@playwright/test';

const ROOM_CODE_RE = /^[A-Z2-9]{4}$/;

test.describe('Who Would Say That? happy path', () => {
  test.setTimeout(180_000);

  test('3 players play WWST for 3 rounds, reach game over', async ({ browser }) => {
    const hostCtx = await browser.newContext();
    const p1Ctx = await browser.newContext();
    const p2Ctx = await browser.newContext();
    const host = await hostCtx.newPage();
    const p1 = await p1Ctx.newPage();
    const p2 = await p2Ctx.newPage();

    const players = [
      { page: host, name: 'Host' },
      { page: p1, name: 'Player1' },
      { page: p2, name: 'Player2' },
    ];

    // ── Create room ──────────────────────────────────────────────────────────
    await host.goto('/');
    await host.getByTestId('name-input').fill('Host');
    await host.getByTestId('create-room').click();
    await expect(host.getByTestId('room-code')).toBeVisible({ timeout: 15_000 });
    const code = (await host.getByTestId('room-code').textContent() ?? '').trim();
    expect(code).toMatch(ROOM_CODE_RE);

    // ── Join room ────────────────────────────────────────────────────────────
    for (const { page, name } of [{ page: p1, name: 'Player1' }, { page: p2, name: 'Player2' }]) {
      await page.goto('/');
      await page.getByTestId('name-input').fill(name);
      await page.getByTestId('room-code-input').fill(code);
      await page.getByTestId('join-room').click();
      await expect(page.getByTestId('room-code')).toBeVisible({ timeout: 15_000 });
    }

    // ── Select game type and start ───────────────────────────────────────────
    await host.getByText('Who Would Say That?').click();
    await host.getByTestId('start-game').click();

    // All three reach the answer-input screen (Submitting phase)
    for (const { page } of players)
      await expect(page.getByTestId('answer-input')).toBeVisible({ timeout: 15_000 });

    // ── Play 3 rounds (one per player as Star) ───────────────────────────────
    for (let round = 1; round <= 3; round++) {
      // Every client sees a Star announcement this round — read who it is
      const starAnnouncement = await host.getByText(/is the Star!/).first().textContent();
      expect(starAnnouncement).toBeTruthy();
      const starName = starAnnouncement!.replace(' is the Star!', '');

      // Everyone submits an answer
      for (const { page, name } of players) {
        await page.getByTestId('answer-input').fill(`${name} answer r${round}`);
        await page.getByTestId('submit-answer').click();
      }

      // Voting phase: Star sees the "you don't vote" message, others see cards
      for (const { page, name } of players) {
        if (name === starName) {
          await expect(page.getByText(/You are the Star/)).toBeVisible({ timeout: 15_000 });
        } else {
          await expect(page.getByTestId('vote-card').first()).toBeVisible({ timeout: 15_000 });
        }
      }

      // Non-star players vote for the first visible card
      for (const { page, name } of players) {
        if (name !== starName) {
          await page.getByTestId('vote-card').first().click();
        }
      }

      // Score round appears for everyone
      for (const { page } of players)
        await expect(page.getByTestId('score-round')).toBeVisible({ timeout: 20_000 });

      // On the score page, WWST results show a Star badge and the round prompt
      for (const { page } of players)
        await expect(page.getByText(/Star/)).toBeVisible({ timeout: 10_000 });

      // Host advances to the next round (or game over on round 3)
      if (round < 3) {
        await host.getByTestId('next-round').click();
        for (const { page } of players)
          await expect(page.getByTestId('answer-input')).toBeVisible({ timeout: 20_000 });
      }
    }

    // ── Game Over ────────────────────────────────────────────────────────────
    // After round 3 the host advances → Game Over for everyone
    await host.getByTestId('next-round').click();
    await expect(host.getByTestId('play-again')).toBeVisible({ timeout: 20_000 });
    for (const { page } of players)
      await expect(page.getByText('Game Over!')).toBeVisible({ timeout: 20_000 });

    // Final standings are displayed for everyone
    for (const { page } of players)
      await expect(page.getByText('Final Standings')).toBeVisible({ timeout: 10_000 });

    // ── Play Again — switch to FakeOut ───────────────────────────────────────
    await host.getByTestId('play-again').click();
    await expect(host.getByTestId('start-game')).toBeVisible({ timeout: 20_000 });
    await expect(host.getByTestId('room-code')).toBeVisible();
    for (const { page } of players) {
      await expect(page.getByTestId('room-code')).toBeVisible();
    }

    // Select FakeOut and start a second game
    await host.getByText('Fake Out').click();
    await host.getByTestId('start-game').click();
    for (const { page } of players)
      await expect(page.getByTestId('answer-input')).toBeVisible({ timeout: 15_000 });

    // Play 5 FakeOut rounds
    for (let round = 1; round <= 5; round++) {
      // FakeOut: everyone submits, then votes on real/fake
      for (const { page, name } of players) {
        await page.getByTestId('answer-input').fill(`${name} fake r${round}`);
        await page.getByTestId('submit-answer').click();
      }

      // Everyone sees vote cards (no Star in FakeOut)
      for (const { page } of players) {
        await expect(page.getByTestId('vote-card').first()).toBeVisible({ timeout: 15_000 });
      }

      // All players vote for the first card
      for (const { page } of players) {
        await page.getByTestId('vote-card').first().click();
      }

      // Score round appears
      for (const { page } of players)
        await expect(page.getByTestId('score-round')).toBeVisible({ timeout: 20_000 });

      // Host advances
      if (round < 5) {
        await host.getByTestId('next-round').click();
        for (const { page } of players)
          await expect(page.getByTestId('answer-input')).toBeVisible({ timeout: 20_000 });
      }
    }

    // Final game over for FakeOut
    await host.getByTestId('next-round').click();
    await expect(host.getByTestId('play-again')).toBeVisible({ timeout: 20_000 });
    for (const { page } of players)
      await expect(page.getByText('Game Over!')).toBeVisible({ timeout: 20_000 });

    await hostCtx.close();
    await p1Ctx.close();
    await p2Ctx.close();
  });
});
