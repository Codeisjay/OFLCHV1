// ==========================================
// Socket.IO Connection & Global Variables
// ==========================================

// Determine the correct server URL for LAN connectivity
function getServerUrl() {
  const protocol = window.location.protocol;
  const hostname = window.location.hostname;
  const port = window.location.port || (protocol === 'https:' ? 443 : 80);
  
  // If accessing via localhost/127.0.0.1, try to use the server's actual IP
  if (hostname === 'localhost' || hostname === '127.0.0.1') {
    // This will be used in Electron app - fetch server IP from API endpoint
    return undefined; // Let Socket.IO use default
  }
  
  // If accessing via IP address, use that same IP
  return `${protocol}//${hostname}:${port}`;
}

const socket = io(getServerUrl(), {
  reconnection: true,
  reconnectionDelay: 1000,
  reconnectionDelayMax: 5000,
  reconnectionAttempts: Infinity,
  forceNew: false
});

let currentUser = null;
let selectedUserId = null;
let selectedUsername = null;
let users = [];
let messageHistories = {}; // Store messages by chatId
let isTyping = false;
let typingTimeout;
let isConnected = false;

// Group Chat Variables
let groups = [];
let selectedGroupId = null;
let selectedGroupName = null;
let groupMessages = {}; // Store messages by groupId
let currentChatType = 'user'; // 'user' or 'group'
let selectedGroupMembers = []; // Track selected members for group creation

// File Transfer Variables
let selectedFile = null;
let fileTransfers = {}; // Store ongoing file transfers
const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB
const CHUNK_SIZE = 256 * 1024; // 256KB chunks

// ==========================================
// BROWSER DETECTION & WEBRTC COMPATIBILITY
// ==========================================

const BrowserDetection = {
  isSafari: () => /Safari/.test(navigator.userAgent) && !/Chrome/.test(navigator.userAgent),
  isChrome: () => /Chrome/.test(navigator.userAgent),
  isFirefox: () => /Firefox/.test(navigator.userAgent),
  isEdge: () => /Edg/.test(navigator.userAgent),
  isElectron: () => typeof process !== 'undefined' && process.versions && process.versions.electron,
  
  getBrowserName: () => {
    if (BrowserDetection.isElectron()) return 'Electron';
    if (BrowserDetection.isSafari()) return 'Safari';
    if (BrowserDetection.isChrome()) return 'Chrome';
    if (BrowserDetection.isFirefox()) return 'Firefox';
    if (BrowserDetection.isEdge()) return 'Edge';
    return 'Unknown';
  },
  
  hasWebRTCSupport: () => {
    // Check for RTCPeerConnection (standard or webkit-prefixed)
    const hasRTC = typeof RTCPeerConnection !== 'undefined' || 
                   typeof webkitRTCPeerConnection !== 'undefined';
    
    // Check for mediaDevices.getUserMedia
    const hasMedia = navigator.mediaDevices && 
                     typeof navigator.mediaDevices.getUserMedia === 'function';
    
    return hasRTC && hasMedia;
  },
  
  getWebRTCCapabilities: () => {
    const isSecure = window.location.protocol === 'https:' || 
                    window.location.hostname === 'localhost' || 
                    window.location.hostname === '127.0.0.1';
    
    return {
      hasRTCPeerConnection: typeof RTCPeerConnection !== 'undefined' || typeof webkitRTCPeerConnection !== 'undefined',
      hasMediaDevices: navigator.mediaDevices !== undefined,
      hasGetUserMedia: navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function',
      browserName: BrowserDetection.getBrowserName(),
      isSafari: BrowserDetection.isSafari(),
      isElectron: BrowserDetection.isElectron(),
      connectionProtocol: window.location.protocol,
      hostname: window.location.hostname,
      isSecureContext: isSecure,
      fullUrl: window.location.href,
    };
  }
};

// Log comprehensive debug info on startup
console.group('%c🚀 WebRTC Voice Chat App - Startup Debug Info', 'color: #00ff00; font-weight: bold; font-size: 14px');
console.log('%c📱 Browser Information:', 'color: #00ff00; font-weight: bold');
console.log(`  • Browser: ${BrowserDetection.getBrowserName()}`);
console.log(`  • User Agent: ${navigator.userAgent}`);

const caps = BrowserDetection.getWebRTCCapabilities();
console.log('%c🔐 Connection & Security:', 'color: #00ff00; font-weight: bold');
console.log(`  • URL: ${caps.fullUrl}`);
console.log(`  • Protocol: ${caps.connectionProtocol}`);
console.log(`  • Hostname: ${caps.hostname}`);
console.log(`  • Secure Context: ${caps.isSecureContext ? '✅ YES' : '❌ NO'}`);

console.log('%c✨ WebRTC Capabilities:', 'color: #00ff00; font-weight: bold');
console.log(`  • RTCPeerConnection: ${caps.hasRTCPeerConnection ? '✅' : '❌'}`);
console.log(`  • MediaDevices API: ${caps.hasMediaDevices ? '✅' : '❌'}`);
console.log(`  • getUserMedia: ${caps.hasGetUserMedia ? '✅' : '❌'}`);
console.log(`  • Overall WebRTC Support: ${BrowserDetection.hasWebRTCSupport() ? '✅ ENABLED' : '❌ NOT AVAILABLE'}`);

if (!BrowserDetection.hasWebRTCSupport()) {
  console.warn('%c⚠️  WebRTC NOT FULLY SUPPORTED', 'color: #ff6600; font-weight: bold');
  if (!caps.isSecureContext) {
    console.warn('  → Voice calling requires HTTPS. Try: https://<local-ip>:3000');
  }
}

console.groupEnd();

// ==========================================
// LOCAL STORAGE HELPERS
// ==========================================

function saveMessagesToStorage() {
  localStorage.setItem('chatMessages', JSON.stringify(messageHistories));
}

function loadMessagesFromStorage() {
  const stored = localStorage.getItem('chatMessages');
  return stored ? JSON.parse(stored) : {};
}

function saveCurrentUser(user) {
  if (user) {
    localStorage.setItem('currentUser', JSON.stringify(user));
  }
}

function loadCurrentUser() {
  const stored = localStorage.getItem('currentUser');
  return stored ? JSON.parse(stored) : null;
}

// Load messages from localStorage on startup
messageHistories = loadMessagesFromStorage();

// WhatsApp-style Chat Threads Tracking
let chatThreads = {}; // { username: { lastMessage, timestamp, unreadCount, type } }
let notificationAudio = null;

function initNotificationAudio() {
  // Create a simple beep sound using Web Audio API
  try {
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
    notificationAudio = audioContext;
  } catch (e) {
    console.log('Audio context not available');
  }
}

function playNotificationSound() {
  if (!notificationAudio) return;
  try {
    const audioContext = notificationAudio;
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    oscillator.frequency.value = 1000;
    oscillator.type = 'sine';
    
    gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.1);
    
    oscillator.start(audioContext.currentTime);
    oscillator.stop(audioContext.currentTime + 0.1);
  } catch (e) {
    console.log('Could not play notification sound');
  }
}

// ==========================================
// DOM Elements
// ==========================================

const loginScreen = document.getElementById('loginScreen');
const chatScreen = document.getElementById('chatScreen');
const usernameInput = document.getElementById('usernameInput');
const joinButton = document.getElementById('joinButton');
const leaveButton = document.getElementById('leaveButton');
const usersList = document.getElementById('usersList');
const currentUserDisplay = document.getElementById('currentUsername');
const userCount = document.getElementById('userCount');
const messagesContainer = document.getElementById('messagesContainer');
const messageInput = document.getElementById('messageInput');
const sendButton = document.getElementById('sendButton');
const selectedUsernameDisplay = document.getElementById('selectedUsername');
const typingIndicator = document.getElementById('typingIndicator');
const noChatSelected = document.getElementById('noChatSelected');
const chatContent = document.getElementById('chatContent');
const chatHeader = document.querySelector('.chat-header');
const currentUserAvatar = document.getElementById('currentUserAvatar');
const selectedUserAvatar = document.getElementById('selectedUserAvatar');
const userSearchInput = document.getElementById('userSearchInput');
const fileInput = document.getElementById('fileInput');
const fileButton = document.getElementById('fileButton');
const filePreview = document.getElementById('filePreview');
const uploadProgress = document.getElementById('uploadProgress');

// Group Chat DOM Elements
const groupsList = document.getElementById('groupsList');
const groupCount = document.getElementById('groupCount');
const groupInfoBtn = document.getElementById('groupInfoBtn');
const usersTab = document.getElementById('usersTab');
const groupsTab = document.getElementById('groupsTab');
const createGroupModal = document.getElementById('createGroupModal');
const groupNameInput = document.getElementById('groupNameInput');
const groupInfoModal = document.getElementById('groupInfoModal');
const gameModal = document.getElementById('gameModal');
const gamesMenuModal = document.getElementById('gamesMenuModal');
const platformerModal = document.getElementById('platformerModal');
const snakeModal = document.getElementById('snakeModal');
const chessModal = document.getElementById('chessModal');
// Game variables
let gameActive = false;
let gameInstance = null;
let platformerGameInstance = null;
let snakeGameInstance = null;
let chessGameInstance = null;

// ==========================================
// HELPER FUNCTIONS - AVATARS & COLORS
// ==========================================

function getInitial(username) {
  return username ? username.charAt(0).toUpperCase() : '?';
}

function getAvatarColor(username) {
  const colors = ['#007bff', '#17a2b8', '#28a745', '#ffc107', '#dc3545', '#6f42c1', '#e83e8c', '#fd7e14'];
  const hash = username.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
  return colors[hash % colors.length];
}

function setAvatarStyle(element, username) {
  if (!element) return;
  const color = getAvatarColor(username);
  const initial = getInitial(username);
  element.textContent = initial;
  element.style.background = `linear-gradient(135deg, ${color} 0%, ${adjustColor(color, -20)} 100%)`;
}

