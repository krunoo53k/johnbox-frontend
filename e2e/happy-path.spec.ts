import { test, expect, BrowserContext } from '@playwright/test';

const ROOM_CODE_RE = /^[A-Z2-9]{4}$/;

interface Player {
  page: import('@playwright/test').Page;
  name: string;
}

test.describe('full game happy path', () => {
  test.setTimeout(180_000);

  test('3 players play 5 rounds, reach game over, play again', async ({ browser }) => {
    const hostCtx = await browser.newContext();
    const p1Ctx = await browser.newContext();
    const p2Ctx = await browser.newContext();
    const host = await hostCtx.newPage();
    const p1 = await p1Ctx.newPage();
    const p2 = await p2Ctx.newPage();

    const players: Player[] = [
      { page: host, name: 'Host' },
      { page: p1, name: 'Player1' },
      { page: p2, name: 'Player2' },
    ];

    // Host creates the room
    await host.goto('/');
    await host.getByTestId('name-input').fill('Host');
    await host.getByTestId('create-room').click();
    await expect(host.getByTestId('room-code')).toBeVisible({ timeout: 15_000 });
    const code = (await host.getByTestId('room-code').textContent() ?? '').trim();
    expect(code).toMatch(ROOM_CODE_RE);

    // Two players join
    for (const { page, name } of [{ page: p1, name: 'Player1' }, { page: p2, name: 'Player2' }]) {
      await page.goto('/');
      await page.getByTestId('name-input').fill(name);
      await page.getByTestId('room-code-input').fill(code);
      await page.getByTestId('join-room').click();
      await expect(page.getByTestId('room-code')).toBeVisible({ timeout: 15_000 });
    }

    // Host starts the game; all three reach the answer input
    await host.getByTestId('start-game').click();
    for (const { page } of players)
      await expect(page.getByTestId('answer-input')).toBeVisible({ timeout: 15_000 });

    const playRound = async (round: number) => {
      // Everyone submits an answer
      for (const { page, name } of players) {
        await page.getByTestId('answer-input').fill(`${name} answer r${round}`);
        await page.getByTestId('submit-answer').click();
      }
      // Voting cards appear for everyone (own answer is filtered out)
      for (const { page } of players)
        await expect(page.getByTestId('vote-card').first()).toBeVisible({ timeout: 20_000 });
      // Everyone votes for the first visible card (click-to-submit)
      for (const { page } of players)
        await page.getByTestId('vote-card').first().click();
      // Score round appears for everyone
      for (const { page } of players)
        await expect(page.getByTestId('score-round')).toBeVisible({ timeout: 20_000 });
    };

    // Play all 5 rounds; host advances between rounds
    for (let round = 1; round <= 5; round++) {
      await playRound(round);
      if (round < 5) {
        await host.getByTestId('next-round').click();
        for (const { page } of players)
          await expect(page.getByTestId('answer-input')).toBeVisible({ timeout: 20_000 });
      }
    }

    // After round 5 the host advances -> Game Over for everyone
    await host.getByTestId('next-round').click();
    await expect(host.getByTestId('play-again')).toBeVisible({ timeout: 20_000 });

    // Host clicks Play Again -> everyone back in the lobby
    await host.getByTestId('play-again').click();
    await expect(host.getByTestId('start-game')).toBeVisible({ timeout: 20_000 });
    await expect(host.getByTestId('room-code')).toBeVisible();
    for (const { page } of players) {
      await expect(page.getByTestId('room-code')).toBeVisible();
    }

    await hostCtx.close();
    await p1Ctx.close();
    await p2Ctx.close();
  });
});
