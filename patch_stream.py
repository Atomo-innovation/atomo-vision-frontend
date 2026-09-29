#!/usr/bin/env python3

from pathlib import Path
import shutil
import subprocess
import sys
from datetime import datetime

ROOT = Path.cwd()

PLAYER = ROOT / "src/features/cameras/live/components/stream-player.tsx"
SERVICE = ROOT / "src/features/cameras/live/api/stream-service.ts"


def fail(message):
    print(f"\n❌ {message}")
    print("\nNo further changes were made.")
    sys.exit(1)


def backup(path):
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    backup_path = path.with_suffix(
        path.suffix + f".backup_{timestamp}"
    )
    shutil.copy2(path, backup_path)
    print(f"✓ Backup: {backup_path}")
    return backup_path


def replace_exact(path, old, new, description):
    text = path.read_text()

    count = text.count(old)

    if count == 0:
        fail(
            f"Expected code was not found in:\n{path}\n\n"
            f"Patch section:\n{description}"
        )

    if count != 1:
        fail(
            f"Expected exactly 1 occurrence but found {count} "
            f"in:\n{path}\n\n"
            f"Patch section:\n{description}"
        )

    path.write_text(text.replace(old, new, 1))

    print(f"✓ {description}")


print("=" * 70)
print(" ATOMO VISION - RESTORE WORKING WEBRTC STREAM BEHAVIOR")
print("=" * 70)

if not PLAYER.exists():
    fail(f"Missing file: {PLAYER}")

if not SERVICE.exists():
    fail(f"Missing file: {SERVICE}")


# ------------------------------------------------------------
# BACKUPS
# ------------------------------------------------------------

print("\n[1/4] Creating backups...")

backup(PLAYER)
backup(SERVICE)


# ------------------------------------------------------------
# STREAM PLAYER
# ------------------------------------------------------------

print("\n[2/4] Fixing video element lifecycle...")

old_player = """      if (connection.mediaStream) {
        video.srcObject = connection.mediaStream;
        if (autoPlay && isVisible) {
          safePlay();
        }
      } else if (connection.directUrl) {
        video.srcObject = null;
        video.src = connection.directUrl;
        video.load();
        if (autoPlay && isVisible) {
          safePlay();
        }
      } else {
        video.srcObject = null;
        video.src = '';
      }
"""

new_player = """      if (connection.mediaStream) {
        if (video.srcObject !== connection.mediaStream) {
          video.srcObject = connection.mediaStream;
        }

        // WebRTC uses srcObject. Make sure an old direct URL
        // does not interfere with the MediaStream.
        video.removeAttribute('src');

        if (autoPlay && isVisible) {
          safePlay();
        }

        return;
      }

      if (connection.directUrl) {
        video.srcObject = null;

        if (video.src !== connection.directUrl) {
          video.src = connection.directUrl;
          video.load();
        }

        if (autoPlay && isVisible) {
          safePlay();
        }

        return;
      }

      // IMPORTANT:
      // Do not clear src/srcObject here.
      //
      // During WebRTC reconnects the connection object can
      // temporarily have no mediaStream. Clearing src here
      // causes Chrome:
      //
      // MEDIA_ELEMENT_ERROR: Empty src attribute
      //
      // and removes the working WebRTC stream from the video.
"""

replace_exact(
    PLAYER,
    old_player,
    new_player,
    "Preserve WebRTC MediaStream instead of clearing video.src",
)


# ------------------------------------------------------------
# WEBRTC CONNECTION STATE
# ------------------------------------------------------------

print("\n[3/4] Fixing WebRTC connection state handling...")

old_service = """      if (state === 'connected') {
        setStatus('live');
      } else if (state === 'disconnected' || state === 'failed') {
        setProtocol('simulated');
        setStatus('live');
      }
"""

new_service = """      if (state === 'connected') {
        setStatus('live');
      } else if (state === 'disconnected') {
        setStatus('stalled');
      } else if (state === 'failed') {
        setStatus('error', 'WebRTC connection failed');
      } else if (state === 'closed') {
        setStatus('disconnected');
      }
"""

replace_exact(
    SERVICE,
    old_service,
    new_service,
    "Keep real WebRTC state instead of switching to simulated",
)


# ------------------------------------------------------------
# BUILD
# ------------------------------------------------------------

print("\n[4/4] Running production build...\n")

result = subprocess.run(
    ["npm", "run", "build"],
    cwd=ROOT,
)

if result.returncode != 0:
    print("\n❌ BUILD FAILED")
    print("\nBackups were already created.")
    print("No automatic rollback was performed.")
    sys.exit(result.returncode)


print("\n" + "=" * 70)
print(" PATCH SUCCESSFUL")
print("=" * 70)

print("""
✓ stream-player.tsx updated
✓ stream-service.ts updated
✓ WebRTC MediaStream is preserved
✓ video.src is no longer cleared during transitions
✓ WebRTC failures are no longer reported as simulated/live
✓ NATS code was NOT changed
✓ Detection overlay code was NOT changed
✓ Production build passed

NEXT:

1. Restart Vite if it is running.

2. Hard refresh Chrome:

   Ctrl + Shift + R

3. Open the camera.

4. The expected browser chain is:

   RTSP
      ↓
   go2rtc
      ↓
   WHEP
      ↓
   RTCPeerConnection
      ↓
   MediaStream
      ↓
   video.srcObject
      ↓
   VIDEO
""")
