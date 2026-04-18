# 🚀 QUICK START GUIDE

Get your LAN chat app running in **2 minutes**!

## Step 1: Install Dependencies (30 seconds)

```bash
npm install
```

## Step 2: Start the Server (10 seconds)

```bash
npm start
```

You'll see:
```
📱 Access the chat app from other devices:
   🌐 URL: http://192.168.1.5:3000
```

**Copy that IP address!** (yours will be different)

## Step 3: Open in Browser (20 seconds)

### On the host machine:
Visit `http://localhost:3000`

### On other devices on the same WiFi:
Visit `http://[HOST_IP]:3000` 

(Replace `[HOST_IP]` with the IP shown in Step 2)

## Step 4: Enter Username & Chat! (30 seconds)

1. Type your name
2. Click "Join Chat"
3. See the user list on the left
4. Click a user to start chatting
5. Type and send messages in real-time ✅

---

## 🎉 Done! You're Now Chatting Over LAN!

No internet, no sign-ups, no hassles. Just pure local network chatting.

---

## ⚠️ Common Issues

| Issue | Solution |
|-------|----------|
| Can't connect from other device | Make sure both devices are on **same WiFi** |
| Port 3000 busy? | Edit `server.js` line 46: change `3000` to `3001` |
| Not seeing other users? | Refresh the page (F5) |
| Messages not sending? | Select a user first by clicking their name |

---

## 📚 For More Details

See **README.md** for full documentation.

Happy chatting! 💬
