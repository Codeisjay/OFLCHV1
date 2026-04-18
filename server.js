const express = require('express');
const http = require('http');
const https = require('https');
const socketIo = require('socket.io');
const path = require('path');
const os = require('os');
const fs = require('fs');

const app = express();

// Create HTTPS server with self-signed certificates for WebRTC support
// WebRTC's getUserMedia() requires secure context (HTTPS) on non-localhost origins
let server;
const keyPath = path.join(__dirname, 'key.pem');
const certPath = path.join(__dirname, 'cert.pem');

if (fs.existsSync(keyPath) && fs.existsSync(certPath)) {
  try {
    const options = {
      key: fs.readFileSync(keyPath),
      cert: fs.readFileSync(certPath)
    };
    server = https.createServer(options, app);
    console.log('[HTTPS] Using HTTPS with self-signed certificates for WebRTC support');
  } catch (error) {
    console.error('[HTTPS] Error loading certificates, falling back to HTTP:', error.message);
    server = http.createServer(app);
  }
} else {
  console.warn('[HTTPS] SSL certificates not found. Using HTTP (WebRTC may not work on non-localhost)');
  console.warn('[HTTPS] Run: node generate-certs.js to create certificates');
  server = http.createServer(app);
}

const io = socketIo(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"],
    allowEIO3: true
  },
  transports: ['websocket', 'polling'],
  pingInterval: 25000,
  pingTimeout: 60000,
  maxHttpBufferSize: 50 * 1024 * 1024 // 50MB to support large file transfers
});

// Serve static files
app.use(express.static(path.join(__dirname, 'public')));

// Setup page route - shows all available IPs and connection instructions
app.get('/setup', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'setup.html'));
});

// API endpoint to get server connection info
app.get('/api/server-info', (req, res) => {
  const allIps = getAllNetworkInterfaces();
  res.json({
    serverIp: LOCAL_IP,
    port: PORT,
    url: `http://${LOCAL_IP}:${PORT}`,
    allIps: allIps,
    allUrls: allIps.map(ip => ({
      interface: ip.interface,
      url: `http://${ip.address}:${PORT}`
    }))
  });
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'online',
    timestamp: new Date().toISOString(),
    connectedUsers: users.size
  });
});

// API endpoint to get all groups
app.get('/api/groups', (req, res) => {
  const groupList = Array.from(groups.values()).map(group => ({
    id: group.id,
    name: group.name,
    createdBy: group.createdBy,
    createdAt: group.createdAt,
    memberCount: group.members.length,
    memberNames: group.memberNames
  }));
  
  res.json({
    groups: groupList,
    totalGroups: groupList.length
  });
});

// ==========================================
// FILE STORAGE & DOWNLOAD
// ==========================================

// Store files in memory with unique IDs
const fileStorage = new Map();

// File download endpoint
app.get('/api/download/:fileId', (req, res) => {
  const fileId = req.params.fileId;
  const fileData = fileStorage.get(fileId);

  if (!fileData) {
    return res.status(404).json({ error: 'File not found' });
  }

  console.log(`[DOWNLOAD] ${fileData.fileName} (${fileData.fileSize} bytes)`);

  // Set headers for file download
  res.setHeader('Content-Type', fileData.fileType || 'application/octet-stream');
  res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(fileData.fileName)}"`);
  res.setHeader('Content-Length', fileData.fileSize);

  // Decode base64 data and send the file
  const binaryData = Buffer.from(fileData.data, 'base64');
  res.send(binaryData);

  // Optional: Clean up file after download (comment out to keep files)
  // fileStorage.delete(fileId);
});

// Store intermediate files (called via socket.io)
app.post('/api/store-file', express.json({ limit: '50mb' }), (req, res) => {
  const { fileId, fileName, fileType, fileSize, data } = req.body;

  if (!fileId || !data) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  try {
    fileStorage.set(fileId, {
      fileId,
      fileName,
      fileType,
      fileSize,
      data,
      timestamp: new Date().toISOString()
    });

    console.log(`[FILE STORED] ${fileName} (ID: ${fileId})`);
    res.json({ success: true, fileId, downloadUrl: `/api/download/${fileId}` });
  } catch (error) {
    console.error('Error storing file:', error);
    res.status(500).json({ error: 'Failed to store file' });
  }
});

// Store users: { socketId: { id, username, socketId } }
const users = new Map();

