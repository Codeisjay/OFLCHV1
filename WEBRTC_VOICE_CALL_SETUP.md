# WebRTC Voice Calling - Electron Setup Guide

## Overview
The web chat application now supports real-time P2P voice calling over LAN using WebRTC. This guide explains the setup and fixes for running in Electron environments.

## What Was Fixed

### 1. Electron WebRTC Configuration (main.js)
**Problem:** `navigator.mediaDevices` was undefined in Electron
**Solution:** 
- Added `sandbox: false` to `webPreferences`
- Added `webRtcUdpPortRange: [32768, 65535]`
- Implemented permission handlers for microphone access
- Added ipcMain handler for audio stream requests

### 2. API Exposure (preload.js)
**Changes:**
- Exposed `ipcRenderer` for IPC communication
- Exposed `desktopCapturer` API for audio capture
- Allows communication between main process and renderer

### 3. Enhanced Microphone Access (webrtc-voice-call.js)
**Three-tier approach:**
1. **Primary:** Standard `navigator.mediaDevices.getUserMedia()` (browser/modern Electron)
2. **Fallback 1:** Electron's `desktopCapturer` API
3. **Fallback 2:** IPC-based audio access via main process

### 4. Fixed User List Errors (script.js)
- Added null checks for `currentUser` in `updateUsersList()`
- Prevents "Cannot read properties of null" errors

## Installation Requirements

### Node.js Packages
Ensure these are in `package.json`:
```json
{
  "electron": "^latest",
  "electron-is-dev": "^latest"
}
```

### System Requirements
- **OS:** Windows, macOS, or Linux
- **Microphone:** Connected and accessible
- **Firewall:** Allow UDP traffic for WebRTC (ports 32768-65535)
- **LAN:** All devices on same network

## Usage

### Starting the Application
```bash
npm start
# or
electron main.js
```

### Making a Call
1. Open the chat app on two different machines on the same LAN
2. Click the 📞 button next to a user's name
3. On the receiver's end: An incoming call popup will appear
4. Click **Accept** to start the call (browser might request microphone permission)
5. Both users will hear each other
6. Click **End Call** to disconnect

### Audio Controls
- **Mute/Unmute:** Click the microphone button during active call
- **End Call:** Click the red end call button
- **Reject Call:** Click reject when incoming call popup appears

## Troubleshooting

### Issue: "getUserMedia is not supported"
**Solution:** The app will automatically try fallback methods:
1. Check that Electron permissions are granted
2. Restart the application
3. Verify microphone is connected and functional
4. Check Windows Device Manager for microphone under "Audio inputs"

### Issue: "No microphone found"
**Solution:**
- Verify microphone hardware connected
- Check Windows Sound Settings:
  - Settings → Privacy & security → Microphone
  - Ensure app has microphone permission enabled
- Test microphone with another app (Discord, Zoom)

### Issue: Audio not heard during call
**Possible causes and solutions:**
1. **Volume too low:**
   - Check Windows volume mixer
   - Check app volume level
   - Verify speaker hardware

2. **Microphone not enabled:**
   - Check mute button state in call panel
   - Verify microphone in Windows Sound Settings

3. **Connection issue:**
   - Both users must be on same LAN
   - Check network connectivity with `ping` command
   - Verify firewall isn't blocking UDP ports 32768-65535

4. **Browser issues:**
   - Clear browser cache: Dev Tools → Storage → Clear All
   - Try a different browser
   - Restart the application

### Issue: Console errors about permissions
**Solution:**
- These are logged but should not prevent calls
- The app has automatic fallback mechanisms
- If calls don't work, check Electron DevTools (F12):
  - Look for successful "[WebRTC]" log messages
  - Verify "(Electron)" methods are being used if getUserMedia unavailable

## Technical Details

### Call Flow Diagram
```
CALLER                          RECEIVER
  |                              |
  |-- call button click -------> |
  |                        incoming popup
  |                              |
  |                         accept button
  |<---- call:accepted ----------|
  |                              |
  |-- send SDP offer ---------→ |
  |                        handleOffer()
  |<---- send SDP answer --------|
  |                              |
  |-- send ICE candidates --->-->-→|
  |<-- receive ICE candidates -<--<-|
  |                              |
  |== audio connection established ===|
  |                              |
  |<-- call:end / end button --> |
  |                              |
```

### WebRTC Configuration
- **Codec:** Opus (audio) - lossy compression
- **Echo Cancellation:** Enabled
- **Noise Suppression:** Enabled
- **Auto Gain Control:** Enabled
- **STUN Servers:** Google's public STUN
- **Network:** LAN-only (no internet required)

### File Structure
```
chat_offline/
├── main.js              (Electron main process - UPDATED)
├── preload.js           (Preload script - UPDATED)
├── server.js            (Express + Socket.IO signaling)
├── public/
│   ├── webrtc-voice-call.js  (WebRTC manager - UPDATED)
│   ├── script.js         (Chat UI + integration - UPDATED)
│   ├── index.html        (HTML with call UI)
│   └── style.css         (Styling for call UI)
└── package.json
```

## Security Considerations

### Permissions Granted
- **Microphone:** Required for audio capture
- **UDP/Network:** Required for P2P connection
- **Desktop Capture:** Used as fallback (no screen capture, audio only)

### Security Features
- No external servers (LAN-only)
- No recording without explicit consent
- Context isolation enabled (`contextIsolation: true`)
- Node integration disabled (`nodeIntegration: false`)
- Sandbox mode configurable per security needs

## Performance Notes

### Audio Quality
- **Bitrate:** ~32-64 kbps (typical VoIP)
- **Latency:** 50-200ms (typical LAN)
- **Bandwidth:** Negligible impact on LAN
- **CPU:** ~5-15% during active call

### Limitations
- No video (audio-only)
- One call at a time per user
- LAN-only (no internet bridging)
- No call recording (by design)
- No conference calls (P2P only)

## Development

### Debug Console
Open with F12 during development:
- **Console tab:** View WebRTC logs
- **Network tab:** Monitor Socket.IO events
- **Application tab:** Check stored chat history

### Enable More Debug Logging
In `webrtc-voice-call.js`, logs are prefixed with `[WebRTC]`:
```javascript
console.log('[WebRTC] Message here'); // Shows in console
```

## Future Enhancements
- [ ] Video calling support
- [ ] Group voice calls
- [ ] Call history/recordings (opt-in)
- [ ] Call quality statistics
- [ ] Custom audio codecs
- [ ] VPN compatibility

## Support
For issues, check:
1. Browser console (F12)
2. Electron DevTools (F12)
3. Windows Sound Settings
4. Windows Device Manager
5. Application logs in `/logs` directory

---
**Last Updated:** April 2026
**Version:** 1.0 (Electron-optimized)
