// Multi-player test: create room, host joins, 2 players join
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

async function testMultiplayer() {
  console.log('=== Multi-Player Join Test ===\n');

  // Step 1: Create room via REST
  const roomCode = await createRoom();
  console.log(`[1] Created room: ${roomCode}`);

  // Step 2: Host connects via SignalR
  const hostConn = new HubConnectionBuilder()
    .withUrl(`${BASE_URL}/hub/game`, { transport: HttpTransportType.WebSockets })
    .withAutomaticReconnect(false)
    .build();

  let hostJoined = false;
  hostConn.on('playerJoined', (data) => {
    console.log(`[Host] playerJoined: ${data.name}`);
    if (data.name === 'Host') hostJoined = true;
  });

  await hostConn.start();
  console.log(`[2] Host connected, connectionId: ${hostConn.connectionId}`);

  await hostConn.invoke('registerAsHost', roomCode);
  await sleep(500);

  if (!hostJoined) {
    console.log('[FAIL] Host did not receive playerJoined event');
    process.exit(1);
  }
  console.log('[PASS] Host registered successfully\n');

  // Step 3: Player 2 joins
  const player2Conn = new HubConnectionBuilder()
    .withUrl(`${BASE_URL}/hub/game`, { transport: HttpTransportType.WebSockets })
    .withAutomaticReconnect(false)
    .build();

  let player2Joined = false;
  let hostReceivedPlayer2 = false;
  player2Conn.on('playerJoined', (data) => {
    console.log(`[Player2] playerJoined: ${data.name}`);
    if (data.name === 'Player2') player2Joined = true;
  });
  hostConn.on('playerJoined', (data) => {
    if (data.name === 'Player2') {
      console.log(`[Host] Received Player2 join event`);
      hostReceivedPlayer2 = true;
    }
  });

  await player2Conn.start();
  console.log(`[3] Player2 connected, connectionId: ${player2Conn.connectionId}`);

  await player2Conn.invoke('joinRoom', roomCode, 'Player2', null);
  await sleep(500);

  if (!player2Joined) {
    console.log('[FAIL] Player2 did not receive playerJoined event');
    process.exit(1);
  }
  if (!hostReceivedPlayer2) {
    console.log('[FAIL] Host did not receive Player2 join event');
    process.exit(1);
  }
  console.log('[PASS] Player2 joined successfully\n');

  // Step 4: Player 3 joins
  const player3Conn = new HubConnectionBuilder()
    .withUrl(`${BASE_URL}/hub/game`, { transport: HttpTransportType.WebSockets })
    .withAutomaticReconnect(false)
    .build();

  let player3Joined = false;
  let hostReceivedPlayer3 = false;
  let player2ReceivedPlayer3 = false;
  player3Conn.on('playerJoined', (data) => {
    console.log(`[Player3] playerJoined: ${data.name}`);
    if (data.name === 'Player3') player3Joined = true;
  });
  hostConn.on('playerJoined', (data) => {
    if (data.name === 'Player3') hostReceivedPlayer3 = true;
  });
  player2Conn.on('playerJoined', (data) => {
    if (data.name === 'Player3') player2ReceivedPlayer3 = true;
  });

  await player3Conn.start();
  console.log(`[4] Player3 connected, connectionId: ${player3Conn.connectionId}`);

  await player3Conn.invoke('joinRoom', roomCode, 'Player3', null);
  await sleep(500);

  if (!player3Joined) {
    console.log('[FAIL] Player3 did not receive playerJoined event');
    process.exit(1);
  }
  if (!hostReceivedPlayer3) {
    console.log('[FAIL] Host did not receive Player3 join event');
    process.exit(1);
  }
  if (!player2ReceivedPlayer3) {
    console.log('[FAIL] Player2 did not receive Player3 join event');
    process.exit(1);
  }
  console.log('[PASS] Player3 joined successfully, all players received broadcast\n');

  // Step 5: Player2 leaves
  let hostReceivedPlayer2Left = false;
  let player3ReceivedPlayer2Left = false;
  hostConn.on('playerLeft', (data) => {
    console.log(`[Host] playerLeft: ${data.playerId}`);
    hostReceivedPlayer2Left = true;
  });
  player3Conn.on('playerLeft', (data) => {
    console.log(`[Player3] playerLeft: ${data.playerId}`);
    player3ReceivedPlayer2Left = true;
  });

  await player2Conn.invoke('leaveRoom', roomCode);
  await sleep(500);

  if (!hostReceivedPlayer2Left) {
    console.log('[FAIL] Host did not receive Player2 left event');
    process.exit(1);
  }
  if (!player3ReceivedPlayer2Left) {
    console.log('[FAIL] Player3 did not receive Player2 left event');
    process.exit(1);
  }
  console.log('[PASS] Player2 left, remaining players received broadcast\n');

  // Cleanup
  await hostConn.stop();
  await player2Conn.stop();
  await player3Conn.stop();

  console.log('=== All tests passed ===');
  process.exit(0);
}

testMultiplayer().catch(err => {
  console.error('[FATAL]', err);
  process.exit(1);
});
