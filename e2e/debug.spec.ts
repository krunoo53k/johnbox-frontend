import { test, expect } from '@playwright/test';

test('debug: check if host sees play-again button', async ({ browser }) => {
  const hostCtx = await browser.newContext();
  const host = await hostCtx.newPage();
  const playerCtx = await browser.newContext();
  const player = await playerCtx.newPage();

  // Create room
  await host.goto('/');
  await host.getByTestId('name-input').fill('DebugHost');
  await host.getByTestId('create-room').click();
  await expect(host.getByTestId('room-code')).toBeVisible({ timeout: 15_000 });
  const code = (await host.getByTestId('room-code').textContent() ?? '').trim();
  console.log('Room code:', code);

  // Join as player
  await player.goto('/');
  await player.getByTestId('name-input').fill('DebugPlayer');
  await player.getByTestId('room-code-input').fill(code);
  await player.getByTestId('join-room').click();
  await expect(player.getByTestId('room-code')).toBeVisible({ timeout: 15_000 });

  // Start game
  await host.getByTestId('start-game').click();
  await expect(host.getByTestId('answer-input')).toBeVisible({ timeout: 15_000 });
  await expect(player.getByTestId('answer-input')).toBeVisible({ timeout: 15_000 });

  // Submit answers
  await host.getByTestId('answer-input').fill('Host answer');
  await host.getByTestId('submit-answer').click();
  await player.getByTestId('answer-input').fill('Player answer');
  await player.getByTestId('submit-answer').click();

  // Wait for voting
  console.log('Waiting for host vote cards...');
  await expect(host.getByTestId('vote-card').first()).toBeVisible({ timeout: 20_000 });
  console.log('Waiting for player vote cards...');
  await expect(player.getByTestId('vote-card').first()).toBeVisible({ timeout: 20_000 });
  console.log('Both have vote cards');

  // Vote
  console.log('Host voting...');
  const hostVoteCards = await host.getByTestId('vote-card').all();
  console.log('Host has', hostVoteCards.length, 'vote cards');
  await host.getByTestId('vote-card').first().click();
  
  console.log('Checking player state before voting...');
  const playerPageContent = await player.content();
  console.log('Player page has vote-card:', playerPageContent.includes('vote-card'));
  console.log('Player page has vote on an answer:', playerPageContent.includes('Vote on an answer'));
  
  console.log('Player voting...');
  await player.getByTestId('vote-card').first().click();
  console.log('Player clicked, waiting 5s...');
  await player.waitForTimeout(5000);
  const playerStateAfter = await player.getByTestId('vote-card').count();
  console.log('Player vote cards after click:', playerStateAfter);
  console.log('Both voted, waiting for score round...');

  // Wait for score round
  await expect(host.getByTestId('score-round')).toBeVisible({ timeout: 20_000 });

  // Check console logs
  const consoleMessages: string[] = [];
  hostCtx.on('console', msg => consoleMessages.push(`[${msg.type()}] ${msg.text()}`));

  // Click next round to trigger game over
  await host.getByTestId('next-round').click();

  // Wait for game over
  await expect(host.getByTestId('play-again')).toBeVisible({ timeout: 20_000 });

  console.log('Console messages:', consoleMessages);
  console.log('Page URL:', host.url());

  await hostCtx.close();
  await playerCtx.close();
});