function adjustColor(color, percent) {
  const num = parseInt(color.replace('#', ''), 16);
  const R = Math.max(0, Math.min(255, (num >> 16) + Math.round(2.55 * percent)));
  const G = Math.max(0, Math.min(255, (num >> 8 & 0x00FF) + Math.round(2.55 * percent)));
  const B = Math.max(0, Math.min(255, (num & 0x0000FF) + Math.round(2.55 * percent)));
  return '#' + [R, G, B].map(x => x.toString(16).padStart(2, '0')).join('');
}

// ==========================================
// EVENT LISTENERS - LOGIN
// ==========================================

joinButton.addEventListener('click', joinChat);
usernameInput.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') joinChat();
});

leaveButton.addEventListener('click', leaveChat);

// User search event listener
if (userSearchInput) {
  userSearchInput.addEventListener('input', (e) => {
    const searchTerm = e.target.value.toLowerCase();
    const filteredUsers = users.filter(user => 
      user.username.toLowerCase().includes(searchTerm)
    );
    updateUsersList(filteredUsers);
  });
}

// ==========================================
// EVENT LISTENERS - MESSAGING
// ==========================================

sendButton.addEventListener('click', sendMessage);
messageInput.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') {
    sendMessage();
  }
});

messageInput.addEventListener('input', () => {
  if (selectedUserId && !isTyping) {
    isTyping = true;
    socket.emit('user:typing', { recipientId: selectedUserId, isTyping: true });
  }

  clearTimeout(typingTimeout);
  typingTimeout = setTimeout(() => {
    if (selectedUserId) {
      isTyping = false;
      socket.emit('user:typing', { recipientId: selectedUserId, isTyping: false });
    }
  }, 1000);
});

// ==========================================
// EVENT LISTENERS - FILE TRANSFER
// ==========================================

fileButton.addEventListener('click', () => {
  console.log('File button clicked, opening file dialog...');
  fileInput.click();
});

fileInput.addEventListener('change', (e) => {
  console.log('File selected:', e.target.files);
  const files = e.target.files;
  if (files.length === 0) {
    console.log('No files selected');
    return;
  }

  const file = files[0];
  console.log('Processing file:', file.name, file.size, file.type);

  // Validate file size
  if (file.size > MAX_FILE_SIZE) {
    alert(`File too large! Maximum size: ${Math.round(MAX_FILE_SIZE / 1024 / 1024)}MB`);
    fileInput.value = '';
    return;
  }

  selectedFile = file;
  console.log('File selected successfully:', file.name);
  displayFilePreview(file);
});

function displayFilePreview(file) {
  filePreview.innerHTML = `
    <div class="file-preview-item">
      <div class="file-preview-content">
        <div class="file-preview-icon">${getFileIcon(file.type)}</div>
        <div class="file-preview-info">
          <div class="file-preview-name">${file.name}</div>
          <div class="file-preview-size">${formatFileSize(file.size)}</div>
          ${file.type.startsWith('image/') ? `<img src="${URL.createObjectURL(file)}" class="file-preview-thumbnail" />` : ''}
        </div>
      </div>
      <button class="file-preview-remove" type="button">✕</button>
    </div>
  `;
  filePreview.classList.add('active');
  
  // Add event listener to remove button
  const removeBtn = filePreview.querySelector('.file-preview-remove');
  if (removeBtn) {
    removeBtn.addEventListener('click', clearFilePreview);
  }
}

function clearFilePreview() {
  selectedFile = null;
  fileInput.value = '';
  filePreview.innerHTML = '';
  filePreview.classList.remove('active');
}

function getFileIcon(mimeType) {
  if (mimeType.startsWith('image/')) return '🖼️';
  if (mimeType.startsWith('video/')) return '🎬';
  if (mimeType.startsWith('audio/')) return '🎵';
  if (mimeType === 'application/pdf') return '📄';
  if (mimeType.includes('word') || mimeType.includes('document')) return '📝';
  if (mimeType.includes('sheet') || mimeType.includes('excel')) return '📊';
  return '📎';
}

function formatFileSize(bytes) {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
}

// ==========================================
// JOIN CHAT FUNCTION
// ==========================================

function joinChat() {
  const username = usernameInput.value.trim();

  if (!username) {
    alert('Please enter a username');
    return;
  }

  // Emit user:join event
  socket.emit('user:join', { username: username });
}

// ==========================================
// LEAVE CHAT FUNCTION
// ==========================================

function leaveChat() {
  if (confirm('Are you sure you want to leave the chat?')) {
    socket.emit('user:leave');
    
    // Clear session but preserve message history
    saveMessagesToStorage(); // Save any pending messages
    localStorage.removeItem('currentUser'); // Clear the current user (allows fresh login)
    
    currentUser = null;
    selectedUserId = null;
    selectedUsername = null;
    users = [];
    
    loginScreen.classList.add('active');
    chatScreen.classList.remove('active');
    usernameInput.value = '';
    usernameInput.focus();
  }
}

// ==========================================
// SEND MESSAGE FUNCTION
// ==========================================

function sendMessage() {
  const message = messageInput.value.trim();
  const hasFile = selectedFile !== null;

  if (!message && !hasFile) {
    return;
  }

  // Check for group or user chat
  if (currentChatType === 'group') {
    if (!selectedGroupId) {
      return;
    }
  } else {
    if (!selectedUserId) {
      return;
    }
  }

  const timestamp = new Date();
  const timeString = timestamp.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });

  // Handle file sending
  if (hasFile && selectedFile) {
    sendFile(selectedFile, message, timestamp, timeString);
    clearFilePreview();
    messageInput.value = '';
    messageInput.focus();
    return;
  }

  // Handle text message sending
  if (message) {
    if (currentChatType === 'group') {
      // Send group message
      socket.emit('group:message', {
        groupId: selectedGroupId,
        message: message,
        senderName: currentUser.username
      });

      // Add to local group messages
      if (!groupMessages[selectedGroupId]) {
        groupMessages[selectedGroupId] = [];
      }

      groupMessages[selectedGroupId].push({
        senderName: currentUser.username,
        message: message,
        timestamp: timestamp.toISOString()
      });

      // Display message
      displayMessage(message, currentUser.username, 'sent', timeString);
    } else {
      // Send 1-to-1 message
      socket.emit('message:send', {
        recipientId: selectedUserId,
        recipientName: selectedUsername,
        message: message,
        senderName: currentUser.username
      });

      // Add message to local history (using usernames instead of socket IDs)
      const [user1, user2] = [currentUser.username, selectedUsername].sort();
      const chatId = `${user1}__${user2}`;

      if (!messageHistories[chatId]) {
        messageHistories[chatId] = [];
      }

      messageHistories[chatId].push({
        senderId: currentUser.id,
        senderName: currentUser.username,
        message: message,
        timestamp: timestamp.toISOString(),
        timeString: timeString
      });

      // Update chat thread with last message
      if (!chatThreads[selectedUsername]) {
        chatThreads[selectedUsername] = {
          lastMessage: message,
          timestamp: timestamp.toISOString(),
          unreadCount: 0,
          type: 'message'
        };
      } else {
        chatThreads[selectedUsername].lastMessage = message;
        chatThreads[selectedUsername].timestamp = timestamp.toISOString();
      }

      // Save to localStorage
      saveMessagesToStorage();

      // Update users list to show new message preview
      updateUsersList(users);

      // Display message
      displayMessage(message, currentUser.username, 'sent', timeString);
    }
  }

  // Clear input
  messageInput.value = '';
  messageInput.focus();


  // Scroll to show the message
  scrollToBottom();

  // Reset typing indicator
  isTyping = false;
  socket.emit('user:typing', { recipientId: selectedUserId, isTyping: false });
}

// ==========================================
// HELPER FUNCTION - CONVERT TO BASE64 SAFELY
// ==========================================

function arrayBufferToBase64(buffer) {
  // For large arrays, we need to process in chunks to avoid stack overflow
  const bytes = new Uint8Array(buffer);
  const chunkSize = 65536; // 64KB chunks
  let binaryString = '';
  
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binaryString += String.fromCharCode.apply(null, chunk);
  }
  
  return btoa(binaryString);
}

// ==========================================
// SEND FILE FUNCTION
// ==========================================

function sendFile(file, message, timestamp, timeString) {
  console.log('sendFile called with:', file.name, file.size);
  const reader = new FileReader();
  const fileId = Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  console.log('Generated fileId:', fileId);
  
  reader.onerror = function(error) {
    console.error('FileReader error:', error);
    alert('Error reading file: ' + error);
  };
  
  reader.onload = function(e) {
    console.log('File read successfully, size:', e.target.result.byteLength);
    const fileData = e.target.result;
    
    // Show progress
    uploadProgress.innerHTML = `
      <div class="progress-bar-container">
        <div class="progress-bar" id="progressBar"></div>
      </div>
      <div class="progress-text" id="progressText">Sending file... 0%</div>
    `;
    uploadProgress.classList.add('active');
    
    // For files smaller than 5MB, send in one chunk
    if (file.size < 5 * 1024 * 1024) {
      console.log('File < 5MB, sending as single chunk');
      const base64 = arrayBufferToBase64(fileData);
      console.log('Base64 string created, length:', base64.length);
      
      socket.emit('file:send', {
        recipientId: selectedUserId,
        recipientName: selectedUsername,
        fileId: fileId,
        fileName: file.name,
        fileType: file.type,
        fileSize: file.size,
        isChunked: false,
        totalChunks: 0,
        chunkIndex: 0,
        data: base64,
        message: message,
        senderName: currentUser.username
      });
      console.log('File sent via socket:', file.name);
      
      updateProgress(100);
    } else {
      // For larger files, split into chunks
      console.log('File >= 5MB, splitting into chunks');
      const chunks = Math.ceil(file.size / CHUNK_SIZE);
      let currentChunk = 0;
      console.log('Total chunks:', chunks);
      
      function sendNextChunk() {
        if (currentChunk < chunks) {
          const start = currentChunk * CHUNK_SIZE;
          const end = Math.min(start + CHUNK_SIZE, file.size);
          const chunk = fileData.slice(start, end);
          const base64 = arrayBufferToBase64(chunk);
          
          console.log('Sending chunk', currentChunk + 1, 'of', chunks);
          socket.emit('file:send', {
            recipientId: selectedUserId,
            recipientName: selectedUsername,
            fileId: fileId,
            fileName: file.name,
            fileType: file.type,
            fileSize: file.size,
            isChunked: true,
            totalChunks: chunks,
            chunkIndex: currentChunk,
            data: base64,
            message: currentChunk === 0 ? message : '',
            senderName: currentUser.username
          });
          
          const progress = Math.round((currentChunk + 1) / chunks * 100);
          updateProgress(progress);
          currentChunk++;
          
          // Small delay between chunks to prevent overwhelming the connection
          setTimeout(sendNextChunk, 50);
        } else {
          setTimeout(() => {
            uploadProgress.classList.remove('active');
          }, 1000);
        }
      }
      
      sendNextChunk();
    }
    
    // Display file in UI with download URL
    const downloadUrl = `/api/download/${fileId}`;
    displayFileMessage(file, message, currentUser.username, 'sent', timeString, downloadUrl);
    
    // Add to message history
    const [user1, user2] = [currentUser.username, selectedUsername].sort();
    const chatId = `${user1}__${user2}`;
    
    if (!messageHistories[chatId]) {
      messageHistories[chatId] = [];
    }
    
    messageHistories[chatId].push({
      senderId: currentUser.id,
      senderName: currentUser.username,
      fileName: file.name,
      fileType: file.type,
      fileSize: file.size,
      message: message,
      timestamp: timestamp.toISOString(),
      timeString: timeString,
      isFile: true,
      fileId: fileId,
      downloadUrl: downloadUrl
    });
    
    saveMessagesToStorage();
  };
  
  reader.readAsArrayBuffer(file);
}

