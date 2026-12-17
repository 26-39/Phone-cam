# Phone-as-Webcam — Architecture

Target dev device noted for this build: Samsung Galaxy F22, Android 13 (API 33) — foreground
service type `camera` is legal from API 29+, and Android 12+'s system-level camera/mic indicator
already covers the "always-visible indicator" requirement for free; we additionally keep our own
persistent notification so the requirement holds even on devices where the OEM indicator can be
themed away.

## 1. Transport & signaling (no cloud, ever)

WebRTC needs *some* channel to exchange SDP offers/answers and ICE candidates before the P2P
media path opens. Since there's no cloud signaling server, the phone itself is the signaling
endpoint:

```
Phone (Android)                         Desktop
┌─────────────────────────┐             ┌──────────────────────────┐
│ NSD/mDNS advertise:      │  mDNS query │ Discovery client          │
│  _phonecam._tcp.local    │◄───────────►│  (bonjour/mdns)           │
│                          │             │                           │
│ Local WebSocket server   │  wss://     │ WebSocket signaling client│
│  (TLS via self-signed    │◄───────────►│                           │
│   cert pinned to phone's │             │                           │
│   Ed25519 pairing key)   │             │                           │
│                          │             │                           │
│ WebRTC PeerConnection    │  DTLS-SRTP  │ WebRTC PeerConnection      │
│  (host candidates only,  │◄═══════════►│  (decode, render/pipe to   │
│   no STUN/TURN servers)  │   media     │   virtual camera)          │
└─────────────────────────┘             └──────────────────────────┘
```

Why a WebSocket on the phone instead of the desktop: the desktop is the one that "opens the
virtual camera" and needs to *initiate* a session on demand, including auto-connecting when an
app opens the virtual camera device. Having the phone run the signaling server means the desktop
can locate it via mDNS and connect any time the phone is reachable, without the phone needing to
know the desktop's address in advance.

Every signaling message is wrapped in a small envelope signed with the sender's pairing Ed25519
key so a spoofed mDNS responder on the LAN can't inject fake offers (see `PAIRING_AND_SECURITY.md`).

## 2. Pairing (QR code, one-time)

1. Desktop generates an Ed25519 keypair (first run) and renders a QR code containing:
   `{ desktopPubKey, desktopId, pairingNonce, wsPort }`.
2. Phone scans it, generates its own Ed25519 keypair if it doesn't have one yet, and sends back
   over a short-lived local connection: `{ phonePubKey, phoneId, signature(pairingNonce) }`.
3. Both sides store the other's public key, keyed by `{desktopId}` / `{phoneId}`, in local
   encrypted storage (Android Keystore-backed `EncryptedSharedPreferences` on the phone; OS
   keychain via `keytar`/Tauri's secret store on desktop).
4. From then on, every WebSocket connection does a mutual challenge-response signed with these
   keys before any SDP is exchanged — this *is* the "no re-pairing" mutual auth, independent of
   WebRTC's own DTLS-SRTP (which protects the media/data channel in transit but doesn't tell
   either side *who* they're talking to).

## 3. Camera capture & encoding (phone)

- CameraX `Preview` + a custom `VideoCapture`-style analyzer feeding frames into WebRTC's
  `VideoSource` via `SurfaceTextureHelper`, so encoding happens through the WebRTC Android
  library's own hardware `MediaCodec` path (H.264, hardware-accelerated) rather than a second
  manual MediaCodec pipeline — this avoids double-encoding and matches what the library expects.
- Foreground service (`type="camera"`) owns the CameraX session and the `PeerConnectionFactory`,
  so the stream survives the activity being backgrounded, with a persistent notification that is
  never suppressed (no "silent" notification channel is offered in the UI).

## 4. Virtual camera (desktop) — by phase

- **Phase 2 (MVP):** `pyvirtualcam`, which itself shells out to OBS's virtual camera (Windows/macOS)
  or v4l2loopback (Linux). Good for proving the receive→render pipeline; adds OBS as a runtime
  dependency and ~1 extra copy of latency.
- **Phase 3 (bundled driver):**
  - *Windows:* a DirectShow source filter DLL, registered via `regsvr32`/`IMediaControl`, modeled
    on Softcam's approach (a minimal `IBaseFilter`/`CSourceStream` exposing an uncompressed/NV12
    output pin that the desktop app pushes frames into via a named pipe or shared memory ring
    buffer — this is the standard pattern Softcam, OBS-VirtualCam and Snap Camera all use).
  - *Linux:* open `/dev/video*` via `v4l2loopback`; before creating a new device, enumerate
    existing loopback devices (`/sys/devices/virtual/video4linux/videoN/`) and check their
    `card_label`/`V4L2_CAP_VIDEO_OUTPUT` capability to reuse one OBS already created rather than
    stacking a second virtual cam.
- Both native paths take decoded BGRA/NV12 frames from the WebRTC receiver and blit them into the
  driver's shared buffer — the app-level interface (`VirtualCamSink.pushFrame(frame)`) is the same
  whether it's backed by `pyvirtualcam`, the DirectShow DLL, or v4l2loopback, so swapping Phase 2
  → Phase 3 is a backend swap, not a rewrite.

## 5. Desktop shell

Tauri (Rust shell + native binaries for the DirectShow/v4l2loopback bridges, webview UI for
settings) over Electron: smaller footprint for an always-on tray app, and the native camera
filter work has to be native code either way, so Electron's larger bundled Chromium buys little
here, mainly cross-platform parity. The scaffold below is written so the native bridge is an
external helper process either shell could spawn — the Phase-1 code starts from an Electron
shell for speed (Node has mature WebRTC/mDNS packages for P1), with a note on the Tauri port in
`ROADMAP.md`.

## 6. Security model summary

| Threat | Mitigation |
|---|---|
| Rogue LAN device impersonates the desktop | Ed25519 challenge-response using the pinned key from QR pairing, before any SDP is sent |
| Eavesdropping on video | DTLS-SRTP (WebRTC default) — no STUN/TURN relay, host candidates only |
| Phone streaming without user knowledge | Foreground service notification always shown while streaming; OS-level camera indicator (Android 12+) also fires; "Allow laptop access" toggle gates auto-start |
| Desktop auto-connect bypassing phone consent | Desktop's connect request is just a *request* — the phone's Allow/Deny (or auto-allow-if-toggled-on) decision is enforced phone-side and cannot be overridden by the desktop |
| Data leaving the LAN | No STUN/TURN/cloud signaling server anywhere in the code path; mDNS and the WebSocket are both bound to the local interface only |