// Store messages: { 'user1_user2': [messages] }
const messageHistory = new Map();

// Store groups: { groupId: { id, name, createdBy, createdAt, members: [userIds] } }
const groups = new Map();

// Store group messages: { groupId: [messages] }
const groupMessages = new Map();

// Get local IP address
function getLocalIpAddress() {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      // Skip internal and non-IPv4 addresses
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }
  return 'localhost';
}

// Get all network interfaces for display
function getAllNetworkInterfaces() {
  const interfaces = os.networkInterfaces();
  const ips = [];
  
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        ips.push({
          interface: name,
          address: iface.address
        });
      }
    }
  }
  
  return ips;
}

const PORT = process.env.PORT || 3000;
const LOCAL_IP = getLocalIpAddress();

// Socket.IO Events
io.on('connection', (socket) => {
  console.log(`[NEW CONNECTION] Socket ID: ${socket.id}`);

  // User joins with username
  socket.on('user:join', (data) => {
    const username = data.username.trim();

    if (!username) {
      socket.emit('error', { message: 'Username cannot be empty' });
      return;
    }

    // Store user
    users.set(socket.id, {
      id: socket.id,
      username: username,
      socketId: socket.id
    });

    console.log(`[USER JOINED] ${username} (${socket.id})`);

    // Send confirmation to the user
    socket.emit('user:joined', {
      id: socket.id,
      username: username
    });

    // Broadcast updated user list to all clients
    broadcastUserList();

    // Join user to a room for notifications
    socket.join('general');
  });

  // Handle private messages
  socket.on('message:send', (data) => {
    const { recipientId, message, senderName, recipientName } = data;
    const timestamp = new Date().toISOString();

    // Create a unique chat ID based on usernames (not socket IDs)
    const [user1, user2] = [senderName, recipientName].sort();
    const chatId = `${user1}__${user2}`;

    // Store message in history
    if (!messageHistory.has(chatId)) {
      messageHistory.set(chatId, []);
    }
    messageHistory.get(chatId).push({
      senderId: socket.id,
      senderName: senderName,
      message: message,
      timestamp: timestamp
    });

    console.log(`[MESSAGE] ${senderName} → ${recipientName}: ${message}`);

    // Send message to recipient
    io.to(recipientId).emit('message:receive', {
      senderId: socket.id,
      senderName: senderName,
      message: message,
      timestamp: timestamp
    });

    // Send confirmation to sender
    socket.emit('message:sent', {
      recipientId: recipientId,
      message: message,
      timestamp: timestamp
    });
  });

  // Handle file transfers
  socket.on('file:send', (data) => {
    const { recipientId, fileName, fileType, fileSize, senderName, recipientName, message, fileId } = data;
    
    console.log(`[FILE] ${senderName} → ${recipientName}: ${fileName} (${fileSize} bytes) - Chunk ${data.chunkIndex + 1}/${data.totalChunks || 1}`);

    // Validate recipient exists
    if (!recipientId) {
      console.error('[FILE ERROR] No recipient ID provided');
      return;
    }

    // Store complete files (when not chunked or on last chunk)
    if (!data.isChunked || (data.isChunked && data.chunkIndex === data.totalChunks - 1)) {
      if (!data.data) {
        console.error('[FILE ERROR] No file data provided');
        return;
      }
      
      fileStorage.set(fileId, {
        fileId: fileId,
        fileName: fileName,
        fileType: fileType,
        fileSize: fileSize,
        data: data.data,
        timestamp: new Date().toISOString(),
        senderName: senderName,
        senderSocketId: socket.id
      });
      console.log(`[FILE STORED] ${fileName} (ID: ${fileId}) - Ready for download`);
    }

    // Forward file to recipient
    io.to(recipientId).emit('file:receive', {
      fileId: data.fileId,
      fileName: fileName,
      fileType: fileType,
      fileSize: fileSize,
      isChunked: data.isChunked,
      totalChunks: data.totalChunks,
      chunkIndex: data.chunkIndex,
      data: data.data,
      senderName: senderName,
      message: message || '',
      downloadUrl: `/api/download/${fileId}`
    });

    // Send confirmation to sender (only after file is stored)
    if (!data.isChunked || (data.isChunked && data.chunkIndex === data.totalChunks - 1)) {
      socket.emit('file:sent', {
        fileId: data.fileId,
        fileName: fileName,
        timestamp: new Date().toISOString(),
        downloadUrl: `/api/download/${fileId}`
      });
      console.log(`[FILE CONFIRMED] Sent confirmation to ${senderName}`);
    }
  });

  // Request message history for a chat
  socket.on('chat:history', (data) => {
    const { otherUsername, currentUsername } = data;
    const [user1, user2] = [currentUsername, otherUsername].sort();
    const chatId = `${user1}__${user2}`;

    const history = messageHistory.get(chatId) || [];
    socket.emit('chat:history:response', {
      chatId: chatId,
      messages: history
    });
  });

  // Handle typing indicator
  socket.on('user:typing', (data) => {
    const { recipientId, isTyping } = data;
    const sender = users.get(socket.id);
    
    io.to(recipientId).emit('user:typing:indicator', {
      senderId: socket.id,
      senderName: sender ? sender.username : 'Unknown',
      isTyping: isTyping
    });
  });

  // ==========================================
  // GROUP CHAT EVENT HANDLERS
  // ==========================================

  // Create a new group
  socket.on('group:create', (data) => {
    const { groupName, creatorUsername, initialMembers = [] } = data;
    const groupId = Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    
    // Start with creator as member
    const memberIds = [socket.id];
    const memberNames = [creatorUsername];
    
    // Add initial members selected during group creation
    const memberSockets = [];
    if (initialMembers && initialMembers.length > 0) {
      initialMembers.forEach(member => {
        // Find the socket ID for this user
        for (const [sockId, user] of users) {
          if (user.id === member.id || user.username === member.username) {
            if (!memberIds.includes(sockId)) {
              memberIds.push(sockId);
              memberNames.push(member.username || user.username);
              memberSockets.push(sockId);
            }
            break;
          }
        }
      });
    }
    
    const newGroup = {
      id: groupId,
      name: groupName,
      createdBy: creatorUsername,
      createdAt: new Date().toISOString(),
      members: memberIds,
      memberNames: memberNames
    };
    
    groups.set(groupId, newGroup);
    groupMessages.set(groupId, []);
    
    console.log(`[GROUP CREATED] ${groupName} (ID: ${groupId}) by ${creatorUsername} with ${memberNames.length} members: ${memberNames.join(', ')}`);
    
    // Notify creator with full group info
    socket.emit('group:created', {
      groupId: groupId,
      group: newGroup
    });
    
    // Notify other initial members
    memberSockets.forEach(memberId => {
      const memberSocket = Array.from(io.sockets.sockets.values()).find(s => s.id === memberId);
      if (memberSocket) {
        memberSocket.emit('group:member:invited', {
          groupId: groupId,
          groupName: groupName,
          invitedBy: creatorUsername
        });
      }
    });
    
    // Broadcast updated groups list to all users
    broadcastGroupsList();
  });

  // Join a group
  socket.on('group:join', (data) => {
    const { groupId } = data;
    const user = users.get(socket.id);
    
    if (!user) {
      socket.emit('error', { message: 'User not found' });
      return;
    }
    
    const group = groups.get(groupId);
    if (!group) {
      socket.emit('error', { message: 'Group not found' });
      return;
    }
    
    // Check if already a member
    if (group.members.includes(socket.id)) {
      socket.emit('error', { message: 'Already a member of this group' });
      return;
    }
    
    // Add member to group
    group.members.push(socket.id);
    group.memberNames.push(user.username);
    
    console.log(`[GROUP JOINED] ${user.username} joined ${group.name}`);
    
    // Notify user
    socket.emit('group:joined', {
      groupId: groupId,
      group: group
    });
    
    // Notify all group members
    group.members.forEach(memberId => {
      io.to(memberId).emit('group:member:joined', {
        groupId: groupId,
        username: user.username,
        groupName: group.name
      });
    });
    
    // Broadcast updated groups list
    broadcastGroupsList();
  });

  // Leave a group
  socket.on('group:leave', (data) => {
    const { groupId } = data;
    const user = users.get(socket.id);
    
    if (!user) return;
    
    const group = groups.get(groupId);
    if (!group) return;
    
    const memberIndex = group.members.indexOf(socket.id);
    if (memberIndex === -1) return;
    
    group.members.splice(memberIndex, 1);
    group.memberNames.splice(memberIndex, 1);
    
    console.log(`[GROUP LEFT] ${user.username} left ${group.name}`);
    
    // Notify user
    socket.emit('group:left', { groupId: groupId });
    
    // Notify remaining members
    group.members.forEach(memberId => {
      io.to(memberId).emit('group:member:left', {
        groupId: groupId,
        username: user.username,
        groupName: group.name,
        remainingMembers: group.memberNames
      });
    });
    
    // Delete group if no members left
    if (group.members.length === 0) {
      groups.delete(groupId);
      groupMessages.delete(groupId);
      console.log(`[GROUP DELETED] ${group.name} (no members)`);
    }
    
    // Broadcast updated groups list
    broadcastGroupsList();
  });

  // Send message to group
  socket.on('group:message', (data) => {
    const { groupId, message } = data;
    const user = users.get(socket.id);
    
    if (!user) return;
    
    const group = groups.get(groupId);
    if (!group) {
      socket.emit('error', { message: 'Group not found' });
      return;
    }
    
    if (!group.members.includes(socket.id)) {
      socket.emit('error', { message: 'Not a member of this group' });
      return;
    }
    
    const timestamp = new Date().toISOString();
    const groupMsg = {
      senderName: user.username,
      message: message,
      timestamp: timestamp
    };
    
    // Store message
    if (!groupMessages.has(groupId)) {
      groupMessages.set(groupId, []);
    }
    groupMessages.get(groupId).push(groupMsg);
    
    console.log(`[GROUP MESSAGE] ${group.name}: ${user.username}: ${message}`);
    
    // Broadcast to all group members
    group.members.forEach(memberId => {
      io.to(memberId).emit('group:message:received', {
        groupId: groupId,
        groupName: group.name,
        senderName: user.username,
        message: message,
        timestamp: timestamp
      });
    });
  });

  // Get group history
  socket.on('group:history', (data) => {
    const { groupId } = data;
    const group = groups.get(groupId);
    
    if (!group || !group.members.includes(socket.id)) {
      socket.emit('error', { message: 'Access denied' });
      return;
    }
    
    const messages = groupMessages.get(groupId) || [];
    socket.emit('group:history:response', {
      groupId: groupId,
      groupName: group.name,
      messages: messages,
      members: group.memberNames
    });
  });

  // ==========================================
  // WebRTC VOICE CALLING EVENT HANDLERS
  // ==========================================

  // User initiates a call
  socket.on('call:initiate', (data) => {
    const { recipientId, recipientName } = data;
    const caller = users.get(socket.id);

    if (!caller) {
      socket.emit('error', { message: 'User not found' });
      return;
    }

    console.log(`[CALL INITIATED] ${caller.username} → ${recipientName} (${recipientId})`);

    // Send incoming call notification to recipient
    io.to(recipientId).emit('call:incoming', {
      from: socket.id,
      fromName: caller.username,
      fromId: socket.id,
      timestamp: new Date().toISOString()
    });

    // Send acknowledgment to caller
    socket.emit('call:initiated', {
      recipientId: recipientId,
      recipientName: recipientName
    });
  });

  // User accepts the call
  socket.on('call:accepted', (data) => {
    const { to } = data;
    console.log(`[CALL ACCEPTED] ${socket.id} accepted call from ${to}`);

    io.to(to).emit('call:accepted', {
      from: socket.id
    });
  });

  // WebRTC Offer
  socket.on('call:offer', (data) => {
    const { to, offer } = data;
    const caller = users.get(socket.id);

    if (!caller) {
      socket.emit('error', { message: 'User not found' });
      return;
    }

    console.log(`[CALL OFFER] ${caller.username} → ${to}`);

    io.to(to).emit('call:offer', {
      from: socket.id,
      offer: offer
    });
  });

  // WebRTC Answer
  socket.on('call:answer', (data) => {
    const { to, answer } = data;
    const answerer = users.get(socket.id);

    if (!answerer) {
      socket.emit('error', { message: 'User not found' });
      return;
    }

    console.log(`[CALL ANSWER] ${answerer.username} → ${to}`);

    io.to(to).emit('call:answer', {
      from: socket.id,
      answer: answer
    });
  });

  // ICE Candidate
  socket.on('call:ice-candidate', (data) => {
    const { to, candidate } = data;

    io.to(to).emit('call:ice-candidate', {
      from: socket.id,
      candidate: candidate
    });
  });

  // Call Rejected
  socket.on('call:rejected', (data) => {
    const { to } = data;
    const rejecter = users.get(socket.id);

    console.log(`[CALL REJECTED] ${rejecter?.username || socket.id} rejected call from ${to}`);

    io.to(to).emit('call:rejected', {
      from: socket.id,
      reason: data.reason || 'User declined the call'
    });
  });

  // Call Ended
  socket.on('call:end', (data) => {
    const { to } = data;
    const ender = users.get(socket.id);

    console.log(`[CALL ENDED] ${ender?.username || socket.id} ended call with ${to}`);

    io.to(to).emit('call:ended', {
      from: socket.id
    });
  });

  // Handle user disconnect
  socket.on('disconnect', () => {
    const user = users.get(socket.id);
    if (user) {
      console.log(`[USER DISCONNECTED] ${user.username} (${socket.id})`);
      users.delete(socket.id);

      // Notify all other users that this user is offline (for calls)
      io.emit('call:user-offline', {
        userId: socket.id,
        username: user.username
      });
    }

    // Broadcast updated user list
    broadcastUserList();
  });

  // Handle custom disconnect
  socket.on('user:leave', () => {
    const user = users.get(socket.id);
    if (user) {
      console.log(`[USER LEFT] ${user.username} (${socket.id})`);
      users.delete(socket.id);
    }
    broadcastUserList();
  });
});