function updateProgress(percent) {
  const progressBar = document.getElementById('progressBar');
  const progressText = document.getElementById('progressText');
  if (progressBar) progressBar.style.width = percent + '%';
  if (progressText) progressText.textContent = `Sending file... ${percent}%`;
}

// ==========================================
// SELECT USER FUNCTION
// ==========================================

function selectUser(userId) {
  selectedUserId = userId;
  selectedGroupId = null;
  const user = users.find(u => u.id === userId);

  if (!user) {
    return;
  }

  selectedUsername = user.username;
  currentChatType = 'user'; // Set chat type to user

  // Reset unread count for this user
  if (chatThreads[user.username]) {
    chatThreads[user.username].unreadCount = 0;
  }

  // Update UI - highlight selected user
  document.querySelectorAll('.user-item').forEach(item => {
    item.classList.remove('active');
  });
  event.target.closest('.user-item').classList.add('active');

  // Show chat panel
  noChatSelected.classList.add('hidden');
  chatContent.classList.remove('hidden');

  // Update selected user info
  selectedUsernameDisplay.textContent = user.username;
  setAvatarStyle(selectedUserAvatar, user.username);
  
  // Hide group info button for private chats
  if (groupInfoBtn) {
    groupInfoBtn.style.display = 'none';
  }

  // Clear messages container
  messagesContainer.innerHTML = '';

  // Load message history (using usernames now)
  const [user1, user2] = [currentUser.username, user.username].sort();
  const chatId = `${user1}__${user2}`;

  if (messageHistories[chatId]) {
    messageHistories[chatId].forEach(msg => {
      const timeString = new Date(msg.timestamp).toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      });
      
      // Handle both text messages and file messages
      if (msg.isFile) {
        const fileBlob = new Blob([], { type: msg.fileType });
        const fileObj = new File([fileBlob], msg.fileName, { type: msg.fileType });
        displayFileMessage(fileObj, msg.message, msg.senderName, msg.senderId === currentUser.id ? 'sent' : 'received', timeString, msg.downloadUrl);
      } else {
        displayMessage(msg.message, msg.senderName, msg.senderId === currentUser.id ? 'sent' : 'received', timeString);
      }
    });
  }

  // Request chat history from server (for persistence across reconnections)
  socket.emit('chat:history', {
    currentUsername: currentUser.username,
    otherUsername: user.username
  });

  // Update users list to reflect unread count reset
  updateUsersList(users);

  // Enable message input, send button, and file button
  messageInput.disabled = false;
  sendButton.disabled = false;
  fileButton.disabled = false;
  messageInput.focus();

  // Scroll to bottom
  scrollToBottom();
}

// ==========================================
// DISPLAY MESSAGE FUNCTION
// ==========================================

function displayMessage(message, senderName, type, timeString = '') {
  const messageDiv = document.createElement('div');
  messageDiv.classList.add('message', type);

  // Get current time if not provided
  if (!timeString) {
    const now = new Date();
    timeString = now.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  }

  let bubbleHTML = `
    <div class="message-bubble">
      ${type === 'received' ? `<div class="message-sender">${senderName}</div>` : ''}
      <div class="message-text">${escapeHtml(message)}</div>
      <div class="message-time">${timeString}</div>
    </div>
  `;

  messageDiv.innerHTML = bubbleHTML;
  messagesContainer.appendChild(messageDiv);

  // Auto-scroll to bottom
  scrollToBottom();
}

// ==========================================
// DISPLAY FILE MESSAGE
// ==========================================

function displayFileMessage(file, message, senderName, type, timeString = '', downloadUrl = null) {
  const messageDiv = document.createElement('div');
  messageDiv.classList.add('message', type);

  // Get current time if not provided
  if (!timeString) {
    const now = new Date();
    timeString = now.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  }

  const isImage = file.type.startsWith('image/');
  const fileIcon = getFileIcon(file.type);
  const downloadButtonHTML = downloadUrl ? `<button class="message-file-download" title="Download file" data-download-url="${downloadUrl}" data-file-name="${file.name}">⬇️</button>` : '<span class="message-file-upload-indicator">⏳</span>';
  
  let bubbleHTML = `
    <div class="message-bubble">
      ${type === 'received' ? `<div class="message-sender">${senderName}</div>` : ''}
      <div class="message-file">
        <div class="message-file-icon">${fileIcon}</div>
        <div class="message-file-info">
          <div class="message-file-name" title="${file.name}">${escapeHtml(file.name)}</div>
          <div class="message-file-size">${formatFileSize(file.size)}</div>
        </div>
        ${downloadButtonHTML}
      </div>
      ${isImage ? `<img src="${URL.createObjectURL(file)}" class="message-file-image" onclick="openImageModal(event)" />` : ''}
      ${message ? `<div class="message-text">${escapeHtml(message)}</div>` : ''}
      <div class="message-time">${timeString}</div>
    </div>
  `;

  messageDiv.innerHTML = bubbleHTML;
  
  // Add download event listener
  const downloadBtn = messageDiv.querySelector('.message-file-download');
  if (downloadBtn && downloadUrl) {
    downloadBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const url = downloadBtn.getAttribute('data-download-url');
      const name = downloadBtn.getAttribute('data-file-name');
      downloadFile(url, name);
    });
  }
  
  messagesContainer.appendChild(messageDiv);

  // Auto-scroll to bottom
  scrollToBottom();
}

function downloadFile(url, fileName) {
  console.log('Downloading file:', fileName, 'from URL:', url);
  
  if (!url) {
    alert('Download URL not available. File may still be uploading.');
    return;
  }

  // Create a temporary anchor element to trigger download
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.style.display = 'none';
  document.body.appendChild(link);
  
  try {
    link.click();
    console.log('Download initiated for:', fileName);
  } catch (error) {
    console.error('Error triggering download:', error);
    alert('Error downloading file: ' + error.message);
  }
  
  // Clean up
  setTimeout(() => {
    document.body.removeChild(link);
  }, 100);
}

function handleFileClick(event) {
  event.stopPropagation();
  const fileElement = event.currentTarget;
  const fileName = fileElement.querySelector('.message-file-name').textContent;
  const fileSize = fileElement.querySelector('.message-file-size').textContent;
  const downloadBtn = fileElement.querySelector('.message-file-download');
  
  if (downloadBtn && downloadBtn.dataset.downloadUrl) {
    // Download button exists, user can click it
    alert(`File: ${fileName}\nSize: ${fileSize}\n\nClick the ⬇️ button to download!`);
  } else {
    alert(`File: ${fileName}\nSize: ${fileSize}`);
  }
}

function openImageModal(event) {
  event.stopPropagation();
  const img = event.currentTarget;
  const modal = document.createElement('div');
  modal.className = 'image-modal active';
  modal.innerHTML = `
    <div class="image-modal-content">
      <img src="${img.src}" class="image-modal-image" />
      <button class="image-modal-close" onclick="this.parentElement.parentElement.remove()">✕</button>
    </div>
  `;
  document.body.appendChild(modal);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.remove();
  });
}

// ==========================================
// SCROLL TO BOTTOM FUNCTION
// ==========================================

function scrollToBottom() {
  setTimeout(() => {
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
  }, 0);
}

// ==========================================
// UPDATE USERS LIST
// ==========================================

