const { HubConnectionBuilder, HttpTransportType } = require('@microsoft/signalr');

const BASE_URL = 'http://localhost:5295';

async function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

async function createRoom() {
  const res = await fetch(`${BASE_URL}/api/rooms`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({})
  });
  const data = await res.json();
  return data.code;
}

async function testFullFlow() {
  console.log('=== Full Game Flow Test ===\n');

  // Step 1: Create room
  const roomCode = await createRoom();
  console.log(`[1] Created room: ${roomCode}\n`);

  // Step 2: Host connects
  const hostConn = new HubConnectionBuilder()
    .withUrl(`${BASE_URL}/hub/game`, { transport: HttpTransportType.WebSockets })
    .withAutomaticReconnect(false)
    .build();

  let hostJoined = false;
  hostConn.on('playerJoined', (data) => {
    console.log(`[Host] playerJoined: ${data.name}`);
    if (data.name === 'Host') hostJoined = true;
  });
  hostConn.on('roomPhaseChanged', (data) => {
    console.log(`[Host] roomPhaseChanged: ${data.phase}`);
  });

  await hostConn.start();
  console.log(`[2] Host connected`);

  await hostConn.invoke('registerAsHost', roomCode);
  await sleep(500);

  if (!hostJoined) {
    console.log('[FAIL] Host did not receive playerJoined event');
    process.exit(1);
  }
  console.log('[PASS] Host registered successfully\n');

  // Step 3: Join 3 players
  const players = [];
  for (let i = 2; i <= 4; i++) {
    const conn = new HubConnectionBuilder()
      .withUrl(`${BASE_URL}/hub/game`, { transport: HttpTransportType.WebSockets })
      .withAutomaticReconnect(false)
      .build();

    let playerJoined = false;
    conn.on('playerJoined', (data) => {
      console.log(`[Player${i}] playerJoined: ${data.name}`);
      if (data.name === `Player${i}`) playerJoined = true;
    });

    await conn.start();
    console.log(`[3] Player${i} connected`);

    await conn.invoke('joinRoom', roomCode, `Player${i}`, null);
    await sleep(500);

    if (!playerJoined) {
      console.log(`[FAIL] Player${i} did not receive playerJoined event`);
      process.exit(1);
    }
    players.push({ conn, name: `Player${i}` });
  }
  console.log('[PASS] All 3 players joined successfully\n');

  // Step 4: Host starts game
  console.log('[4] Host starting game...');
  await hostConn.invoke('startGame', roomCode);
  await sleep(1000);
  console.log('[PASS] Game started\n');

  // Step 5: Players submit input
  console.log('[5] Simulating player inputs...');
  for (const p of players) {
    await p.conn.invoke('submitInput', roomCode, { action: 'answer', text: `Answer from ${p.name}` });
    console.log(`[${p.name}] submitted input`);
  }
  await sleep(1000);
  console.log('[PASS] All inputs submitted\n');

  // Cleanup
  for (const p of players) {
    await p.conn.stop();
  }
  await hostConn.stop();

  console.log('=== All tests passed ===');
  process.exit(0);
}

testFullFlow().catch(err => {
  console.error('[FATAL]', err);
  process.exit(1);
});