// Function to broadcast user list to all connected users
function broadcastUserList() {
  const userList = Array.from(users.values()).map(user => ({
    id: user.id,
    username: user.username
  }));

  io.emit('users:list', {
    users: userList,
    totalUsers: userList.length
  });
}

function broadcastGroupsList() {
  const groupList = Array.from(groups.values()).map(group => ({
    id: group.id,
    name: group.name,
    createdBy: group.createdBy,
    memberCount: group.members.length,
    memberNames: group.memberNames
  }));

  io.emit('groups:list', {
    groups: groupList,
    totalGroups: groupList.length
  });
}

// Start server
server.listen(PORT, '0.0.0.0', () => {
  const allIps = getAllNetworkInterfaces();
  const protocol = fs.existsSync(keyPath) && fs.existsSync(certPath) ? 'https' : 'http';
  const securityNote = protocol === 'https' 
    ? '🔒 HTTPS (secure - WebRTC voice calls enabled)' 
    : '⚠️  HTTP (WebRTC may not work on non-localhost)';
  
  console.log(`\n╔══════════════════════════════════════════════════════╗`);
  console.log(`║  🚀 OFLCHV1 SERVER STARTED                           ║`);
  console.log(`╚══════════════════════════════════════════════════════╝`);
  console.log(`\n📱 Access the chat app from ANY device on the network:`);
  console.log(`\n🔗 PRIMARY URL (Try this first):`);
  console.log(`   ${protocol}://${LOCAL_IP}:${PORT}`);
  
  if (allIps.length > 1) {
    console.log(`\n🔄 ALTERNATIVE URLs (If above doesn't work, try these):`);
    allIps.forEach((ip, index) => {
      if (ip.address !== LOCAL_IP) {
        console.log(`   ${protocol}://${ip.address}:${PORT}  (${ip.interface})`);
      }
    });
  }
  
  console.log(`\n💻 Local Access:`);
  console.log(`   http://localhost:${PORT}`);
  
  console.log(`\n🔐 Security Status:`);
  console.log(`   ${securityNote}`);
  
  console.log(`\n📡 Server Binding:`);
  console.log(`   Listening on 0.0.0.0:${PORT}`);
  console.log(`   (Accessible from any device on your network)`);
  
  console.log(`\n🎯 NETWORK SETUP PAGE:`);
  console.log(`   Visit ${protocol}://${LOCAL_IP}:${PORT}/setup`);
  console.log(`   Shows all IPs and connection instructions`);
  
  console.log(`\n⚠️  MULTI-NETWORK SETUP DETECTED!`);
  console.log(`   Your device is connected to multiple networks.`);
  console.log(`   If one URL doesn't work, try the alternatives above.`);
  
  console.log(`\n🛠️  TROUBLESHOOTING:`);
  console.log(`   - If others can't connect, check your firewall`);
  console.log(`   - Make sure port ${PORT} is open/not blocked`);
  console.log(`   - Try different IP addresses from the list above`);
  console.log(`   - Visit the setup page for more help\n`);
});

// Handle server errors
server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`⚠️  Port ${PORT} is already in use!`);
  } else {
    console.error('Server error:', error);
  }
});