function updateUsersList(userList) {
  // Ensure we have currentUser before filtering
  if (!currentUser || !currentUser.id) {
    console.warn('[USERS] currentUser not initialized yet:', currentUser);
    usersList.innerHTML = '<div class="placeholder">Loading users...</div>';
    return;
  }

  users = userList.filter(u => u.id !== currentUser.id); // Filter out self
  userCount.textContent = users.length;

  if (users.length === 0) {
    usersList.innerHTML = '<div class="placeholder">No other users online</div>';
    return;
  }

  // Create conversation list with last message preview
  const conversationHTML = users
    .map(user => {
      if (!user || !user.id) {
        console.warn('[USERS] Invalid user object:', user);
        return '';
      }

      const chatThread = chatThreads[user.username] || {};
      const lastMsg = chatThread.lastMessage || 'No messages yet';
      const timestamp = chatThread.timestamp ? formatChatTime(new Date(chatThread.timestamp)) : '';
      const unreadCount = chatThread.unreadCount || 0;
      const unreadBadge = unreadCount > 0 ? `<span class="unread-badge">${unreadCount}</span>` : '';
      
      // Truncate message preview
      const messagePreview = lastMsg.length > 35 ? lastMsg.substring(0, 35) + '...' : lastMsg;
      
      // Add call button
      const callButton = voiceCallManager && !voiceCallManager.isInCall() 
        ? `<button class="btn-call-user" onclick="initiateVoiceCall('${user.id}', '${escapeHtml(user.username).replace(/'/g, "\\'")}', event)" title="Call ${user.username}">📞</button>`
        : '';
      
      return `
    <div class="user-item conversation-item ${selectedUserId === user.id ? 'active' : ''}" onclick="selectUser('${user.id}')">
      <div class="user-item-avatar"></div>
      <div class="conversation-content">
        <div class="conversation-header">
          <div class="user-username">${escapeHtml(user.username)}</div>
          <div class="conversation-time">${timestamp}</div>
        </div>
        <div class="conversation-preview">${escapeHtml(messagePreview)}</div>
      </div>
      ${callButton}
      ${unreadBadge}
      <div class="online-dot"></div>
    </div>
  `;
    })
    .join('');

  usersList.innerHTML = conversationHTML;

  // Apply avatar styles to all user avatars
  users.forEach(user => {
    const userElement = usersList.querySelector(`[onclick="selectUser('${user.id}')"]`);
    if (userElement) {
      const avatarElement = userElement.querySelector('.user-item-avatar');
      setAvatarStyle(avatarElement, user.username);
    }
  });
}

