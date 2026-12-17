/**
 * Runs in the Chromium renderer, so `WebSocket` and `RTCPeerConnection` here are the real
 * browser APIs — same ones any WebRTC web app uses. This is Phase 1's entire "receiver";
 * Phase 2 adds a parallel path that reads frames off this same track into VirtualCamSink
 * instead of (or alongside) the <video> element below.
 */
let pc = null;
let ws = null;

async function connect() {
  const statusEl = document.getElementById('status');
  const pairingCode = document.getElementById('pairingCode').value.trim();

  statusEl.textContent = 'Discovering phone on local network…';
  const phone = await window.phonecam.discoverPhone();
  statusEl.textContent = `Found ${phone.name} at ${phone.host}:${phone.port} — connecting…`;

  pc = new RTCPeerConnection({ iceServers: [] }); // host candidates only, no STUN/TURN
  pc.ontrack = (event) => {
    const video = document.getElementById('preview');
    video.srcObject = event.streams[0];
    statusEl.textContent = 'Streaming';
  };

  ws = new WebSocket(`ws://${phone.host}:${phone.port}/`);

  ws.addEventListener('open', () => {
    ws.send(JSON.stringify({ type: 'auth', pairingCode }));
  });

  ws.addEventListener('message', async (event) => {
    const msg = JSON.parse(event.data);
    if (msg.type === 'auth_result') {
      if (!msg.ok) {
        statusEl.textContent = 'Pairing code rejected by phone';
        ws.close();
        return;
      }
      await requestStream();
    } else if (msg.type === 'answer') {
      await pc.setRemoteDescription({ type: 'answer', sdp: msg.sdp });
    } else if (msg.type === 'ice') {
      await pc.addIceCandidate(msg.candidate);
    }
  });

  pc.onicecandidate = (event) => {
    if (event.candidate) {
      ws.send(JSON.stringify({ type: 'ice', candidate: event.candidate }));
    }
  };
}

async function requestStream() {
  pc.addTransceiver('video', { direction: 'recvonly' });
  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);
  ws.send(JSON.stringify({ type: 'offer', sdp: offer.sdp }));
}

function switchCamera() {
  ws?.send(JSON.stringify({ type: 'switch_camera' }));
}

document.getElementById('connectBtn').addEventListener('click', () => {
  connect().catch((err) => {
    document.getElementById('status').textContent = `Error: ${err.message}`;
  });
});
document.getElementById('switchBtn').addEventListener('click', switchCamera);
