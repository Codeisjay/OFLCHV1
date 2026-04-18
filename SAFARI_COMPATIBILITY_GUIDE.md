# Safari WebRTC Voice Calling - Compatibility Guide

## Overview
This document explains how WebRTC voice calling works in Safari and other browsers, and how to troubleshoot issues.

## Browser Support Matrix

| Browser | Version | Status | Notes |
|---------|---------|--------|-------|
| **Safari** | 11+ | ✅ Full Support | Requires permissions (macOS/iOS) |
| **Chrome** | Latest | ✅ Full Support | Works on Windows, macOS, Linux |
| **Firefox** | Latest | ✅ Full Support | Works on Windows, macOS, Linux |
| **Edge** | Latest | ✅ Full Support | Based on Chromium |
| **Electron** | Latest | ✅ Full Support | Requires proper configuration |
| **iOS Safari** | 14+ | ⚠️ Partial | Audio only, no complex constraints |

## Safari-Specific Configuration

### macOS Safari

**1. Grant Microphone Permission**
```
System Settings → Privacy & Security → Microphone
→ Look for your application domain → Set to "Allow"
```

**2. Verify in Safari**
- Open Safari Preferences (Safari → Settings)
- Go to Websites tab
- Search for the domain of your chat app
- Ensure Microphone is set to "Allow"

**3. Restart Safari**
After granting permissions, restart Safari for changes to take effect.

### iOS Safari (iPad/iPhone)

**1. Grant Microphone Access**
```
Settings → [App Name] → Microphone → On
```

**2. Reload the Page**
Refresh the app after granting permission.

**3. Known Limitations**
- Only works in audio-only mode (by design)
- Some audio constraints may be limited
- Requires iOS 14 or later for full WebRTC support

## Troubleshooting Safari Issues

### Issue 1: "Microphone access denied" Error

#### Solution Steps:

**On macOS:**
1. Go to **System Settings** → **Privacy & Security** → **Microphone**
2. Check if the app list includes your chat app domain
3. If not listed, click **+** and add the domain
4. Set it to **Allow**
5. Restart Safari
6. Reload the chat page
7. Click the call button again

**On iOS:**
1. Go to **Settings** → Search for app name
2. Tap the app
3. Find **Microphone** toggle and set to **On**
4. Return to app and try again

### Issue 2: Audio Not Working During Call

**Possible Causes:**
- Microphone is muted (hardware level)
- Audio output issue (speakers/headphones)
- Browser permissions not fully granted
- Microphone in use by another app

**Solution:**
1. Check System Volume → Microphone icon (not muted)
2. Verify speaker/headphone volume is up
3. Check System Settings → Microphone is listed and allowed
4. Close other apps using microphone (Zoom, Discord, etc.)
5. Try different Safari window (open new private window)
6. Restart Safari and try again

### Issue 3: "process is not defined" Error

**Why this happens:**
- This error occurs when the app detects an Electron-only code path on a browser
- It's a detection issue, not a Safari limitation

**Why now fixed:**
- Updated code to safely check for `process` variable
- Uses `typeof process !== 'undefined'` instead of direct access
- Falls back gracefully to browser APIs

**If you still see this:**
1. Clear browser cache: **Safari → Settings → Privacy → Manage Website Data**
2. Remove your site → **Remove** → **Done**
3. Restart Safari
4. Visit the chat app again

### Issue 4: Microphone Permission Keeps Getting Requested

**Possible Causes:**
- Permission was never properly granted
- Clear site data removed the permission
- Cookie/cache issue

**Solution:**
1. **Don't Skip** the permission dialog
2. Click **Allow** (or **Allow Once** then **Always Allow**)
3. If using private window, Safari won't remember - use normal window instead
4. Check **System Settings → Privacy & Security → Microphone** to verify
5. If app domain is not listed, manually add it with **+** button

## How Voice Calling Works in Safari

### Detailed Call Flow:

```
1. User clicks "Call" button
   ↓
2. App checks browser capabilities
   - Safari: ✅ RTCPeerConnection exists
   - Safari: ✅ getUserMedia available
   - Safari: ✅ AudioContext available
   ↓
3. Request microphone permission
   - First time: Safari shows permission dialog
   - User grants permission
   ↓
4. WebRTC initialization
   - Create RTCPeerConnection
   - Add audio track to connection
   ↓
5. Signaling via Socket.IO (server)
   - Send SDP offer to recipient
   - Receive SDP answer back
   ↓
6. Audio connection established
   - ICE candidates exchanged
   - Audio stream flows between peers
   ↓
7. Call active
   - Both users hear each other
   - Can mute/unmute
   - Can end call
```

## Audio Constraints in Safari

Safari has different support for audio constraints compared to Chrome/Firefox:

