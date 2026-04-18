# 🌐 Finding Your Local IP Address

Once the server is running, you need to share your **Local IP Address** with other users so they can connect.

The server shows it when you run `npm start`:
```
🌐 URL: http://192.168.1.5:3000
```

But if you need to find it manually, here's how:

---

## 🪟 Windows

### Method 1: Using Command Prompt (Easiest)

1. Open **Command Prompt** (Press `Win + R`, type `cmd`, hit Enter)
2. Type the following command:
   ```
   ipconfig
   ```
3. Look for this section:
   ```
   Ethernet adapter Ethernet:
      IPv4 Address. . . . . . . . . : 192.168.1.5
      Subnet Mask . . . . . . . . . : 255.255.255.0
      Default Gateway . . . . . . . : 192.168.1.1
   ```
4. The **IPv4 Address** is your local IP (e.g., `192.168.1.5`)

### Method 2: Using Settings

1. Open **Settings** → **Network & Internet** → **WiFi**
2. Click **Advanced options**
3. Under "IP assignment", you'll see your local IP

---

## 🍎 macOS

### Method 1: Using Terminal (Easiest)

1. Open **Terminal** (Command + Space, type `terminal`)
2. Run:
   ```
   ifconfig
   ```
3. Look for `inet` under `en0` or `en1`:
   ```
   inet 192.168.1.5 netmask 0xffffff00 broadcast 192.168.1.255
   ```
4. That's your local IP (e.g., `192.168.1.5`)

### Method 2: Using System Preferences

1. **Apple Menu** → **System Preferences** → **Network**
2. Select your WiFi connection
3. Your local IP is shown as "IPv4 Address"

---

## 🐧 Linux

### Using Terminal

1. Open a terminal
2. Run:
   ```
   hostname -I
   ```
   or
   ```
   ifconfig
   ```
3. Look for the `inet` address (usually starting with `192.168.x.x` or `10.x.x.x`)

---

## 📱 Finding Your Local IP on Mobile Devices

### iPhone / iOS

1. **Settings** → **WiFi**
2. Tap the info icon (ⓘ) next to your WiFi network
3. Look for "IP Address"

### Android

1. **Settings** → **WiFi**
2. Long-press your connected WiFi network
3. Tap "Manage network settings" or "Advanced"
4. Look for "IP address"

---

## ✅ Testing Your IP

Once you have your IP address (e.g., `192.168.1.5`):

1. On your server machine, start the app:
   ```
   npm start
   ```

2. **On the same device**, open your browser and visit:
   ```
   http://localhost:3000
   ```
   ✅ This should work

3. **On another device** connected to the same WiFi, open:
   ```
   http://192.168.1.5:3000
   ```
   (Replace `192.168.1.5` with YOUR IP)
   ✅ This should also work

---

## 🔍 Important Notes

- **Your IP might change** - If you reboot your router or leave/rejoin WiFi, your IP might change
- **Different networks = Different IPs** - If you switch WiFi, you get a different IP
- **Server must be running** - The IP only works if the Node.js server is actively running with `npm start`
- **Same network required** - Other devices MUST be on the same WiFi/LAN network

---

## 🆘 Debugging

### Other device can't connect?

```
✅ Both on same WiFi?
✅ Firewall allowing port 3000?
✅ Server running (npm start)?
✅ Correct IP and port (http://IP:3000)?
✅ Connection shared (WiFi, not mobile hotspot)?
```

If nothing works:
1. Try `http://localhost:3000` on the host machine first
2. Check if Node.js is properly installed: `node --version`
3. Check if the server started without errors
4. Try restarting the server

---

## 📌 Pro Tips

- **Bookmark the URL** for fast access on other devices
- **Add to Home Screen** on mobile for an app-like experience
- **Use the same WiFi network name** - Switching networks changes your IP
- **Share the full URL** - Tell users: "Go to http://192.168.1.5:3000"

---

Happy chatting! 💬