function formatChatTime(date) {
  const now = new Date();
  const diffMs = now - date;
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return 'now';
  if (diffMins < 60) return `${diffMins}m`;
  if (diffHours < 24) return `${diffHours}h`;
  if (diffDays === 1) return 'yesterday';
  if (diffDays < 7) return `${diffDays}d`;
  
  // Format as date
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function showNotification(username, message, type = 'message') {
  // Play sound
  playNotificationSound();

  // Create toast notification
  const toast = document.createElement('div');
  toast.className = 'notification-toast';
  toast.innerHTML = `
    <div class="notification-content">
      <div class="notification-header">
        <strong>${escapeHtml(username)}</strong>
        <span class="notification-close" onclick="this.parentElement.parentElement.remove()">×</span>
      </div>
      <div class="notification-message">${escapeHtml(message)}</div>
    </div>
  `;
  
  document.body.appendChild(toast);

  // Auto-remove after 5 seconds
  setTimeout(() => {
    toast.classList.add('fade-out');
    setTimeout(() => toast.remove(), 300);
  }, 5000);
}


// ==========================================
// ESCAPE HTML FUNCTION (Security)
// ==========================================

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// ==========================================
// GROUP CHAT FUNCTIONS
// ==========================================

function switchTab(tabName) {
  // Hide all tabs
  document.querySelectorAll('.tab-content').forEach(tab => {
    tab.classList.remove('active');
  });
  
  // Remove active class from all tabs
  document.querySelectorAll('.panel-tab').forEach(tab => {
    tab.classList.remove('active');
  });
  
  // Show selected tab and mark as active
  if (tabName === 'users') {
    usersTab.classList.add('active');
    document.getElementById('tabUsers').classList.add('active');
  } else if (tabName === 'groups') {
    groupsTab.classList.add('active');
    document.getElementById('tabGroups').classList.add('active');
  }
}

function openCreateGroupModal() {
  groupNameInput.value = '';
  selectedGroupMembers = [];
  
  // Populate members list
  const membersList = document.getElementById('membersList');
  
  if (users.length === 0) {
    membersList.innerHTML = '<p style="text-align: center; color: var(--text-secondary);">No other users online</p>';
  } else {
    membersList.innerHTML = users.map(user => {
      // Don't include current user
      if (user.id === currentUser.id) return '';
      
      const avatarColor = getAvatarColor(user.username);
      return `
        <label class="member-checkbox">
          <input type="checkbox" class="member-select" value="${user.id}" data-username="${user.username}">
          <div class="member-checkbox-label">
            <div class="member-avatar" style="background: ${avatarColor}">
              ${getInitial(user.username)}
            </div>
            <div class="member-info">
              <div class="member-name">${user.username}</div>
            </div>
          </div>
        </label>
      `;
    }).filter(html => html).join('');
  }
  
  createGroupModal.classList.remove('hidden');
  groupNameInput.focus();
}

function closeCreateGroupModal() {
  createGroupModal.classList.add('hidden');
  selectedGroupMembers = [];
}

function createGroup() {
  const groupName = groupNameInput.value.trim();
  
  if (!groupName) {
    alert('Please enter a group name');
    return;
  }
  
  // Get selected members
  const selectedCheckboxes = document.querySelectorAll('.member-select:checked');
  const memberIds = Array.from(selectedCheckboxes).map(cb => ({
    id: cb.value,
    username: cb.getAttribute('data-username')
  }));
  
  socket.emit('group:create', {
    groupName: groupName,
    creatorUsername: currentUser.username,
    initialMembers: memberIds
  });
  
  closeCreateGroupModal();
}

function joinGroup(groupId) {
  socket.emit('group:join', {
    groupId: groupId
  });
}

function selectGroup(groupId) {
  const group = groups.find(g => g.id === groupId);
  if (!group) return;
  
  selectedGroupId = groupId;
  selectedGroupName = group.name;
  selectedUserId = null;
  selectedUsername = null;
  currentChatType = 'group';
  
  // Update UI
  document.querySelectorAll('.group-item').forEach(item => {
    item.classList.remove('active');
  });
  document.querySelector(`[onclick="selectGroup('${groupId}')"]`)?.classList.add('active');
  
  // Show chat panel
  noChatSelected.classList.add('hidden');
  chatContent.classList.remove('hidden');
  
  // Update header
  selectedUsernameDisplay.textContent = `👫 ${group.name}`;
  
  // Show group info button
  if (groupInfoBtn) {
    groupInfoBtn.style.display = 'block';
  }
  
  // Show group avatar
  selectedUserAvatar.textContent = group.name.charAt(0).toUpperCase();
  selectedUserAvatar.style.background = `linear-gradient(135deg, #00f0ff 0%, #d946ef 100%)`;
  
  // Clear and load messages
  messagesContainer.innerHTML = '';
  const messages = groupMessages[groupId] || [];
  messages.forEach(msg => {
    const ts = new Date(msg.timestamp).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
    displayMessage(msg.message, msg.senderName, msg.senderName === currentUser.username ? 'sent' : 'received', ts);
  });
  
  // Request history from server
  socket.emit('group:history', {
    groupId: groupId
  });
  
  // Enable input
  messageInput.disabled = false;
  sendButton.disabled = false;
  fileButton.disabled = false;
  messageInput.focus();
}

function showGroupInfo(groupId) {
  const group = groups.find(g => g.id === groupId);
  if (!group) return;
  
  document.getElementById('groupInfoName').textContent = group.name;
  document.getElementById('groupCreatedBy').textContent = `Created by: ${group.createdBy}`;
  
  const membersList = document.getElementById('groupMembersList');
  membersList.innerHTML = group.memberNames.map(name => 
    `<div style="padding: 4px 8px; background: rgba(0, 240, 255, 0.1); border-radius: 4px; font-size: 0.9rem;">${escapeHtml(name)}</div>`
  ).join('');
  
  document.getElementById('leaveGroupBtn').onclick = () => {
    if (confirm(`Leave group "${group.name}"?`)) {
      leaveGroup();
    }
  };
  
  groupInfoModal.classList.remove('hidden');
}

function closeGroupInfoModal() {
  groupInfoModal.classList.add('hidden');
}

// ==========================================
// GAMES MENU FUNCTIONS
// ==========================================

function openGamesMenu() {
  gamesMenuModal.classList.remove('hidden');
}

function closeGamesMenu() {
  gamesMenuModal.classList.add('hidden');
}

function startGame(gameType) {
  closeGamesMenu();
  
  if (gameType === 'archery') {
    gameModal.classList.remove('hidden');
    setTimeout(initializeGame, 100);
  } else if (gameType === 'platformer') {
    platformerModal.classList.remove('hidden');
    setTimeout(initializePlatformerGame, 100);
  } else if (gameType === 'snake') {
    snakeModal.classList.remove('hidden');
    setTimeout(initializeSnakeGame, 100);
  } else if (gameType === 'chess' || gameType === 'candy') {
    chessModal.classList.remove('hidden');
    setTimeout(initializeChessGame, 100);
  }
}

function closePlatformer() {
  platformerModal.classList.add('hidden');
  cleanupPlatformer();
}

function initializeSnakeGame() {
  const snakeContainer = document.getElementById('snakeContainer');
  snakeContainer.innerHTML = '';
  
  try {
    snakeGameInstance = new SnakeGame('snakeContainer');
  } catch (e) {
    console.error('Error initializing snake game:', e);
    snakeContainer.innerHTML = '<p style="color: red; text-align: center; padding: 20px;">Error loading game. Please refresh and try again.</p>';
  }
}

function cleanupSnake() {
  if (snakeGameInstance) {
    snakeGameInstance.stop();
    snakeGameInstance = null;
  }
  
  const snakeContainer = document.getElementById('snakeContainer');
  if (snakeContainer) {
    snakeContainer.innerHTML = '';
  }
}

function closeSnake() {
  snakeModal.classList.add('hidden');
  cleanupSnake();
}

function initializeChessGame() {
  const chessContainer = document.getElementById('chessContainer');
  chessContainer.innerHTML = '';
  
  try {
    chessGameInstance = new CandyCrushGame('chessContainer');
  } catch (e) {
    console.error('Error initializing candy crush game:', e);
    chessContainer.innerHTML = `<p style="color: var(--neon-cyan); text-align: center; padding: 20px;"><strong>Error:</strong> ${e.message || e}</p><p style="color: var(--neon-cyan); text-align: center; padding: 10px; font-size: 12px;">${e.stack || ''}</p>`;
  }
}

function cleanupChess() {
  if (chessGameInstance) {
    chessGameInstance = null;
  }
  
  const chessContainer = document.getElementById('chessContainer');
  if (chessContainer) {
    chessContainer.innerHTML = '';
  }
}

function closeChess() {
  chessModal.classList.add('hidden');
  cleanupChess();
}

// ==========================================
// LEAVEGROUP FUNCTION
// ==========================================

function leaveGroup() {
  if (!selectedGroupId) return;
  
  socket.emit('group:leave', {
    groupId: selectedGroupId
  });
  
  closeGroupInfoModal();
  selectedGroupId = null;
  selectedGroupName = null;
  currentChatType = 'user';
  
  noChatSelected.classList.remove('hidden');
  chatContent.classList.add('hidden');
}

// ==========================================
// GAME MODAL FUNCTIONS
// ==========================================
// GAMES MENU FUNCTIONS
// ==========================================

function openGamesMenu() {
  gamesMenuModal.classList.remove('hidden');
}

function closeGamesMenu() {
  gamesMenuModal.classList.add('hidden');
}

// ==========================================

function openGameModal() {
  gameModal.classList.remove('hidden');
  setTimeout(initializeGame, 100);
}

function closeGameModal() {
  gameModal.classList.add('hidden');
  cleanupGame();
}

function initializeGame() {
  const gameSvg = document.getElementById('gameCanvas');
  if (!gameSvg) {
    console.error('Game SVG not found');
    return;
  }
  
  gameActive = true;
  
  // Create SVG cursor point
  const cursor = gameSvg.createSVGPoint();
  const arrows = gameSvg.querySelector('.arrows');
  let randomAngle = 0;
  let isDrawing = false;
  
  // Game config
  const target = { x: 900, y: 249.5 };
  const lineSegment = { x1: 875, y1: 280, x2: 925, y2: 220 };
  const pivot = { x: 100, y: 250 };
  
  function getMouseSVGPoint(e) {
    cursor.x = e.clientX;
    cursor.y = e.clientY;
    return cursor.matrixTransform(gameSvg.getScreenCTM().inverse());
  }
  
  function performAim(e) {
    if (!gameActive || !isDrawing) return;
    
    const point = getMouseSVGPoint(e);
    point.x = Math.min(point.x, pivot.x - 7);
    point.y = Math.max(point.y, pivot.y + 7);
    
    const dx = point.x - pivot.x;
    const dy = point.y - pivot.y;
    const angle = Math.atan2(dy, dx) + randomAngle;
    const bowAngle = angle - Math.PI;
    const distance = Math.min(Math.sqrt((dx * dx) + (dy * dy)), 50);
    const scale = Math.min(Math.max(distance / 30, 1), 2);
    
    // Update bow
    TweenMax.to("#bow", 0.1, {
      scaleX: scale,
      rotation: bowAngle + "rad",
      transformOrigin: "right center"
    });
    
    // Update arrow angle
    TweenMax.to(".arrow-angle", 0.1, {
      rotation: bowAngle + "rad",
      svgOrigin: "100 250"
    });
    
    // Update arrow position
    TweenMax.to(".arrow-angle use", 0.1, {
      x: -distance
    });
    
    // Update bow string
    TweenMax.to("#bow polyline", 0.1, {
      attr: {
        points: "88,200 " + Math.min(pivot.x - ((1 / scale) * distance), 88) + ",250 88,300"
      }
    });
    
    // Update arc trajectory
    const radius = distance * 9;
    const offset = {
      x: (Math.cos(bowAngle) * radius),
      y: (Math.sin(bowAngle) * radius)
    };
    const arcWidth = offset.x * 3;
    
    TweenMax.to("#arc", 0.1, {
      attr: {
        d: "M100,250c" + offset.x + "," + offset.y + "," + (arcWidth - offset.x) + "," + (offset.y + 50) + "," + arcWidth + ",50"
      },
      autoAlpha: Math.min(distance/60, 1)
    });
  }
  
  function releaseArrow() {
    if (!gameActive || !isDrawing) return;
    isDrawing = false;
    
    gameSvg.removeEventListener('mousemove', performAim);
    
    // Reset bow
    TweenMax.to("#bow", 0.4, {
      scaleX: 1,
      transformOrigin: "right center",
      ease: Elastic.easeOut
    });
    
    TweenMax.to("#bow polyline", 0.4, {
      attr: { points: "88,200 88,250 88,300" },
      ease: Elastic.easeOut
    });
    
    // Create flying arrow
    const newArrow = document.createElementNS("http://www.w3.org/2000/svg", "use");
    newArrow.setAttributeNS('http://www.w3.org/1999/xlink', 'href', "#arrow");
    arrows.appendChild(newArrow);
    
    // Animate arrow along trajectory
    try {
      if (window.MorphSVGPlugin) {
        const path = MorphSVGPlugin.pathDataToBezier("#arc");
        TweenMax.to([newArrow], 0.5, {
          force3D: true,
          bezier: {
            type: "cubic",
            values: path,
            autoRotate: ["x", "y", "rotation"]
          },
          onUpdate: function() {
            testHit(newArrow);
          },
          onComplete: function() {
            missedTarget();
          },
          ease: Linear.easeNone
        });
      }
    } catch (e) {
      console.error('MorphSVG error:', e);
      missedTarget();
    }
    
    // Hide trajectory arc
    TweenMax.to("#arc", 0.3, { opacity: 0 });
    TweenMax.set(".arrow-angle use", { opacity: 0 });
  }
  
  function testHit(arrow) {
    if (!gameActive) return;
    
    const transform = arrow._gsTransform || { x: 0, y: 0, rotation: 0 };
    const radians = (transform.rotation || 0) * Math.PI / 180;
    const arrowSegment = {
      x1: transform.x || 0,
      y1: transform.y || 0,
      x2: (Math.cos(radians) * 60) + (transform.x || 0),
      y2: (Math.sin(radians) * 60) + (transform.y || 0)
    };
    
    const intersection = getLineIntersection(arrowSegment, lineSegment);
    if (intersection && intersection.segment1 && intersection.segment2) {
      const dx = intersection.x - target.x;
      const dy = intersection.y - target.y;
      const distance = Math.sqrt((dx * dx) + (dy * dy));
      const selector = distance < 7 ? ".bullseye" : ".hit";
      showGameMessage(selector);
    }
  }
  
  function missedTarget() {
    showGameMessage(".miss");
  }
  
  function getLineIntersection(segment1, segment2) {
    const dx1 = segment1.x2 - segment1.x1;
    const dy1 = segment1.y2 - segment1.y1;
    const dx2 = segment2.x2 - segment2.x1;
    const dy2 = segment2.y2 - segment2.y1;
    const cx = segment1.x1 - segment2.x1;
    const cy = segment1.y1 - segment2.y1;
    const denominator = dy2 * dx1 - dx2 * dy1;
    
    if (denominator === 0) return null;
    
    const ua = (dx2 * cy - dy2 * cx) / denominator;
    const ub = (dx1 * cy - dy1 * cx) / denominator;
    
    return {
      x: segment1.x1 + ua * dx1,
      y: segment1.y1 + ua * dy1,
      segment1: ua >= 0 && ua <= 1,
      segment2: ub >= 0 && ub <= 1
    };
  }
  
  function showGameMessage(selector) {
    const el = gameSvg.querySelector(selector);
    if (!el) return;
    
    TweenMax.killTweensOf(selector);
    TweenMax.set(selector, { autoAlpha: 1 });
    
    const paths = el.querySelectorAll('path');
    TweenMax.staggerFromTo(paths, .5, {
      rotation: -5,
      scale: 0,
      transformOrigin: "center"
    }, {
      scale: 1,
      ease: Back.easeOut
    }, .05);
    
    TweenMax.staggerTo(paths, .3, {
      delay: 2,
      rotation: 20,
      scale: 0,
      ease: Back.easeIn
    }, .03);
  }
  
  // Set initial aim
  performAim({ clientX: 320, clientY: 300 });
  
  // Start game - mousedown to draw
  function startDraw(e) {
    if (!gameActive) return;
    isDrawing = true;
    randomAngle = (Math.random() * Math.PI * 0.03) - 0.015;
    TweenMax.to(".arrow-angle use", 0.3, { opacity: 1 });
    gameSvg.addEventListener('mousemove', performAim);
    performAim(e);
  }
  
  gameSvg.addEventListener('mousedown', startDraw);
  window.addEventListener('mouseup', releaseArrow);
}

function cleanupGame() {
  gameActive = false;
  const gameSvg = document.getElementById('gameCanvas');
  if (gameSvg) {
    // Kill all tweens
    if (window.TweenMax) {
      TweenMax.killAll();
    }
    // Remove event listeners
    gameSvg.removeEventListener('mousedown', null);
    window.removeEventListener('mouseup', null);
  }
}

// ==========================================
// CROSSY ROAD GAME INITIALIZATION
// ==========================================

function initializePlatformerGame() {
  const platformerContainer = document.getElementById('platformerContainer');
  platformerContainer.innerHTML = '';
  
  try {
    platformerGameInstance = new PlatformerGame('platformerContainer');
  } catch (e) {
    console.error('Error initializing platformer game:', e);
    platformerContainer.innerHTML = '<p style="color: red; text-align: center; padding: 20px;">Error loading game. Please refresh and try again.</p>';
  }
}

function cleanupPlatformer() {
  if (platformerGameInstance) {
    platformerGameInstance.stop();
    platformerGameInstance = null;
  }
  
  const platformerContainer = document.getElementById('platformerContainer');
  if (platformerContainer) {
    platformerContainer.innerHTML = '';
  }
}

function closeGameModal() {
  gameModal.classList.add('hidden');
  cleanupGame();
}

function updateGroupsList(groupList) {
  groups = groupList;
  groupCount.textContent = `${groupList.length} group${groupList.length !== 1 ? 's' : ''}`;
  
  if (groupList.length === 0) {
    groupsList.innerHTML = '<div class="placeholder"><div class="placeholder-icon">👫</div><p>No groups yet. Create one!</p></div>';
    return;
  }
  
  groupsList.innerHTML = groupList.map(group => `
    <div class="group-item ${selectedGroupId === group.id ? 'active' : ''}" onclick="selectGroup('${group.id}')">
      <div class="group-item-header">
        <div class="group-item-name">${escapeHtml(group.name)}</div>
        <span class="group-member-count">${group.memberNames ? group.memberNames.length : 0}</span>
      </div>
      <div class="group-item-members">👥 ${group.memberNames ? group.memberNames.join(', ') : 'No members'}</div>
    </div>
  `).join('');
}


// ==========================================
// FORMAT TIME HELPER
// ==========================================

function formatTime(isoString) {
  const date = new Date(isoString);
  return date.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });
}