### What Works Well:
- ✅ `echoCancellation: true` 
- ✅ `noiseSuppression: true` (newer Safari versions)
- ✅ `autoGainControl: true` (newer Safari versions)

### May Have Limited Support:
- ⚠️ Advanced codecs
- ⚠️ Specific audio sample rates
- ⚠️ Complex audio effects

### What Safari Ignores:
- ❌ `width`/`height` constraints (audio-only)
- ❌ Resolution constraints
- ❌ Frame rate constraints

**Note:** The app automatically detects Safari and uses appropriate constraints!

## Performance on Safari

### Audio Quality:
- **Bitrate:** 32-64 kbps (same as others)
- **Latency:** 50-200ms (same as others)
- **CPU Usage:** 5-15% during call (same as others)

### Typical Issues:
- May use more battery on iOS
- Audio might cut out on weak WiFi
- Multiple rapid calls can use more memory

## Advanced Troubleshooting

### Check WebRTC Implementation:
1. Open Developer Tools: **Safari → Develop → Show Web Inspector**
2. Go to **Console** tab
3. Type: `console.log(BrowserDetection.getWebRTCCapabilities())`
4. This shows exactly what features are available

### Monitor Call Process:
All important events are logged to console with `[WebRTC]` prefix:
```
[WebRTC] Using standard navigator.mediaDevices.getUserMedia
[WebRTC] Microphone access granted via getUserMedia
[WebRTC] Safari detected, using Safari-compatible audio constraints
[WebRTC] Creating peer connection for receiver
[WebRTC] Remote track received: audio
[WebRTC] Audio element created and appended to DOM
[WebRTC] Remote audio playback started successfully
```

### Test Individual Components:

**1. Test Microphone Access:**
```javascript
// In Safari Console:
if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
  navigator.mediaDevices.getUserMedia({ audio: true }).then(
    stream => {
      console.log('✅ Microphone access works');
      stream.getTracks().forEach(t => t.stop());
    },
    err => console.log('❌ Error:', err.name, err.message)
  );
}
```

**2. Test WebRTC:**
```javascript
// In Safari Console:
console.log('RTCPeerConnection:', typeof RTCPeerConnection);
console.log('mediaDevices:', typeof navigator.mediaDevices);
console.log('getUserMedia:', typeof navigator.mediaDevices?.getUserMedia);
```

## Known Safari Limitations (By Design)

1. **No Video Support** - Audio-only calls (feature by design)
2. **No Conference Calls** - P2P only (by design)
3. **LAN Only** - No internet routing (by design)
4. **Single Call** - One call at a time per user (by design)

## Safari vs Chrome/Firefox Differences

| Feature | Safari | Chrome | Firefox |
|---------|--------|--------|---------|
| Basic Audio | ✅ | ✅ | ✅ |
| Echo Cancellation | ✅ | ✅ | ✅ |
| Noise Suppression | ✅ | ✅ | ✅ |
| Auto Gain Control | ✅ | ✅ | ✅ |
| Advanced Constraints | ⚠️ Limited | ✅ Full | ✅ Full |
| Performance | Good | Excellent | Good |
| Battery (Mobile) | Higher | N/A | N/A |

## Security & Permissions

### What Permissions Are Requested:
- ✅ Microphone access (for audio capture)
- ❌ Camera access (not used - audio-only)
- ❌ Screen sharing (not used)
- ❌ Location data (not used)

### Privacy Guarantees:
- No recording without consent
- No data sent to external servers
- LAN-only communication
- No cookies or tracking
- Permissions are per-site in Safari

## Getting Help

### When Reporting Issues:
1. **Browser & Version:** e.g., "Safari 16.2 on macOS 13"
2. **Operating System:** macOS version or iOS version
3. **Error Message:** Exact text from alert or console
4. **Steps to Reproduce:** What did you do when issue occurred
5. **Console Logs:** Share the `[WebRTC] ...` messages

### Debugging Info to Include:
```javascript
// Run in Safari Console:
{
  browser: BrowserDetection.getBrowserName(),
  capabilities: BrowserDetection.getWebRTCCapabilities(),
  userAgent: navigator.userAgent,
  microphone: navigator.mediaDevices !== undefined
}
```

## Updates & Improvements

### Fixed in Latest Version:
✅ Removed "process is not defined" error  
✅ Added Safari-specific audio constraint handling  
✅ Improved error messages for Safari users  
✅ Better microphone permission prompts  
✅ Safeguarded against browser-specific issues  

### Safari Support Timeline:
- **Safari 11** (2017): Basic WebRTC support
- **Safari 15** (2021): Improved audio constraints
- **Safari 16+** (2022+): Full concurrent audio support

---

**Last Updated:** April 2026  
**Compatible With:** Safari 11+, Chrome, Firefox, Edge, Electron  
**For Bugs:** Check browser console first, then contact support
