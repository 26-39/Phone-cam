# Pairing & Security — full spec (implemented in Phase 3)

## QR payload (desktop → phone)

```json
{
  "v": 1,
  "desktopId": "uuid-v4",
  "desktopPubKey": "base64 Ed25519 public key",
  "nonce": "base64 random 16 bytes",
  "wsHost": "mDNS-advertised hostname or IP",
  "wsPort": 8787
}
```

## Pairing response (phone → desktop, over the WebSocket the phone just started)

```json
{
  "v": 1,
  "phoneId": "uuid-v4",
  "phonePubKey": "base64 Ed25519 public key",
  "signature": "base64 Ed25519-sign(nonce, phonePrivKey)"
}
```

Desktop verifies the signature against `phonePubKey`, then stores
`{phoneId: phonePubKey}`. Desktop then sends back its own
`signature = sign(nonce, desktopPrivKey)` so the phone can verify it holds the private key
matching the QR-displayed public key, and stores `{desktopId: desktopPubKey}`.

Both sides now trust each other permanently (until a one-tap revoke), independent of WebRTC's
own DTLS-SRTP which only protects the media in transit, not identity.

## Every subsequent connection

1. Desktop connects to the phone's advertised WebSocket.
2. Phone sends a fresh random challenge.
3. Desktop signs it with its stored private key; phone verifies against the stored
   `desktopPubKey` for that `desktopId`. Unknown `desktopId` → treated as an unpaired device
   (goes through the Allow/Deny prompt regardless of the global toggle — pairing never implies
   indefinite auto-trust for *new* devices, only for already-paired ones).
4. Symmetric check the other direction so the desktop also confirms it's really talking to the
   paired phone, not a spoofed mDNS responder.
5. Only after mutual verification does SDP/ICE exchange begin.

## Storage

- **Phone:** Android Keystore-backed key, trust table in `EncryptedSharedPreferences`.
- **Desktop:** OS keychain (DPAPI on Windows via `keytar`, Secret Service on Linux, Keychain on
  macOS) for the private key; trust table in a local SQLite/JSON file for paired phone public
  keys + nicknames, surfaced in the "trusted paired phones" settings list with one-tap revoke
  (revoke = delete the row; the phone independently shows "unknown desktop" to that key from then
  on, since it's checking its own stored trust table too).

## Revocation is bilateral by design

Revoking from the desktop only removes *that* desktop's half of the trust relationship — the
phone will still accept a connection attempt and show its own Allow/Deny prompt (not silently
auto-trust) since the desktop no longer passes the desktop→phone signature check seamlessly only
if the phone also revokes. Ship a companion "forget this desktop" action phone-side so users can
revoke from either end.