// ==========================================
// SOCKET.IO EVENT HANDLERS
// ==========================================

// ==========================================
// WEBRTC VOICE CALLING INITIALIZATION
// ==========================================

let voiceCallManager = null;
let callStartTime = null;
let callDurationInterval = null;

function initializeVoiceCallManager() {
  if (!voiceCallManager) {
    console.group('%c🎙️ Initializing WebRTC Voice Call Manager', 'color: #0099ff; font-weight: bold');
    
    const caps = BrowserDetection.getWebRTCCapabilities();
    console.log('%c Connection Details:', 'color: #0099ff; font-weight: bold');
    console.log(`  • URL: ${caps.fullUrl}`);
    console.log(`  • Protocol: ${caps.connectionProtocol}`);
    console.log(`  • Secure: ${caps.isSecureContext ? '✅' : '❌'}`);
    console.log(`  • Browser: ${caps.browserName}`);
    
    console.log('%c WebRTC Status:', 'color: #0099ff; font-weight: bold');
    console.log(`  • RTCPeerConnection: ${caps.hasRTCPeerConnection ? '✅' : '❌'}`);
    console.log(`  • MediaDevices: ${caps.hasMediaDevices ? '✅' : '❌'}`);
    console.log(`  • getUserMedia: ${caps.hasGetUserMedia ? '✅' : '❌'}`);
    
    voiceCallManager = new VoiceCallManager(socket);
    
    // Set up callback handlers
    voiceCallManager.onCallIncoming = handleIncomingCall;
    voiceCallManager.onCallEstablished = handleCallEstablished;
    voiceCallManager.onCallEnded = handleCallEnded;
    voiceCallManager.onRemoteStreamReady = handleRemoteStreamReady;
    voiceCallManager.onCallError = handleCallError;
    
    console.log('%c✅ Voice Call Manager Successfully Initialized', 'color: #00ff00; font-weight: bold');
    console.log('You can now make voice calls. Use the 🎤 button next to user names.');
    console.groupEnd();
  }
}

function handleIncomingCall(data) {
  const { userId, userName } = data;
  console.log(`[VOICE CALL] Incoming call from ${userName}`);
  
  // Show incoming call popup
  const popup = document.getElementById('incomingCallPopup');
  const callerName = document.getElementById('incomingCallerName');
  
  callerName.textContent = userName;
  popup.classList.remove('hidden');
  
  // Play notification sound
  playNotificationSound();
}

function handleCallEstablished(data) {
  const { userId } = data;
  console.log(`[VOICE CALL] Call established with user ${userId}`);
  
  // Hide incoming call popup
  document.getElementById('incomingCallPopup').classList.add('hidden');
  
  // Show active call panel
  const callPanel = document.getElementById('activeCallPanel');
  callPanel.classList.remove('hidden');
  
  // Update call UI
  const callUserName = document.getElementById('callUserName');
  const selectedUser = users.find(u => u.id === userId);
  if (selectedUser) {
    callUserName.textContent = selectedUser.username;
  }
  
  // Start call timer
  callStartTime = Date.now();
  callDurationInterval = setInterval(updateCallDuration, 1000);
}

function handleRemoteStreamReady(data) {
  const { userId, stream } = data;
  console.log(`[VOICE CALL] Remote stream ready from ${userId}`);
}

function handleCallEnded(data) {
  const { userId, reason } = data;
  console.log(`[VOICE CALL] Call ended with user ${userId}. Reason: ${reason || 'ended'}`);
  
  // Hide call panel
  const callPanel = document.getElementById('activeCallPanel');
  callPanel.classList.add('hidden');
  
  // Hide incoming call popup
  document.getElementById('incomingCallPopup').classList.add('hidden');
  
  // Clear call timer
  if (callDurationInterval) {
    clearInterval(callDurationInterval);
    callDurationInterval = null;
  }
  callStartTime = null;
}

function handleCallError(errorMessage, error) {
  console.group('%c❌ WebRTC Call Error', 'color: #ff0000; font-weight: bold');
  console.error('Error Message:', errorMessage);
  if (error) {
    console.error('Error Object:', error);
    console.error('Error Name:', error.name);
    console.error('Error Stack:', error.stack);
  }
  console.log('%c💡 Troubleshooting:', 'color: #ffaa00; font-weight: bold');
  console.log('1. Check that you\'re using HTTPS (not HTTP)');
  console.log('2. Make sure microphone permissions are granted');
  console.log('3. Verify microphone is not in use by other apps');
  console.log('4. Try refreshing the page');
  console.log('5. Check browser console for detailed error info');
  console.groupEnd();
  
  alert(`Call Error: ${errorMessage}`);
}

function updateCallDuration() {
  if (!callStartTime) return;
  
  const elapsed = Math.floor((Date.now() - callStartTime) / 1000);
  const minutes = Math.floor(elapsed / 60);
  const seconds = elapsed % 60;
  
  const durationElement = document.getElementById('callDuration');
  if (durationElement) {
    durationElement.textContent = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
}

// ==========================================
// WEBRTC CALL UI EVENT HANDLERS
// ==========================================

function initializeCallUI() {
  const acceptBtn = document.getElementById('acceptCallBtn');
  const rejectBtn = document.getElementById('rejectCallBtn');
  const muteBtn = document.getElementById('muteCallBtn');
  const endCallBtn = document.getElementById('endCallBtn');
  
  if (acceptBtn) {
    acceptBtn.addEventListener('click', () => {
      const callState = voiceCallManager.callState;
      for (const [userId, state] of callState) {
        if (state.state === 'incoming') {
          voiceCallManager.acceptCall(userId, users.find(u => u.id === userId)?.username || 'Unknown');
          break;
        }
      }
    });
  }
  
  if (rejectBtn) {
    rejectBtn.addEventListener('click', () => {
      const callState = voiceCallManager.callState;
      for (const [userId, state] of callState) {
        if (state.state === 'incoming') {
          voiceCallManager.rejectCall(userId);
          // Hide the incoming call popup when rejecting
          document.getElementById('incomingCallPopup').classList.add('hidden');
          break;
        }
      }
    });
  }
  
  if (muteBtn) {
    muteBtn.addEventListener('click', () => {
      const isMuted = voiceCallManager.toggleMute();
      muteBtn.classList.toggle('muted', isMuted);
      muteBtn.querySelector('.btn-call-label').textContent = isMuted ? 'Unmute' : 'Mute';
    });
  }
  
  if (endCallBtn) {
    endCallBtn.addEventListener('click', () => {
      const userId = voiceCallManager.getCurrentCallUserId();
      if (userId) {
        voiceCallManager.endCall(userId);
      }
    });
  }
}

// When user successfully joins
socket.on('user:joined', (data) => {
  currentUser = {
    id: data.id,
    username: data.username
  };

  saveCurrentUser(currentUser);
  console.log(`[JOINED] ${data.username}`);

  // Initialize WebRTC Voice Call Manager
  initializeVoiceCallManager();
  initializeCallUI();

  // Switch to chat screen
  loginScreen.classList.remove('active');
  chatScreen.classList.add('active');
  currentUserDisplay.textContent = currentUser.username;
  setAvatarStyle(currentUserAvatar, currentUser.username);

  // Initialize notification audio
  initNotificationAudio();

  // Show empty chat panel
  noChatSelected.classList.remove('hidden');
  chatContent.classList.add('hidden');

  // Show connected status
  showConnectionStatus(true);
});

// Receive updated users list
socket.on('users:list', (data) => {
  updateUsersList(data.users);
  console.log(`[USERS] ${data.totalUsers} users online`);
});

// Receive groups list updates
socket.on('groups:list', (data) => {
  updateGroupsList(data.groups);
  console.log(`[GROUPS] ${data.totalGroups} groups available`);
});

// Group created successfully
socket.on('group:created', (data) => {
  console.log(`[GROUP CREATED] ${data.group.name}`);
  showNotification('Group', `Created "${data.group.name}"`, 'group');
  // Join the group immediately after creation
  joinGroup(data.groupId);
});

// Joined group successfully
socket.on('group:joined', (data) => {
  console.log(`[GROUP JOINED] ${data.group.name}`);
  showNotification('Group', `Joined "${data.group.name}"`, 'group');
  // Refresh groups list is handled by groups:list event
});

// Invited to group by another user (during creation)
socket.on('group:member:invited', (data) => {
  console.log(`[GROUP INVITATION] Invited to ${data.groupName} by ${data.invitedBy}`);
  showNotification(data.groupName, `You were added to "${data.groupName}" by ${data.invitedBy}`, 'group');
  // Automatically join the group
  joinGroup(data.groupId);
});

// Member joined group
socket.on('group:member:joined', (data) => {
  console.log(`${data.username} joined ${data.groupName}`);
  showNotification(data.groupName, `${data.username} joined`, 'group');
  
  // Update group in our list if it exists
  const group = groups.find(g => g.id === data.groupId);
  if (group && selectedGroupId === data.groupId && !chatContent.classList.contains('hidden')) {
    displayMessage(`${data.username} joined the group`, 'System', 'received', new Date().toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    }));
  }
});

// Member left group
socket.on('group:member:left', (data) => {
  console.log(`${data.username} left ${data.groupName}`);
  showNotification(data.groupName, `${data.username} left`, 'group');
  
  // Update group in our list
  const groupIndex = groups.findIndex(g => g.id === data.groupId);
  if (groupIndex !== -1) {
    groups[groupIndex].memberNames = data.remainingMembers;
  }
  
  if (selectedGroupId === data.groupId && !chatContent.classList.contains('hidden')) {
    displayMessage(`${data.username} left the group`, 'System', 'received', new Date().toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    }));
  }
  
  updateGroupsList(groups);
});

