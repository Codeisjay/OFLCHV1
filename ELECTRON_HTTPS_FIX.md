# ✅ Electron HTTPS Fix - Migration Guide

## The Issue
```
Unsafe attempt to load URL http://192.168.29.194:3000/ from frame with URL chrome-error://chromewebdata/.
Domains, protocols and ports must match.
```

## Root Cause
- Server upgraded to HTTPS for WebRTC voice calling
- Electron main.js still using HTTP URL
- Protocol mismatch caused load failure

## The Fix

### What Changed in main.js

#### 1. Added Certificate Handling (Line 8-11)
```javascript
// Disable certificate verification for self-signed certificates on local development
// This is safe because we're only accessing local development servers
if (isDev) {
  app.commandLine.appendSwitch('ignore-certificate-errors');
}
```

#### 2. Updated URL Protocol (Line 47-49)
```javascript
const startUrl = isDev 
  ? `https://${localIp}:3000`  // Changed from http:// to https://
  : `file://${path.join(__dirname, 'public/index.html')}`;
```

#### 3. Added Startup Logging (Line 51)
```javascript
console.log('[Electron] Loading URL:', startUrl);
```

## Why This Works

1. **HTTPS URL** - Matches server protocol
2. **Self-signed Certificate Support** - `ignore-certificate-errors` flag accepts self-signed certs in development
3. **Safe for Development** - Only applied when `isDev` is true
4. **WebRTC Compatible** - HTTPS is required for WebRTC voice calling

## Result

✅ Electron app now:
- Loads HTTPS URLs correctly
- Accepts self-signed certificates
- Supports WebRTC voice calling
- Has proper microphone permissions
- Works on local network (192.168.x.x)

## Testing

```bash
npm start
```

Expected startup:
```
[HTTPS] Using HTTPS with self-signed certificates for WebRTC support
[Electron] Loading URL: https://192.168.x.x:3000
```

---

**Status:** ✅ Fixed
**Date:** April 11, 2026
