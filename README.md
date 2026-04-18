# 💬 LAN Chat - Real-time Chat Over WiFi/LAN

A lightweight, mobile-friendly real-time chat application that works **without internet** using local WiFi or hotspot networks. Perfect for office networks, home networks, or local events!

## 🌟 Features

✅ **No Internet Required** - Works entirely on LAN/WiFi  
✅ **Real-time Messaging** - Instant message delivery using WebSockets  
✅ **Auto-discovery** - No manual IP configuration needed  
✅ **Online Users List** - See who's connected with live status  
✅ **One-to-One Chat** - Private messages between users  
✅ **Mobile Responsive** - Works on phones, tablets, and desktops  
✅ **Chat History** - Temporary in-memory message history  
✅ **Typing Indicator** - See when someone is typing  
✅ **Professional UI** - Modern, clean chat interface  
✅ **Auto-scroll** - Messages auto-scroll to the latest  

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** (v14 or higher) - [Download](https://nodejs.org/)
- A **WiFi network** or **hotspot** to connect devices

### Installation & Setup

1. **Navigate to the project directory:**
   ```bash
   cd chat_offline
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Start the server:**
   ```bash
   npm start
   ```
   or
   ```bash
   node server.js
   ```

4. **You should see output like:**
   ```
   ╔══════════════════════════════════════════════════════╗
   ║  🚀 LAN CHAT SERVER STARTED                          ║
   ╚══════════════════════════════════════════════════════╝

   📱 Access the chat app from other devices:

      🌐 URL: http://192.168.1.5:3000

   💻 Local Address: http://localhost:3000

   📡 Server is listening on 0.0.0.0:3000

   ✅ Server ready to accept connections!
   ```

---

## 💻 How to Use

### For the Server Host:
1. Run `npm start` (or `node server.js`)
2. Note the **local IP address** (e.g., `192.168.1.5`)
3. Share this URL with other users: `http://192.168.1.5:3000`

### For Chat Participants:

1. **Open the URL** in a web browser:
   - On the host machine: `http://localhost:3000`
   - On other devices: `http://[HOST_IP]:3000` (e.g., `http://192.168.1.5:3000`)

2. **Enter your username** and click "Join Chat"

3. **See the Online Users** list on the left

4. **Click a user** to start chatting

5. **Type a message** in the input box and click "Send" or press Enter

---

## 📁 Project Structure

```
chat_offline/
├── server.js                  # Main Node.js + Express + Socket.IO server
├── package.json               # Project dependencies
├── README.md                  # This file
└── public/
    ├── index.html            # Main HTML interface
    ├── style.css             # Responsive CSS styling
    └── script.js             # Frontend JavaScript logic
```

---

## 🔧 Configuration

### Change the Port

If port `3000` is busy, modify `server.js`:

```javascript
const PORT = process.env.PORT || 3000;  // Change 3000 to any port you want
```

Then restart the server.

### Network Interface

The server listens on `0.0.0.0` (all interfaces) by default. This makes it accessible from any device on the LAN.

---

## 🛠️ Technologies Used

| Technology | Purpose |
|-----------|---------|
| **Node.js** | JavaScript runtime for backend |
| **Express.js** | HTTP server framework |
| **Socket.IO** | Real-time bidirectional communication |
| **HTML5** | Structure |
| **CSS3** | Styling (responsive, modern) |
| **Vanilla JavaScript** | Frontend logic |

---

## 📱 Mobile Access

The app is **fully responsive** and works on:
- 📱 iPhones / iOS
- 📱 Android phones
- 📱 Tablets
- 💻 Laptops
- 🖥️ Desktops

### Mobile Tips:
1. Connect your phone to the **same WiFi** as the host
2. Open browser and visit: `http://[HOST_IP]:3000`
3. Add to home screen for app-like experience (iOS/Android)

---

## 🔒 Security Notes

- ⚠️ **LAN Only** - The app only works on the same local network
- ✅ No internet connection escapes your network
- ✅ No user data is stored on external servers
- ⚠️ **Not for sensitive data** - This is a basic chat app
- ⚠️ No encryption - User data is sent in plain text over LAN

### For Private/Sensitive Chats:
- Use this in trusted networks only
- Consider adding SSL/HTTPS for production use
- Implement authentication if needed

---

## 🐛 Troubleshooting

### Issue: "Can't connect from other devices"

**Solutions:**
1. Ensure both devices are on the **same WiFi/LAN**
2. Check your firewall - it may block port 3000
3. Try `http://localhost:3000` on the host machine first
4. Get the correct host IP:
   - Windows: Open CMD, type `ipconfig`, look for "IPv4 Address"
   - Mac/Linux: Open Terminal, type `ifconfig`, look for "inet"
5. Restart the server with `npm start`

### Issue: "Port 3000 is already in use"

**Solutions:**
1. Change the port in `server.js` (see [Configuration](#-configuration))
2. Or stop the app using port 3000:
   - Windows: `netstat -ano | findstr :3000` then `taskkill /PID [PID] /F`
   - Mac/Linux: `lsof -i :3000` then `kill -9 [PID]`

### Issue: "Messages not sending"

**Solutions:**
1. Ensure you've selected a user to chat with
2. Check browser console for errors (F12 → Console)
3. Verify the server is running (check terminal)
4. Try refreshing the page

### Issue: "Typing indicator not working"

- This is normal in some network conditions
- Focus on message chat, which is fully functional

---

## 📊 How It Works

### Architecture Overview

```
┌─────────────────┐
│   User A        │
│  (Browser)      │
└────────┬────────┘
         │
         │ WebSocket
         │ (Real-time)
         │
    ┌────▼─────────┐
    │   Express    │
    │   Server     │
    │  (Node.js)   │  ← Runs on port 3000
    └────┬─────────┘
         │
         │ WebSocket
         │ (Real-time)
         │
┌────────▼────────┐
│   User B        │
│  (Browser)      │
└─────────────────┘
```

### Message Flow

1. **User A** types a message
2. **Browser** sends message via WebSocket to server
3. **Server** receives message
4. **Server** looks up User B's socket
5. **Server** sends message to User B in real-time
6. **User B's browser** receives and displays message

All happens in **milliseconds**! ⚡

---

## 🎨 UI Components

### Login Screen
- Clean, modern login interface
- Username input (max 20 characters)
- Visual confirmation of app features

### Main Chat Interface
- **Left Panel**: Online users list with status indicators
- **Right Panel**: Chat window with message history
- **Header**: Current username and Leave button
- **Message Input**: Text input + Send button
- **Messages**: Bubble-style chat (sent = blue, received = gray)
- **Timestamps**: Every message shows when it was sent

---

## 🌐 Network Requirements

- All devices must be on the **same network** (WiFi, hotspot, LAN)
- No internet required
- No cloud services used
- All communication stays within your local network

### Network Types Supported:
- ✅ Home WiFi
- ✅ Office Network
- ✅ Mobile Hotspot
- ✅ Local LAN
- ✅ Bridged Networks

---

## 🔄 Message History

Messages are stored **in-memory** on the server:
- ✅ Available during the session
- ❌ Lost when server restarts
- ✅ For any two users can view their chat history
- ✅ Each pair of users has their own chat history

To persist messages, you'd need to add a database (MongoDB, SQLite, etc.).

---

## 📈 Performance

- ⚡ Lightweight and fast
- 💾 Low memory usage
- 🚀 Handles 10-100+ users on typical LAN
- ✅ Auto-scales with WebSocket efficiency

---

## 🎓 Learning Resources

This project demonstrates:
- **WebSocket Communication** - Real-time bidirectional messaging
- **Event-driven Architecture** - Socket.IO events
- **Responsive Web Design** - Mobile-first approach
- **Vanilla JavaScript** - No frameworks, pure JS
- **Server-Client Architecture** - Node.js backend

---

## 📝 Example Commands

```bash
# Install dependencies
npm install

# Start the server (default port 3000)
npm start

# Alternative start command
node server.js

# For development (if you add nodemon)
npm run dev
```

---

## 🤝 Contributing

Feel free to:
- ⭐ Star this project
- 🐛 Report bugs
- 💡 Suggest features
- 📝 Improve documentation

### Potential Future Features:
- [ ] Message persistence (Database)
- [ ] Group chat
- [ ] File sharing over LAN
- [ ] Voice/Video chat
- [ ] User authentication
- [ ] Message search
- [ ] User profiles / avatars
- [ ] Emoji support
- [ ] Dark mode toggle
- [ ] Message reactions

---

## 📄 License

MIT License - Feel free to use this project for personal or commercial use.

---

## 🆘 Support

If you encounter issues:

1. **Check the console** (Press F12 in browser)
2. **Review server logs** (Terminal where you ran `npm start`)
3. **Ensure network connectivity** - Both devices on same LAN
4. **Restart server** - Stop (Ctrl+C) and run `npm start` again
5. **Check firewall** - Port 3000 may be blocked

---

## 🎯 Quick Start Checklist

- [ ] Node.js installed
- [ ] Project directory created
- [ ] `npm install` completed
- [ ] `npm start` running (no errors)
- [ ] Host IP address noted (e.g., 192.168.1.5:3000)
- [ ] Other device connects to same WiFi
- [ ] Other device opens http://[HOST_IP]:3000
- [ ] Both users enter usernames
- [ ] Both users can see each other in online list
- [ ] Messages send/receive in real-time ✅

---

**Enjoy chatting over LAN! 💬🎉**

---

*Last Updated: March 2024*  
*Version: 1.0.0*