// Left group successfully
socket.on('group:left', (data) => {
  console.log(`[GROUP LEFT] ${data.groupId}`);
  selectedGroupId = null;
  selectedGroupName = null;
  updateGroupsList(groups.filter(g => g.id !== data.groupId));
});

// Receive group message
socket.on('group:message:received', (data) => {
  console.log(`[GROUP MESSAGE] ${data.groupName}: ${data.senderName}: ${data.message}`);
  
  const groupId = data.groupId;
  
  // Store message in groupMessages
  if (!groupMessages[groupId]) {
    groupMessages[groupId] = [];
  }
  
  const timeString = new Date(data.timestamp).toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });
  
  groupMessages[groupId].push({
    senderName: data.senderName,
    message: data.message,
    timestamp: data.timestamp
  });
  
  // Show notification if not currently in this group
  if (selectedGroupId !== groupId) {
    showNotification(data.groupName, data.message, 'message');
  }
  
  // Display if viewing this group
  if (selectedGroupId === groupId && !chatContent.classList.contains('hidden')) {
    displayMessage(data.message, data.senderName, data.senderName === currentUser.username ? 'sent' : 'received', timeString);
    scrollToBottom();
  }
});

// Receive group message history
socket.on('group:history:response', (data) => {
  const { groupId, groupName, messages, members } = data;
  
  console.log(`[GROUP HISTORY] ${groupName}: ${messages.length} messages`);
  
  // Update groupMessages with server history
  groupMessages[groupId] = messages;
  
  // Update group members
  const group = groups.find(g => g.id === groupId);
  if (group) {
    group.memberNames = members;
  }
  
  // Reload messages in UI if currently viewing
  if (selectedGroupId === groupId && !chatContent.classList.contains('hidden')) {
    messagesContainer.innerHTML = '';
    messages.forEach(msg => {
      const ts = new Date(msg.timestamp).toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      });
      displayMessage(msg.message, msg.senderName, msg.senderName === currentUser.username ? 'sent' : 'received', ts);
    });
    scrollToBottom();
  }
});

// Receive private message
socket.on('message:receive', (data) => {
  console.log(`[RECEIVED MESSAGE] From ${data.senderName}: ${data.message}`);
  
  // Add to message history (using usernames now)
  const [user1, user2] = [currentUser.username, data.senderName].sort();
  const chatId = `${user1}__${user2}`;

  if (!messageHistories[chatId]) {
    messageHistories[chatId] = [];
  }

  const timeString = formatTime(data.timestamp);
  const messageObj = {
    senderId: data.senderId,
    senderName: data.senderName,
    message: data.message,
    timestamp: data.timestamp,
    timeString: timeString
  };

  messageHistories[chatId].push(messageObj);

  // Update chat thread with last message and timestamp
  if (!chatThreads[data.senderName]) {
    chatThreads[data.senderName] = {
      lastMessage: data.message,
      timestamp: data.timestamp,
      unreadCount: 1,
      type: 'message'
    };
  } else {
    chatThreads[data.senderName].lastMessage = data.message;
    chatThreads[data.senderName].timestamp = data.timestamp;
    // Only increment unread if not currently viewing this chat
    if (selectedUsername !== data.senderName) {
      chatThreads[data.senderName].unreadCount = (chatThreads[data.senderName].unreadCount || 0) + 1;
    }
  }

  // Save to localStorage
  saveMessagesToStorage();

  // Show notification for messages from users not currently selected
  if (selectedUsername !== data.senderName) {
    showNotification(data.senderName, data.message, 'message');
  }

  // Update users list to show new message preview
  updateUsersList(users);
  
  // Display the message only if user is already viewing this conversation
  if (selectedUsername === data.senderName && !chatContent.classList.contains('hidden')) {
    displayMessage(data.message, data.senderName, 'received', timeString);
    scrollToBottom();
    console.log(`[MESSAGE DISPLAYED] ${data.senderName}: ${data.message}`);
  }
});

// Confirmation that file was sent successfully
socket.on('file:sent', (data) => {
  console.log(`[FILE SENT CONFIRMED] ${data.fileName} (ID: ${data.fileId})`);
  // Update message history with the downloadUrl from server
  Object.values(messageHistories).forEach(chatMessages => {
    const msg = chatMessages.find(m => m.isFile && m.fileId === data.fileId);
    if (msg) {
      msg.downloadUrl = data.downloadUrl;
      console.log('Updated downloadUrl for sent file:', data.fileId, data.downloadUrl);
    }
  });
  saveMessagesToStorage();
});

// Receive file transfer
socket.on('file:receive', (data) => {
  console.log(`[FILE RECEIVED] From ${data.senderName}: ${data.fileName} (Chunk ${data.chunkIndex + 1}/${data.totalChunks || 1})`);
  
  // Initialize file transfer tracking
  if (!fileTransfers[data.fileId]) {
    fileTransfers[data.fileId] = {
      fileName: data.fileName,
      fileType: data.fileType,
      fileSize: data.fileSize,
      chunks: new Array(data.totalChunks || 1),
      receivedChunks: 0,
      senderName: data.senderName,
      message: data.message,
      timestamp: new Date(),
      downloadUrl: data.downloadUrl || null
    };
  }

  // Store chunk
  if (data.isChunked) {
    fileTransfers[data.fileId].chunks[data.chunkIndex] = data.data;
    fileTransfers[data.fileId].receivedChunks++;

    // Check if all chunks received
    if (fileTransfers[data.fileId].receivedChunks === data.totalChunks) {
      reconstructFile(data.fileId);
    }
  } else {
    // Single chunk file
    fileTransfers[data.fileId].chunks[0] = data.data;
    reconstructFile(data.fileId);
  }
});

function reconstructFile(fileId) {
  const transfer = fileTransfers[fileId];
  if (!transfer) return;

  try {
    // Combine all chunks
    const base64Data = transfer.chunks.join('');
    const binary = atob(base64Data);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }

    // Create blob and file-like object
    const blob = new Blob([bytes], { type: transfer.fileType });
    const file = new File([blob], transfer.fileName, { type: transfer.fileType });

    // Add to message history
    const [user1, user2] = [currentUser.username, transfer.senderName].sort();
    const chatId = `${user1}__${user2}`;

    if (!messageHistories[chatId]) {
      messageHistories[chatId] = [];
    }

    const timeString = transfer.timestamp.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });

    console.log('File received - fileId:', fileId, 'downloadUrl:', transfer.downloadUrl);
    messageHistories[chatId].push({
      senderId: null,
      senderName: transfer.senderName,
      fileName: transfer.fileName,
      fileType: transfer.fileType,
      fileSize: transfer.fileSize,
      message: transfer.message,
      timestamp: transfer.timestamp.toISOString(),
      timeString: timeString,
      isFile: true,
      fileId: fileId,
      downloadUrl: transfer.downloadUrl
    });

    saveMessagesToStorage();

    // Update chat thread with file info
    if (!chatThreads[transfer.senderName]) {
      chatThreads[transfer.senderName] = {
        lastMessage: `📎 ${transfer.fileName}`,
        timestamp: transfer.timestamp.toISOString(),
        unreadCount: 1,
        type: 'file'
      };
    } else {
      chatThreads[transfer.senderName].lastMessage = `📎 ${transfer.fileName}`;
      chatThreads[transfer.senderName].timestamp = transfer.timestamp.toISOString();
      // Only increment unread if not currently viewing this chat
      if (selectedUsername !== transfer.senderName) {
        chatThreads[transfer.senderName].unreadCount = (chatThreads[transfer.senderName].unreadCount || 0) + 1;
      }
    }

    // Show notification for files from users not currently selected
    if (selectedUsername !== transfer.senderName) {
      showNotification(transfer.senderName, `📎 Sent: ${transfer.fileName}`, 'file');
    }

    // Update users list to show new file notification
    updateUsersList(users);

    // Display the file message only if user is already viewing this conversation
    if (selectedUsername === transfer.senderName && !chatContent.classList.contains('hidden')) {
      console.log('Displaying file with downloadUrl:', transfer.downloadUrl);
      displayFileMessage(file, transfer.message, transfer.senderName, 'received', timeString, transfer.downloadUrl);
      scrollToBottom();
      console.log(`[FILE DISPLAYED] ${transfer.senderName}: ${transfer.fileName}`);
    }

    // Clean up
    delete fileTransfers[fileId];
  } catch (error) {
    console.error('Error reconstructing file:', error);
    delete fileTransfers[fileId];
  }
}

// Receive chat history from server
socket.on('chat:history:response', (data) => {
  const { chatId, messages } = data;
  
  // Verify we're still viewing this chat
  if (!selectedUsername) return;
  
  const [user1, user2] = [currentUser.username, selectedUsername].sort();
  if (chatId !== `${user1}__${user2}`) return;

  // Check if there are new messages from server that aren't in local history
  if (!messageHistories[chatId]) {
    messageHistories[chatId] = [];
  }
  
  let hasNew = false;
  messages.forEach(serverMsg => {
    const exists = messageHistories[chatId].some(localMsg => 
      localMsg.timestamp === serverMsg.timestamp && 
      localMsg.message === serverMsg.message &&
      localMsg.senderName === serverMsg.senderName
    );
    if (!exists) {
      messageHistories[chatId].push(serverMsg);
      hasNew = true;
    }
  });

  // Only re-display if there were new messages from server
  if (hasNew) {
    messagesContainer.innerHTML = '';
    messageHistories[chatId].forEach(msg => {
      const timeString = formatTime(msg.timestamp);
      displayMessage(msg.message, msg.senderName, msg.senderId === currentUser.id ? 'sent' : 'received', timeString);
    });
    scrollToBottom();
  }

  saveMessagesToStorage();
  console.log(`[CHAT HISTORY] Loaded ${messages.length} messages`);
});

