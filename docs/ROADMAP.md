# Roadmap

- [x] **Phase 1 — basic preview (this delivery's working code)**
  Phone: CameraX capture → WebRTC H.264 → local WebSocket signaling, advertised via NSD.
  Desktop: Electron app discovers phone over mDNS, connects, renders the stream in a plain
  `<video>` tag. No virtual camera yet, no pairing crypto yet (uses a shared pairing code you
  type once, so you can validate latency end-to-end before building the QR/key-pinning layer).
  **Goal:** confirm glass-to-glass latency on your actual network before investing in native code.

- [ ] **Phase 2 — virtual camera via pyvirtualcam**
  Swap the desktop's `<video>` render target for `VirtualCamSink` (stub included) backed by
  `pyvirtualcam`. Requires OBS installed (Windows/macOS) or `v4l2loopback` (Linux) as a runtime
  dependency. Add the "default source" setting (built-in vs phone) and the request-on-open flow.

- [ ] **Phase 3 — bundled native driver + full pairing**
  Replace the QR-pairing stub with real Ed25519 keypairs + QR code generation/scanning (specs in
  `PAIRING_AND_SECURITY.md`). Build the Windows DirectShow filter DLL and the Linux v4l2loopback
  bridge (architecture in `ARCHITECTURE.md` §4); retire the `pyvirtualcam` dependency.

- [ ] **Phase 4 — macOS**
  CMIO DAL plugin (the macOS equivalent of the DirectShow filter) + Tauri packaging for macOS.

- [ ] **Phase 5 — hardening**
  Reconnect/backoff on Wi-Fi drop, adaptive bitrate via WebRTC's built-in congestion control
  tuning, installers (MSIX/NSIS for Windows, AppImage/.deb for Linux, notarized .pkg for macOS).

## Why Phase 1 is scoped this way

Everything from Phase 2 onward (virtual camera backends, OS-level driver installs, QR/crypto
pairing with persisted trust) needs a real phone, a real desktop OS, and manual testing neither of
us can do inside this chat. Phase 1 is deliberately the *whole slice* that's fully testable by you
without any native driver work: build the Android app, run the Electron app, and you have a
working latency baseline and a known-good signaling/WebRTC core to build the rest on.
