# Visibly PhoneCam — phone-as-webcam system

See `docs/ARCHITECTURE.md` for the full design, `docs/ROADMAP.md` for how the 5 requested phases
map to concrete milestones, and `docs/PAIRING_AND_SECURITY.md` for the QR/Ed25519 pairing spec
that Phase 3 implements in full (Phase 1 below uses a typed shared code as a stand-in).

## What's runnable right now (Phase 1)

```
android-app/      Kotlin/Gradle project — camera capture + WebRTC + local signaling server
desktop-app/      Electron app — mDNS discovery + WebRTC receiver + <video> preview
```

### Build the Android app
Open `android-app/` in Android Studio (Koala+), let Gradle sync pull the dependencies listed in
`app/build.gradle.kts`, run on a device (API 26+; built/tested conceptually against a Galaxy F22
on Android 13). Grant camera + notification permissions on first launch. The app screen shows an
8-character pairing code and the "Allow laptop access" toggle.

### Run the desktop app
```
cd desktop-app
npm install
npm start
```
Type the pairing code shown on the phone, hit Connect. With "Allow laptop access" off on the
phone, you'll need the Allow/Deny UI (not yet wired into `MainActivity` in this drop — the
`handleIncomingOffer` hook in `CameraStreamService.kt` is ready for it) to accept the connection.

## Honest limitations of this drop

- **Nothing here has been compiled or run.** This container has no Android SDK and no way to
  launch an Electron window with a camera-equipped phone on the same LAN, so treat this as a
  structurally-correct starting point, not tested code. Expect to fix small API-signature
  mismatches against whatever exact library versions you lock in (noted inline in
  `WebRtcClient.kt`, where the WebRTC Android library's SDP-callback nullability needs checking
  against your resolved version).
- **Front/rear camera switching** is stubbed (`onSwitchCamera` callback exists end-to-end through
  the data path, but doesn't yet call into CameraX's lens-facing switch).
- **QR pairing and Ed25519 trust pinning** are specced in `docs/PAIRING_AND_SECURITY.md` but not
  implemented — Phase 1 uses a typed shared pairing code instead, specifically so you can
  validate the WebRTC/signaling/latency path before investing in the crypto + QR scanner UI.
- **Virtual camera (Phase 2/3)** is represented only by the `VirtualCamSink` interface stub; the
  actual `pyvirtualcam` wiring, DirectShow DLL, and v4l2loopback bridge are documented but not
  built, since they need a Windows/Linux desktop to compile and test against.

## Suggested next step

Build and run just the two Phase 1 pieces on your real phone + laptop and confirm you get a
picture end-to-end with acceptable latency — that validates the riskiest architectural bet (local
WebRTC signaling via a phone-hosted WebSocket + mDNS) before any native driver work begins.