// Receive typing indicator
socket.on('user:typing:indicator', (data) => {
  // Only show typing indicator if we're in the correct chat
  if (selectedUsername && data.senderName === selectedUsername) {
    if (data.isTyping) {
      typingIndicator.classList.remove('hidden');
      scrollToBottom();
    } else {
      typingIndicator.classList.add('hidden');
    }
  }
});

// ==========================================
// WEBRTC VOICE CALLING EVENT HANDLERS
// ==========================================

socket.on('call:initiate', (data) => {
  // This event is sent by the caller to notify the callee
  console.log('[SOCKET] Received call:initiate event');
  if (voiceCallManager) {
    voiceCallManager.handleIncomingCall(data);
  }
});

// Handle call accepted notification
socket.on('call:accepted', (data) => {
  const { from } = data;
  console.log(`[SOCKET] Call accepted by ${from}`);
  if (voiceCallManager && voiceCallManager.peerConnections.has(from)) {
    // Peer has accepted, continue with offer
    const peerConnection = voiceCallManager.peerConnections.get(from);
    if (peerConnection && peerConnection.signalingState === 'have-local-offer') {
      console.log('[WebRTC] Waiting for answer from peer');
    }
  }
});

// Handle errors
socket.on('error', (data) => {
  alert('Error: ' + data.message);
});

// Socket connection established
socket.on('connect', () => {
  console.log('[CONNECTED] Connected to server');
  isConnected = true;
  showConnectionStatus(true);
  
  // If we had a user before, rejoin
  if (currentUser) {
    socket.emit('user:join', { username: currentUser.username });
  }
});

// Socket disconnection
socket.on('disconnect', () => {
  console.log('[DISCONNECTED] Lost connection to server');
  isConnected = false;
  showConnectionStatus(false);
  
  // End any active calls
  if (voiceCallManager && voiceCallManager.getCurrentCallUserId()) {
    voiceCallManager.endCall(voiceCallManager.getCurrentCallUserId());
  }
});

// ==========================================
// VOICE CALL FUNCTIONS
// ==========================================

function initiateVoiceCall(userId, userName, event) {
  if (event) {
    event.stopPropagation();
  }
  
  // Check for WebRTC support
  if (!BrowserDetection.hasWebRTCSupport()) {
    const caps = BrowserDetection.getWebRTCCapabilities();
    console.warn('[VOICE CALL] WebRTC not supported:', caps);
    
    const isSecure = window.location.protocol === 'https:' || 
                    window.location.hostname === 'localhost' || 
                    window.location.hostname === '127.0.0.1';
    
    let errorMsg = `❌ Voice Calling Not Supported\n\n` +
                  `Browser: ${caps.browserName}\n\n` +
                  `WebRTC Status:\n` +
                  `• RTCPeerConnection: ${caps.hasRTCPeerConnection ? '✅' : '❌'}\n` +
                  `• MediaDevices: ${caps.hasMediaDevices ? '✅' : '❌'}\n` +
                  `• getUserMedia: ${caps.hasGetUserMedia ? '✅' : '❌'}\n\n`;
    
    if (!isSecure) {
      errorMsg += `🔒 SECURITY ISSUE: Voice calling requires HTTPS\n\n` +
                 `✅ Solution:\n` +
                 `1. Use HTTPS URL: https://<local-ip>:3000\n` +
                 `2. Or use localhost for testing: https://localhost:3000\n` +
                 `3. Your browser may warn about self-signed cert - that's OK\n\n` +
                 `Your current URL: ${window.location.href}`;
    } else {
      errorMsg += `Supported browsers:\n` +
                 `• Chrome/Chromium 47+\n` +
                 `• Firefox 27+\n` +
                 `• Edge 12+\n` +
                 `• Safari 11+\n\n` +
                 `Please ensure:\n` +
                 `✓ Using a supported browser\n` +
                 `✓ Microphone is connected\n` +
                 `✓ Browser version is up to date`;
    }
    
    alert(errorMsg);
    return;
  }
  
  if (!voiceCallManager) {
    alert('❌ Voice call system not initialized.\n\nPlease try refreshing the page.');
    return;
  }
  
  if (voiceCallManager.isInCall()) {
    alert('⚠️ Already in a call.\n\nEnd the current call before starting a new one.');
    return;
  }
  
  console.log(`[VOICE CALL] Initiating call to ${userName} (${userId}) on ${BrowserDetection.getBrowserName()}`);
  console.log('[VOICE CALL] Connection protocol:', window.location.protocol);
  console.log('[VOICE CALL] Connection hostname:', window.location.hostname);
  
  // Send call initiation event to server
  socket.emit('call:initiate', {
    recipientId: userId,
    recipientName: userName
  });
  
  // Start the WebRTC call with comprehensive error handling
  voiceCallManager.initiateCall(userId, userName).catch(error => {
    console.error(`[VOICE CALL] Error initiating call on ${BrowserDetection.getBrowserName()}:`, error);
    
    // Generate detailed error message based on browser and error type
    let errorMsg = '❌ Failed to initiate call';
    const browser = BrowserDetection.getBrowserName();
    const isSecure = window.location.protocol === 'https:' || 
                    window.location.hostname === 'localhost' || 
                    window.location.hostname === '127.0.0.1';
    
    if (error.message && error.message.includes('INSECURE_ORIGIN')) {
      errorMsg = `🔒 HTTPS REQUIRED\n\n` +
               `Voice calling requires a secure HTTPS connection.\n\n` +
               `✅ Solution:\n` +
               `Access the app using: https://<local-ip>:3000\n` +
               `(Instead of: http://...)\n\n` +
               `If you see a security warning, click "Advanced" and proceed.\n` +
               `This is safe for LAN use with self-signed certificates.`;
    } else if (error.name === 'NotAllowedError') {
      if (BrowserDetection.isSafari()) {
        errorMsg = `🎤 Safari Microphone Permission\n\n` +
                  `Microphone access was blocked.\n\n` +
                  `To fix:\n` +
                  `1. Open System Preferences\n` +
                  `2. Go to Security & Privacy → Microphone\n` +
                  `3. Find and allow Safari\n` +
                  `4. Refresh your browser and try again`;
      } else if (BrowserDetection.isChrome() || BrowserDetection.isEdge()) {
        errorMsg = `🎤 ${browser} Microphone Permission\n\n` +
                  `Microphone access was blocked.\n\n` +
                  `To fix:\n` +
                  `1. Click the lock/info icon in your address bar\n` +
                  `2. Find "Microphone" and set to "Allow"\n` +
                  `3. Refresh the page and try again`;
      } else if (BrowserDetection.isFirefox()) {
        errorMsg = `🎤 Firefox Microphone Permission\n\n` +
                  `Microphone access was blocked.\n\n` +
                  `To fix:\n` +
                  `1. Type about:preferences in the address bar\n` +
                  `2. Go to Privacy → Permissions → Microphone\n` +
                  `3. Allow this site and reload`;
      } else {
        errorMsg = `🎤 Microphone Permission Denied\n\n` +
                  `Please grant microphone permissions for this site:\n` +
                  `${window.location.href}`;
      }
    } else if (error.name === 'NotFoundError') {
      errorMsg = `🎙️ No Microphone Found\n\n` +
               `Your device doesn't have a microphone or it's not recognized.\n\n` +
               `Please check:\n` +
               `✓ Microphone is physically connected\n` +
               `✓ Microphone is enabled in System Settings\n` +
               `✓ Microphone is not disabled (hardware switch)\n` +
               `✓ No other app has exclusive access to the microphone`;
    } else if (error.name === 'NotReadableError') {
      errorMsg = `⚠️ Microphone In Use\n\n` +
               `Another application is currently using your microphone.\n\n` +
               `To fix:\n` +
               `1. Close other apps (Zoom, Skype, Teams, OBS, etc.)\n` +
               `2. Check system audio settings\n` +
               `3. Reload this page and try again`;
    } else if (error.name === 'SecurityError') {
      errorMsg = `🔒 Security Error\n\n` +
               `Your connection is not secure for WebRTC.\n\n` +
               `✅ Solutions:\n` +
               `• Use HTTPS: https://<local-ip>:3000\n` +
               `• Or use localhost: http://localhost:3000\n` +
               `• Check your browser's security settings`;
    } else if (!isSecure && (error.message && error.message.toLowerCase().includes('permission'))) {
      errorMsg = `🔒 HTTPS Required + Permission Issue\n\n` +
               `Voice calling requires both:\n` +
               `1. HTTPS connection (try https://<ip>:3000)\n` +
               `2. Microphone permission granted\n\n` +
               `Error details: ${error.message}`;
    } else if (error.message && error.message.includes('process')) {
      errorMsg = `Browser environment issue: ${error.message}\n\n` +
               `Please use Chrome, Firefox, Safari, or Edge.`;
    } else if (error.message) {
      errorMsg = `${error.name || 'Error'}: ${error.message}`;
    }
    
    alert(errorMsg);
  });
}

// ==========================================
// CONNECTION STATUS DISPLAY
// ==========================================

function showConnectionStatus(connected) {
  if (!chatHeader) return;

  let statusIndicator = document.querySelector('.connection-status');
  
  if (!statusIndicator) {
    statusIndicator = document.createElement('div');
    statusIndicator.className = 'connection-status';
    chatHeader.appendChild(statusIndicator);
  }

  if (connected) {
    statusIndicator.innerHTML = '🟢 Connected';
    statusIndicator.style.color = '#28a745';
  } else {
    statusIndicator.innerHTML = '🔴 Reconnecting...';
    statusIndicator.style.color = '#dc3545';
  }
}

// ==========================================
// INITIALIZATION
// ==========================================

console.log('LAN Chat App Loaded');
console.log('Connecting to server...');

// Check if user was previously logged in
const savedUser = loadCurrentUser();
if (savedUser && currentUser === null) {
  currentUser = savedUser;
  // Auto-rejoin if we have a saved session
  setTimeout(() => {
    if (isConnected && currentUser) {
      socket.emit('user:join', { username: currentUser.username });
    }
  }, 500);
}

// Focus on username input initially
usernameInput.focus();
