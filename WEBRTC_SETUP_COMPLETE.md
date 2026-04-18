# WebRTC Voice Calling Setup Guide

## 🎙️ Overview

This guide explains how to set up and use WebRTC voice calling in your LAN chat application. Voice calling requires HTTPS (secure connection) for security reasons - this is a browser requirement, not an application limitation.

---

## ⚡ Quick Start

### For Local Testing (Quickest)

```bash
npm start
# Access at: http://localhost:3000
```

✅ Works on localhost - no HTTPS needed!

### For LAN Use (Recommended)

```bash
npm start
# The server automatically starts with HTTPS
# Access at: https://<your-local-ip>:3000
```

Example: `https://192.168.1.100:3000`

---

## 🔒 Understanding HTTPS Requirement

### Why HTTPS?

Browsers have strict **security policies** that require:
- ✅ **HTTPS** (secure, encrypted connection)
- ✅ **Localhost** (http://localhost:3000 - local testing only)
- ❌ **HTTP** on any IP address (insecure, browser blocks microphone access)

This protects users from malicious sites accessing their microphone without permission.

### Self-Signed Certificates

This application generates **self-signed** SSL certificates automatically:
- ✅ Safe for LAN use (no internet connection needed)
- ✅ Valid for one year
- ✅ Certificate is local to your network
- ⚠️ Browser will show security warning (expected & safe)

Files created:
- `key.pem` - Private key
- `cert.pem` - Certificate

---

## 🚀 Setup Instructions

### Step 1: Generate SSL Certificates

Certificates are **automatically generated** on first run. If they don't exist:

```bash
node generate-certs.js
```

Output:
```
✅ SSL certificates generated successfully!
📄 Private key: /path/to/key.pem
🔗 Certificate: /path/to/cert.pem
```

### Step 2: Start the Server

```bash
npm start
```

Server startup output:
```
╔══════════════════════════════════════════════════════╗
║  🚀 OFLCHV1 SERVER STARTED                           ║
╚══════════════════════════════════════════════════════╝

📱 Access the chat app from ANY device on the network:

🔗 PRIMARY URL (Try this first):
   https://192.168.1.100:3000

💻 Local Access:
   http://localhost:3000

🔐 Security Status:
   🔒 HTTPS (secure - WebRTC voice calls enabled)
```

### Step 3: Access the App

**Option A: LAN Access (Recommended for calls)**
```
https://192.168.1.100:3000
```
(Replace 192.168.1.100 with your actual local IP)

**Option B: Localhost (Testing)**
```
http://localhost:3000
```

---

## ⚠️ Handling Browser Security Warnings

### Chrome/Edge Warning
```
Your connection is not private
The server is using a self-signed certificate
```

**What to do:**
1. Click **"Advanced"**
2. Click **"Proceed to 192.168.x.x (unsafe)"**
3. You'll see a lock with warning - this is **normal**

### Firefox Warning
```
Warning: Potential Security Risk Ahead
```

**What to do:**
1. Click **"Advanced"**
2. Click **"Accept the Risk and Continue"**

### Safari Warning
```
This certificate is not trusted
```

**What to do:**
1. Proceed with the connection
2. Check the lock icon - Safari will remember your choice

---

## 🎯 Voice Calling Workflow

### Making a Call

1. **Join the app** via username
2. **Wait for other users** to appear in the users list
3. **Click the 📞 call button** next to a user's name
4. **Grant microphone permission** when prompted
5. **Other user sees incoming call popup**
6. **Other user clicks "Accept"** to start the call

### During a Call

- 🎤 **Mute/Unmute** - Click mute button
- 📞 **End Call** - Click the red X button
- ⏱️ **Call Duration** - Shows in real-time

### Receiving a Call

- 📱 **Incoming Call Popup** appears with caller name
- ✅ **Accept** - Green button to start call
- ❌ **Reject** - Red button to decline

---

## 🐛 Troubleshooting

### "Voice calling is not supported"

**Causes & Solutions:**

#### 1. Using HTTP Instead of HTTPS
```
❌ http://192.168.1.100:3000  (voice calls won't work)
✅ https://192.168.1.100:3000 (voice calls work)
```

**Fix:** Use HTTPS URL in address bar

#### 2. Browser Too Old
Requires:
- Chrome 47+
- Firefox 27+
- Edge 12+
- Safari 11+

**Fix:** Update your browser

#### 3. WebRTC Not Enabled in Browser
Some browsers allow disabling WebRTC via settings.

**Fix:**
- Chrome: Check Settings → Advanced → Privacy
- Firefox: Check about:config for "webrtc" settings

---

### "Microphone access denied"

**Causes & Solutions:**

#### 1. Permission Blocked in Browser
```
Chrome/Edge: Click lock icon → Microphone → Allow
Firefox: Click lock icon → Permissions → Allow Microphone
Safari: System Preferences → Security & Privacy → Microphone → Allow Safari
```

#### 2. Operating System Permission
```
Windows: Settings → App permissions → Microphone → Allow
macOS: System Preferences → Security & Privacy → Microphone → Allow
Linux: Check AlsaSound levels or user group permissions
```

#### 3. Microphone Disabled in Hardware
- Check microphone mute button (many laptops have physical mute)
- Check volume levels in system tray
- Try another application to verify microphone works

---

### "No microphone found"

**Causes & Solutions:**

1. **Microphone not connected**
   - Plug in USB microphone or headset
   - Check connection is secure

2. **Microphone not recognized by OS**
   - Try another USB port
   - Reinstall audio drivers
   - Check Device Manager (Windows) or System Report (Mac)

3. **Microphone in use by another app**
   - Close: Zoom, Skype, Teams, OBS, Discord, etc.
   - Only one app can use microphone at a time (on most systems)

---

### "Microphone is already in use"

**Solutions:**
1. Close other applications using microphone:
   - Video conferencing apps (Zoom, Skype, Teams)
   - Recording software (OBS, Audacity)
   - Voice assistants (Cortana, Siri)

2. Restart the browser after closing other apps

3. Restart your computer if issue persists

---

### Call connection fails after accepting

**Causes:**
- Network connectivity issue
- Firewall blocking connection
- Both peers on same private network (should work via LAN)

**Solutions:**
1. Check internet/LAN connection
2. Verify firewall isn't blocking the port
3. Check browser console for WebRTC errors:
   - Press F12 to open Developer Tools
   - Go to Console tab
   - Look for WebRTC-related errors

---

## 🔍 Debug Mode

### Checking WebRTC Status

**Open Browser Console (F12)** and look for startup messages:

```
🚀 WebRTC Voice Chat App - Startup Debug Info

📱 Browser Information:
  • Browser: Chrome
  • User Agent: Mozilla/5.0...

🔐 Connection & Security:
  • URL: https://192.168.1.100:3000
  • Protocol: https:
  • Hostname: 192.168.1.100
  • Secure Context: ✅ YES

✨ WebRTC Capabilities:
  • RTCPeerConnection: ✅
  • MediaDevices API: ✅
  • getUserMedia: ✅
  • Overall WebRTC Support: ✅ ENABLED
```

✅ If all show green checkmarks, voice calling should work!

### Checking Call Logs

When making a call, look for console messages like:

```
🎙️ Initializing WebRTC Voice Call Manager
✅ Voice Call Manager Successfully Initialized
[VOICE CALL] Initiating call to Alice...
[WebRTC] ✅ Microphone access granted via getUserMedia
```

---

## 💡 Best Practices

### For Optimal Voice Call Quality

1. **Use a Wired Ethernet Connection**
   - More stable than WiFi
   - Lower latency

2. **Put Microphone Close**
   - Clear audio capture
   - Reduces background noise

3. **Use Headphones**
   - Prevents echo
   - Reduces feedback

4. **Close Bandwidth-Heavy Apps**
   - Video streaming, downloads
   - Leaves more bandwidth for call

5. **Reduce Background Noise**
   - Close windows/fans
   - Use noise-suppressing microphone
   - Avoid loud environments

### Network Requirements

- **Bandwidth:** 50-100 kbps per call (very low)
- **Latency:** <150ms for comfortable conversation
- **Network Type:** LAN (local network) recommended
  - Voice calling works best on same network
  - Internet routing may add delays

---

## 🔐 Security Information

### Certificate Details

```bash
# View certificate info (Mac/Linux)
openssl x509 -in cert.pem -text -noout

# View certificate info (Windows PowerShell)
certutil -text cert.pem
```

Expected output shows:
- Valid for 365 days from generation
- Subject: CN=localhost
- Self-signed (no trusted authority)

### Network Privacy

- ✅ Voice data stays within your **local network**
- ✅ Encrypted with HTTPS
- ✅ No cloud servers or external services
- ✅ No data collection
- ✅ P2P (peer-to-peer) connection after signaling

---

## 📞 Server Information Display

Get server details at: `https://<ip>:3000/setup`

Shows:
- All available network IPs
- Connection URLs
- Device information
- Instructions

---

## 🆘 Still Having Issues?

### 1. Check Browser Console
```
F12 → Console tab → Look for red error messages
```

### 2. Check Server Logs
```
Watch npm start terminal for [WebRTC] messages
```

### 3. Verify Network Connection
```bash
# Check if server is running
ping <server-ip>

# Test HTTPS connection  
curl -k https://<server-ip>:3000/api/health
```

### 4. Common Issues Checklist
- [ ] Using HTTPS URL (not HTTP)?
- [ ] URL is correct IP address?
- [ ] Browser is up to date?
- [ ] Microphone is connected?
- [ ] Microphone has OS permission?
- [ ] Microphone not in use by other apps?
- [ ] Port 3000 is not blocked by firewall?
- [ ] Both users can see each other in users list?

---

## 📚 Additional Resources

- [MDN - WebRTC](https://developer.mozilla.org/en-US/docs/Web/API/WebRTC_API)
- [Mozilla - UserMedia Constraints](https://developer.mozilla.org/en-US/docs/Web/API/MediaStreamConstraints)
- [Chrome WebRTC Debugging](https://webrtc.github.io/samples/)
- [Self-Signed Certificates](https://en.wikipedia.org/wiki/Self-signed_certificate)

---

## 🎉 You're All Set!

Everything is now configured for voice calling. Enjoy peer-to-peer voice communication on your local network!

For questions or issues, check the browser console (F12) for detailed debug information.
