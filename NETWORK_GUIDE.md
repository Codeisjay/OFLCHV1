# Network Access Guide - OFLCHV1

## Quick Start - Setup Page

When you start the OFLCHV1 app, the console will show:
```
🎯 NETWORK SETUP PAGE:
   Visit http://192.168.1.100:3000/setup
   Shows all IPs and connection instructions
```

**Simply visit that URL in your browser!** The setup page will:
- ✅ Display all available IP addresses
- ✅ Show one-click copy buttons for each URL
- ✅ Provide connection instructions
- ✅ Display troubleshooting tips

## LAN Network Setup Instructions

### For the Server Device (where the app is running):
1. Note the **Setup Page URL** displayed in the console when the app starts
2. Visit: `http://{SERVER_IP}:3000/setup` to see all available connections
3. The console will show multiple options if you have multiple network adapters

### For Other Devices on the Same Network:

#### Method 1: Use the Setup Page (RECOMMENDED)
1. On the server device, visit `http://SERVER_IP:3000/setup` to see all available URLs
2. Copy one of the URLs from the setup page
3. Paste the URL into another device's browser
4. Enter your username and start chatting!

#### Method 2: Direct Connection
1. Open a web browser (Chrome, Edge, Firefox, etc.)
2. Enter the server IP address in the address bar:
   ```
   http://{SERVER_IP}:3000
   ```
   Example: `http://192.168.1.100:3000`

#### WiFi Devices:
- Use the PRIMARY or ALTERNATIVE URLs shown on the setup page
- Both should work on the same WiFi network

#### LAN/Ethernet Devices:
- If WiFi IP doesn't work, try the ALTERNATIVE URLs
- Try each IP address until one connects
- Usually the Ethernet adapter IP will work for LAN devices

### Network Requirements:
- ✅ All devices must be on the **same WiFi network or LAN**
- ✅ Devices can be either WiFi or Ethernet connected
- ✅ Server firewall must allow port **3000**
- ✅ No internet required - works completely offline

### Troubleshooting Connection Issues:

**Problem: "Cannot access the server from another device"**

Solution 1: Check the Network Setup Page
- Visit the setup page: `http://SERVER_IP:3000/setup`
- Copy all available URLs
- Try each one until one works
- This is the easiest troubleshooting method

Solution 2: Check the Server Console
- Look at the console output when the server starts
- It should display multiple URLs:
  ```
  🔗 PRIMARY URL (Try this first):
     http://192.168.1.100:3000
  
  🔄 ALTERNATIVE URLs (If above doesn't work, try these):
     http://192.168.1.101:3000  (Ethernet)
  ```
- Copy these exact URLs to your browser

Solution 3: Verify Network Connection
```powershell
# On the server device, run this in PowerShell:
ipconfig
# Look for IPv4 Address under your active network (WiFi or Ethernet)

# From client device, try pinging the server:
ping 192.168.1.100  # Replace with your server IP
# Should see "Reply from..." messages
```

Solution 4: Test Connectivity to Setup Page
- Try accessing the setup page first: `http://SERVER_IP:3000/setup`
- If setup page loads, server is reachable
- If setup page fails, there's a network connectivity issue

Solution 5: Check Firewall
- Windows Firewall might be blocking port 3000
- Go to: Settings → Windows Defender Firewall → Allow an app through firewall
- Add Node.js to the allowed list (or node.exe)
- You can also test by temporarily disabling firewall (not recommended long-term)
- Alternatively, use Command Prompt (run as Admin):
  ```
  netsh advfirewall firewall add rule name="OFLCHV1" dir=in action=allow protocol=tcp localport=3000
  ```

## Server Display in Console:

When you start the OFLCHV1 app, you'll see something like:
```
╔══════════════════════════════════════════════════════╗
║  🚀 OFLCHV1 SERVER STARTED                           ║
╚══════════════════════════════════════════════════════╝

📱 Access the chat app from ANY device on the network:

🔗 PRIMARY URL (Try this first):
   http://192.168.1.100:3000

🔄 ALTERNATIVE URLs (If above doesn't work, try these):
   http://192.168.1.101:3000  (Ethernet)

💻 Local Access:
   http://localhost:3000

📡 Server Binding:
   Listening on 0.0.0.0:3000
   (Accessible from any device on your network)

🎯 NETWORK SETUP PAGE:
   Visit http://192.168.1.100:3000/setup
   Shows all IPs and connection instructions

⚠️  MULTI-NETWORK SETUP DETECTED!
   Your device is connected to multiple networks.
   If one URL doesn't work, try the alternatives above.

🛠️  TROUBLESHOOTING:
   - If others can't connect, check your firewall
   - Make sure port 3000 is open/not blocked
   - Try different IP addresses from the list above
   - Visit the setup page for more help
```

**Copy any of the URLs from your actual server output to connect from other devices.**

## Example Network Scenario:

Device A (Server) 
- Connected via hotspot WiFi
- IP Address 1: `192.168.1.100` (WiFi adapter)
- IP Address 2: `192.168.56.1` (Virtual Ethernet)
- Both URLs work!

Device B (WiFi on same hotspot)
- Try: `http://192.168.1.100:3000` (PRIMARY URL)
- Should work!

Device C (LAN/Ethernet on different network)
- PRIMARY URL might NOT work
- Try ALTERNATIVE URLs from console:
  - `http://192.168.56.1:3000` (usually works for LAN)
  - Or check setup page at `http://192.168.1.100:3000/setup`

Device D (Another WiFi device)
- Use same PRIMARY URL as Device B
- All WiFi devices on hotspot network can share one URL

---

## Advanced: Checking Open Ports

If you have Network Discovery tools installed, you can verify port 3000 is open:

```powershell
# Check if port 3000 is listening:
netstat -ano | findstr :3000
# You should see a line with status LISTENING

# Test connection from another device:
Test-NetConnection -ComputerName 192.168.1.100 -Port 3000
# Should show TcpTestSucceeded : True
```

---

**Note:** The app is designed for local networks only (LAN/WiFi). For internet/external access, you would need port forwarding and dynamic DNS setup (not recommended for this app).

## Getting Help

If you still can't connect after trying all solutions:

1. **Check the Setup Page** - Visit `http://SERVER_IP:3000/setup` for a visual dashboard
2. **Review Console Output** - The server startup shows all available options
3. **Try Each URL** - Copy each URL from the console and try in browser
4. **Check Firewall** - Windows Firewall is the most common culprit
5. **Verify Same Network** - Use `ipconfig` on both devices to confirm same network subnet
6. **Test with mobile** - Try accessing from smartphone to rule out device-specific issues
7. **Check Router** - Some routers block inter-device communication (enable if available)

