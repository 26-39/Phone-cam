/**
 * Phase 2+ interface. Not wired up in Phase 1 (which only renders to <video>). The intent: once
 * you have decoded frames (from a renderer-side `captureStream()`/`VideoFrame` callback, or a
 * main-process native receiver in Phase 3), push them through one of these backends without
 * touching the WebRTC/signaling code above.
 *
 * Phase 2 backend: shells out to a small Python helper using pyvirtualcam, piping raw frames
 * over stdin (see docs/ROADMAP.md). Phase 3 backend: talks to the bundled DirectShow DLL
 * (Windows, via a named pipe) or v4l2loopback device (Linux, via a /dev/videoN write) directly
 * from a native Node addon or a Rust (Tauri) sidecar — no Python dependency at that point.
 */
class VirtualCamSink {
  constructor(backend) {
    this.backend = backend; // one of: PyVirtualCamBackend | DirectShowBackend | V4L2LoopbackBackend
  }

  async open({ width, height, fps }) {
    return this.backend.open({ width, height, fps });
  }

  pushFrame(frameBuffer /* NV12 or BGRA, per backend.open()'s negotiated format */) {
    this.backend.pushFrame(frameBuffer);
  }

  close() {
    this.backend.close();
  }
}

module.exports = { VirtualCamSink };
