/**
 * WebRTC Voice Calling Module
 * Handles P2P voice calls over LAN using WebRTC
 * Signaling via existing Socket.IO connection
 */

class VoiceCallManager {
  constructor(socket) {
    this.socket = socket;
    
    // Call state
    this.peerConnections = new Map(); // { userId: RTCPeerConnection }
    this.localStream = null;
    this.remoteStreams = new Map(); // { userId: MediaStream }
    this.callState = new Map(); // { userId: { state, initiator, timestamp } }
    this.audioElements = new Map(); // { userId: HTMLAudioElement }
    
    // Config
    this.rtcConfig = {
      iceServers: [
        { urls: ['stun:stun.l.google.com:19302'] }, // Fallback external STUN
        // For LAN only, we can use mDNS for peer discovery
      ]
    };
    
    // UI callbacks
    this.onCallIncoming = null;
    this.onCallEstablished = null;
    this.onCallEnded = null;
    this.onRemoteStreamReady = null;
    this.onCallError = null;
    
    // Mute state
    this.isMuted = false;
    this.isCallActive = false;
    this.currentCallUserId = null;
    
    this.initializeSocketListeners();
  }

  /**
   * Initialize Socket.IO event listeners for WebRTC signaling
   */
  initializeSocketListeners() {
    // Incoming call request
    this.socket.on('call:incoming', (data) => {
      this.handleIncomingCall(data);
    });

    // Call accepted by recipient - caller should send offer now
    this.socket.on('call:accepted', (data) => {
      this.handleCallAccepted(data);
    });

    // Call offer received
    this.socket.on('call:offer', (data) => {
      this.handleCallOffer(data);
    });

    // Call answer received
    this.socket.on('call:answer', (data) => {
      this.handleCallAnswer(data);
    });

    // ICE candidate received
    this.socket.on('call:ice-candidate', (data) => {
      this.handleIceCandidate(data);
    });

    // Call rejected
    this.socket.on('call:rejected', (data) => {
      this.handleCallRejected(data);
    });

    // Call ended by remote peer
    this.socket.on('call:ended', (data) => {
      this.handleRemoteCallEnd(data);
    });

    // User went offline
    this.socket.on('call:user-offline', (data) => {
      this.handleUserOffline(data.userId);
    });
  }

  /**
   * Check if currently in an active call
   */
  isInCall() {
    return this.isCallActive;
  }

  /**
   * Request local microphone access
   * Supports Browser (Chrome, Firefox, Safari, Edge), Electron, and fallback methods
   */
  async requestMicrophoneAccess() {
    try {
      if (this.localStream) {
        return this.localStream; // Already have access
      }

      // Log current security context
      console.log('[WebRTC] Current location:', window.location.href);
      console.log('[WebRTC] Is HTTPS:', window.location.protocol === 'https:');
      console.log('[WebRTC] Is localhost:', window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

      // Check if mediaDevices is available (standard web API)
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        console.log('[WebRTC] Using standard navigator.mediaDevices.getUserMedia');
        
        // Safari-specific audio constraints
        const audioConstraints = this.getSafariCompatibleAudioConstraints();
        
        try {
          this.localStream = await navigator.mediaDevices.getUserMedia({
            audio: audioConstraints,
            video: false,
          });

          console.log('[WebRTC] ✅ Microphone access granted via getUserMedia');
          console.log('[WebRTC] Audio stream active:', this.localStream.active);
          console.log('[WebRTC] Audio tracks:', this.localStream.getAudioTracks().length);
          return this.localStream;
        } catch (micError) {
          console.error('[WebRTC] getUserMedia failed:', micError.name, micError.message);
          
          // Check if this is a security/permission issue
          if (micError.name === 'NotAllowedError') {
            // This could be a permissions issue OR an HTTPS security issue
            const isSecure = window.location.protocol === 'https:' || 
                            window.location.hostname === 'localhost' || 
                            window.location.hostname === '127.0.0.1';
            
            if (!isSecure) {
              throw new Error('INSECURE_ORIGIN: WebRTC requires HTTPS on non-localhost. Browser blocked microphone access.');
            }
            throw micError;
          }
          throw micError;
        }
      }

      // Fallback for older browsers or Electron without standard API
      console.log('[WebRTC] ⚠️  getUserMedia not available, trying alternative methods...');
      
      // Check if this might be Electron (safely check for process)
      const isElectron = typeof process !== 'undefined' && process.versions && process.versions.electron;
      
      if (isElectron || window.desktopCapturer || window.ipcRenderer) {
        console.log('[WebRTC] Appears to be Electron environment, trying Electron APIs...');
        return await this.requestMicrophoneAccessElectron();
      }

      // If we get here, no method available
      throw new Error('getUserMedia not available and not in Electron environment');

    } catch (error) {
      console.error('[WebRTC] ❌ Microphone access error:', error);
      
      // Try Electron as last resort if we haven't already
      const isElectron = typeof process !== 'undefined' && process.versions && process.versions.electron;
      if (!this.localStream && isElectron) {
        try {
          console.log('[WebRTC] Attempting Electron desktopCapturer as fallback...');
          this.localStream = await this.requestMicrophoneAccessElectron();
          return this.localStream;
        } catch (electronError) {
          console.error('[WebRTC] Electron fallback also failed:', electronError);
        }
      }

      if (this.onCallError) {
        const message = this.getDetailedErrorMessage(error);
        this.onCallError(message, error);
      }
      throw error;
    }
  }

  /**
   * Get Safari-compatible audio constraints
   * Safari has different support for audio constraints
   */
  getSafariCompatibleAudioConstraints() {
    // Detect Safari
    const isSafari = /Safari/.test(navigator.userAgent) && !/Chrome/.test(navigator.userAgent);
    
    if (isSafari) {
      console.log('[WebRTC] Safari detected, using Safari-compatible audio constraints');
      // Safari has limited support for audio constraints, use basic config
      return {
        echoCancellation: true,
        noiseSuppression: true,
        // Auto gain control may not work in older Safari versions
        autoGainControl: true,
      };
    }

    // Standard constraints for other browsers
    return {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    };
  }

  /**
   * Get detailed error message for different error types
   */
  getDetailedErrorMessage(error) {
    if (!error) return 'Microphone access failed';
    
    // Check for insecure origin error
    if (error.message && error.message.includes('INSECURE_ORIGIN')) {
      return `🔒 HTTPS Required: Voice calling requires a secure connection (HTTPS).\n\n` +
             `Your app is running on an insecure origin.\n\n` +
             `✅ SOLUTION: Use HTTPS URL instead of HTTP\n` +
             `The server now supports HTTPS. Access the app using https://<ip>:3000\n\n` +
             `If using a self-signed certificate, your browser may show a security warning.\n` +
             `Click "Advanced" and proceed - this is safe for LAN use.`;
    }
    
    if (error.name === 'NotAllowedError') {
      return '🎤 Permission Denied: You rejected microphone access.\n\n' +
             '✅ To enable voice calling:\n' +
             '1. Click the lock icon in your browser address bar\n' +
             '2. Find "Microphone" permissions\n' +
             '3. Change from "Block" to "Allow"\n' +
             '4. Reload the page and try again';
    }
    
    if (error.name === 'NotFoundError') {
      return '🎙️ No Microphone Found: Your device does not have a microphone.\n\n' +
             '✅ Solutions:\n' +
             '• Connect a microphone to your device\n' +
             '• Check that the microphone is recognized by your OS\n' +
             '• Verify no other app is using the microphone';
    }
    
    if (error.name === 'NotReadableError') {
      return '⚠️ Microphone In Use: Another application is using your microphone.\n\n' +
             '✅ Solutions:\n' +
             '• Close other apps using the microphone (Zoom, Skype, etc.)\n' +
             '• Reload this page and try again\n' +
             '• Check System Settings for permission issues';
    }
    
    if (error.name === 'SecurityError') {
      return `🔒 Security Error: WebRTC requires HTTPS or localhost.\n\n` +
             `Your connection: ${window.location.protocol}//${window.location.hostname}\n\n` +
             `✅ Solutions:\n` +
             `• Use HTTPS instead of HTTP\n` +
             `• Access via https://<local-ip>:3000\n` +
             `• Or use http://localhost:3000 for local testing`;
    }
    
    if (error.message && error.message.includes('process')) {
      return 'Browser environment incompatibility detected. Please use Chrome, Firefox, Safari, or Edge.';
    }
    
    return `Microphone access failed\n\n` +
           `Error: ${error.message || error.name || 'Unknown error'}\n\n` +
           `Common causes:\n` +
           `• Missing HTTPS (try using https://<ip>:3000)\n` +
           `• Browser version too old\n` +
           `• Microphone permission denied\n\n` +
           `Check browser console for more details.`;
  }

  /**
   * Alternative microphone access for Electron using desktopCapturer
   * This attempts to use Electron's audio system when getUserMedia is unavailable
   */
  async requestMicrophoneAccessElectron() {
    try {
      // Safely check if we're in Electron environment
      const isElectron = typeof process !== 'undefined' && 
                         process.versions && 
                         process.versions.electron;
      
      const hasElectronAPIs = window.desktopCapturer || 
                              window.electronAPI || 
                              window.ipcRenderer;

      if (!isElectron && !hasElectronAPIs) {
        throw new Error('Not in Electron environment or Electron APIs not exposed');
      }

      console.log('[WebRTC] Requesting audio stream via Electron...');

      // Try method 1: Using desktopCapturer (most likely to work)
      if (window.desktopCapturer) {
        const sources = await window.desktopCapturer.getSources({ 
          types: ['screen', 'window'],
          fetchWindowIcons: false 
        });

        // Try to get audio track from first source
        if (sources.length > 0) {
          try {
            const stream = await navigator.mediaDevices.getUserMedia({
              audio: {
                mandatory: {
                  chromeMediaSource: 'desktop',
                  chromeMediaSourceId: sources[0].id,
                }
              },
              video: false,
            });
            console.log('[WebRTC] Got stream via desktopCapturer');
            return stream;
          } catch (e) {
            console.warn('[WebRTC] desktopCapturer method failed:', e);
          }
        }
      }

      // Try method 2: Using ipcRenderer to get audio source from main process
      if (window.ipcRenderer) {
        console.log('[WebRTC] Requesting microphone via ipcRenderer...');
        try {
          const result = await window.ipcRenderer.invoke('get-audio-stream');
          if (result && result.success) {
            console.log('[WebRTC] Got audio stream via ipcRenderer');
            return result.stream;
          }
        } catch (e) {
          console.warn('[WebRTC] ipcRenderer method failed:', e);
        }
      }

      // If we get here, no audio access method worked
      throw new Error('No audio capture method available in Electron');

    } catch (error) {
      console.error('[WebRTC] Electron audio access failed:', error);
      throw error;
    }
  }

  /**
   * Initiate a call to a peer (just sends notification, waits for acceptance)
   */
  async initiateCall(userId, userName) {
    try {
      if (this.isCallActive) {
        throw new Error('Already in a call');
      }

      console.log(`[WebRTC] Initiating call to ${userName} (${userId})`);

      // Request microphone access early
      await this.requestMicrophoneAccess();

      // Store that we initiated this call
      this.callInitiatorId = userId;
      
      // Update state - waiting for acceptance
      this.callState.set(userId, {
        state: 'waiting-acceptance',
        initiator: true,
        timestamp: Date.now(),
      });

      console.log(`[WebRTC] Waiting for ${userName} to accept the call...`);
      // The rest will happen when we receive call:accepted from the recipient

    } catch (error) {
      console.error('[WebRTC] Error initiating call:', error);
      if (this.onCallError) {
        this.onCallError('Failed to initiate call', error);
      }
      throw error;
    }
  }

  /**
   * Called when the caller receives acceptance from recipient
   * This is when the caller actually creates and sends the offer
   */
  async sendOfferAfterAcceptance(userId) {
    try {
      console.log(`[WebRTC] Recipient accepted. Creating and sending offer to ${userId}`);

      // Create peer connection now
      const peerConnection = this.createPeerConnection(userId);
      this.peerConnections.set(userId, peerConnection);

      // Add local stream tracks
      if (this.localStream) {
        this.localStream.getTracks().forEach((track) => {
          peerConnection.addTrack(track, this.localStream);
        });
      }

      // Create and send offer
      const offer = await peerConnection.createOffer({
        offerToReceiveAudio: true,
        offerToReceiveVideo: false,
      });

      await peerConnection.setLocalDescription(offer);

      // Send offer to peer
      this.socket.emit('call:offer', {
        to: userId,
        from: this.socket.id,
        offer: offer,
      });

      // Update state
      this.callState.set(userId, {
        state: 'connecting',
        initiator: true,
        timestamp: Date.now(),
      });

      this.currentCallUserId = userId;
      this.isCallActive = true;

    } catch (error) {
      console.error('[WebRTC] Error sending offer:', error);
      if (this.onCallError) {
        this.onCallError('Failed to send offer', error);
      }
      throw error;
    }
  }

  /**
   * Handle incoming call notification
   */
  async handleIncomingCall(data) {
    const { from, fromName } = data;
    console.log(`[WebRTC] Incoming call from ${fromName} (${from})`);

    // Store call metadata
    this.callState.set(from, {
      state: 'incoming',
      initiator: false,
      timestamp: Date.now(),
      caller: fromName,
    });

    // Trigger callback to show incoming call UI
    if (this.onCallIncoming) {
      this.onCallIncoming({
        userId: from,
        userName: fromName,
      });
    }
  }

  /**
   * Handle recipient accepting the call (for the caller)
   * Caller receives this and should now send the offer
   */
  async handleCallAccepted(data) {
    const { from } = data;
    console.log(`[WebRTC] Recipient ${from} accepted the call. Sending offer now...`);

    try {
      // Send the offer now that recipient accepted
      await this.sendOfferAfterAcceptance(from);
    } catch (error) {
      console.error('[WebRTC] Error after acceptance:', error);
      if (this.onCallError) {
        this.onCallError('Failed to send offer after acceptance', error);
      }
      this.endCall(from);
    }
  }

  /**
   * Accept an incoming call
   */
  async acceptCall(userId, userName) {
    try {
      console.log(`[WebRTC] Accepting call from ${userName}`);

      if (this.isCallActive) {
        throw new Error('Already in a call');
      }

      // Request microphone access
      await this.requestMicrophoneAccess();

      // Update state - accepted but waiting for offer
      this.callState.set(userId, {
        state: 'accepted',
        initiator: false,
        timestamp: Date.now(),
      });

      this.currentCallUserId = userId;
      this.isCallActive = true;

      // Send call accepted notification to caller
      this.socket.emit('call:accepted', {
        to: userId,
        from: this.socket.id,
      });

      console.log(`[WebRTC] Call accepted. Waiting for offer from ${userName}...`);

    } catch (error) {
      console.error('[WebRTC] Error accepting call:', error);
      if (this.onCallError) {
        this.onCallError('Failed to accept call', error);
      }
      this.isCallActive = false;
      this.currentCallUserId = null;
      throw error;
    }
  }

  /**
   * Reject an incoming call
   */
  rejectCall(userId) {
    console.log(`[WebRTC] Rejecting call from ${userId}`);
    this.socket.emit('call:rejected', {
      to: userId,
      from: this.socket.id,
    });
    this.callState.delete(userId);
  }

  /**
   * Handle incoming offer from caller
   */
  async handleCallOffer(data) {
    const { from, offer } = data;
    console.log(`[WebRTC] Received offer from ${from}`);

    try {
      let peerConnection = this.peerConnections.get(from);

      // If no peer connection yet, create one now (receiver just accepted)
      if (!peerConnection) {
        console.log(`[WebRTC] Creating peer connection for receiver`);
        peerConnection = this.createPeerConnection(from);
        this.peerConnections.set(from, peerConnection);

        // Add local stream if we have one
        if (this.localStream) {
          this.localStream.getTracks().forEach((track) => {
            peerConnection.addTrack(track, this.localStream);
          });
        }
      }

      // Set remote description
      await peerConnection.setRemoteDescription(new RTCSessionDescription(offer));

      // Create answer
      const answer = await peerConnection.createAnswer();
      await peerConnection.setLocalDescription(answer);

      // Send answer
      this.socket.emit('call:answer', {
        to: from,
        from: this.socket.id,
        answer: answer,
      });

      // Update state
      const state = this.callState.get(from) || {};
      this.callState.set(from, {
        ...state,
        state: 'connecting',
      });

      console.log(`[WebRTC] Answer sent to ${from}`);

    } catch (error) {
      console.error('[WebRTC] Error handling offer:', error);
      if (this.onCallError) {
        this.onCallError('Failed to process call offer', error);
      }
      this.endCall(from);
    }
  }

  /**
   * Handle incoming answer
   */
  async handleCallAnswer(data) {
    const { from, answer } = data;
    console.log(`[WebRTC] Received answer from ${from}`);

    try {
      const peerConnection = this.peerConnections.get(from);
      if (!peerConnection) {
        throw new Error('No peer connection found');
      }

      await peerConnection.setRemoteDescription(new RTCSessionDescription(answer));

      // Update state
      this.callState.set(from, {
        ...this.callState.get(from),
        state: 'connected',
      });

      if (this.onCallEstablished) {
        this.onCallEstablished({ userId: from });
      }

    } catch (error) {
      console.error('[WebRTC] Error handling answer:', error);
      if (this.onCallError) {
        this.onCallError('Failed to process call answer', error);
      }
    }
  }

  /**
   * Handle ICE candidate
   */
  async handleIceCandidate(data) {
    const { from, candidate } = data;
    console.log(`[WebRTC] Received ICE candidate from ${from}`);

    try {
      const peerConnection = this.peerConnections.get(from);
      if (!peerConnection) {
        console.warn(`[WebRTC] No peer connection for ${from}`);
        return;
      }

      if (candidate) {
        await peerConnection.addIceCandidate(new RTCIceCandidate(candidate));
      }
    } catch (error) {
      console.error('[WebRTC] Error adding ICE candidate:', error);
    }
  }

  /**
   * Create RTCPeerConnection with event handlers
   */
  createPeerConnection(userId) {
    console.log(`[WebRTC] Creating peer connection for ${userId}`);

    const peerConnection = new RTCPeerConnection(this.rtcConfig);

    // Handle ICE candidates
    peerConnection.onicecandidate = (event) => {
      if (event.candidate) {
        console.log('[WebRTC] Sending ICE candidate');
        this.socket.emit('call:ice-candidate', {
          to: userId,
          from: this.socket.id,
          candidate: event.candidate,
        });
      }
    };

    // Handle remote stream
    peerConnection.ontrack = (event) => {
      console.log('[WebRTC] Remote track received:', event.track.kind);
      
      if (event.track.kind === 'audio') {
        this.handleRemoteStream(userId, event.streams[0]);
      }
    };

    // Handle connection state changes
    peerConnection.onconnectionstatechange = () => {
      console.log(`[WebRTC] Connection state: ${peerConnection.connectionState}`);
      
      if (peerConnection.connectionState === 'connected') {
        this.callState.set(userId, {
          ...this.callState.get(userId),
          state: 'connected',
        });
        if (this.onCallEstablished) {
          this.onCallEstablished({ userId });
        }
      } else if (['disconnected', 'failed', 'closed'].includes(peerConnection.connectionState)) {
        this.endCall(userId);
      }
    };

    // Handle ICE connection state
    peerConnection.oniceconnectionstatechange = () => {
      console.log(`[WebRTC] ICE connection state: ${peerConnection.iceConnectionState}`);
    };

    // Handle signaling state
    peerConnection.onsignalingstatechange = () => {
      console.log(`[WebRTC] Signaling state: ${peerConnection.signalingState}`);
    };

    return peerConnection;
  }

  /**
   * Handle remote stream and play audio
   */
  handleRemoteStream(userId, stream) {
    console.log(`[WebRTC] Handling remote stream from ${userId}, tracks: ${stream.getTracks().length}`);

    if (this.remoteStreams.has(userId)) {
      this.remoteStreams.get(userId).getTracks().forEach(track => track.stop());
    }

    this.remoteStreams.set(userId, stream);

    // Create or reuse audio element
    let audioElement = this.audioElements.get(userId);
    if (!audioElement) {
      audioElement = document.createElement('audio');
      audioElement.autoplay = true;
      audioElement.playsinline = true;
      audioElement.id = `audio-remote-${userId}`;
      // Ensure audio element is visible but hidden
      audioElement.style.display = 'none';
      document.body.appendChild(audioElement);
      this.audioElements.set(userId, audioElement);
      console.log('[WebRTC] Audio element created and appended to DOM');
    }

    // Play remote stream
    audioElement.srcObject = stream;
    
    // Force play and handle autoplay restrictions
    const playPromise = audioElement.play();
    if (playPromise !== undefined) {
      playPromise
        .then(() => {
          console.log('[WebRTC] Remote audio playback started successfully');
        })
        .catch(err => {
          console.error('[WebRTC] Error playing remote audio:', err);
          // Try again after a short delay
          setTimeout(() => {
            audioElement.play().catch(e => {
              console.error('[WebRTC] Retry failed:', e);
            });
          }, 100);
        });
    }

    if (this.onRemoteStreamReady) {
      this.onRemoteStreamReady({ userId, stream });
    }
  }

  /**
   * Mute/unmute local audio
   */
  toggleMute() {
    if (!this.localStream) return false;

    this.isMuted = !this.isMuted;
    this.localStream.getAudioTracks().forEach((track) => {
      track.enabled = !this.isMuted;
    });

    console.log(`[WebRTC] Mute: ${this.isMuted}`);
    return this.isMuted;
  }

  /**
   * End active call
   */
  async endCall(userId) {
    console.log(`[WebRTC] Ending call with ${userId}`);

    try {
      // Notify remote peer
      this.socket.emit('call:end', {
        to: userId,
        from: this.socket.id,
      });

      // Close peer connection
      const peerConnection = this.peerConnections.get(userId);
      if (peerConnection) {
        peerConnection.close();
        this.peerConnections.delete(userId);
      }

      // Stop remote audio
      const audioElement = this.audioElements.get(userId);
      if (audioElement) {
        audioElement.pause();
        audioElement.srcObject = null;
        audioElement.remove();
        this.audioElements.delete(userId);
      }

      // Stop remote stream
      const remoteStream = this.remoteStreams.get(userId);
      if (remoteStream) {
        remoteStream.getTracks().forEach(track => track.stop());
        this.remoteStreams.delete(userId);
      }

      // Update state
      this.callState.delete(userId);
      
      if (this.currentCallUserId === userId) {
        this.isCallActive = false;
        this.currentCallUserId = null;
      }

      if (this.onCallEnded) {
        this.onCallEnded({ userId });
      }

    } catch (error) {
      console.error('[WebRTC] Error ending call:', error);
    }
  }

  /**
   * Handle remote peer rejecting call
   */
  handleCallRejected(data) {
    const { from } = data;
    console.log(`[WebRTC] Call rejected by ${from}`);

    this.cleanupCall(from);

    if (this.onCallEnded) {
      this.onCallEnded({ userId: from, reason: 'rejected' });
    }
  }

  /**
   * Handle remote peer ending call
   */
  handleRemoteCallEnd(data) {
    const { from } = data;
    console.log(`[WebRTC] Remote peer ended call: ${from}`);
    this.endCall(from);
  }

  /**
   * Handle user going offline
   */
  handleUserOffline(userId) {
    console.log(`[WebRTC] User offline: ${userId}`);
    if (this.currentCallUserId === userId) {
      this.endCall(userId);
    }
  }

  /**
   * Cleanup call resources
   */
  cleanupCall(userId) {
    const peerConnection = this.peerConnections.get(userId);
    if (peerConnection) {
      peerConnection.close();
      this.peerConnections.delete(userId);
    }

    const audioElement = this.audioElements.get(userId);
    if (audioElement) {
      audioElement.pause();
      audioElement.srcObject = null;
      audioElement.remove();
      this.audioElements.delete(userId);
    }

    const remoteStream = this.remoteStreams.get(userId);
    if (remoteStream) {
      remoteStream.getTracks().forEach(track => track.stop());
      this.remoteStreams.delete(userId);
    }

    this.callState.delete(userId);
  }

  /**
   * Stop local stream and cleanup
   */
  stopLocalStream() {
    if (this.localStream) {
      this.localStream.getTracks().forEach((track) => {
        track.stop();
      });
      this.localStream = null;
    }
  }

  /**
   * Get call state
   */
  getCallState(userId) {
    return this.callState.get(userId);
  }

  /**
   * Check if in active call
   */
  isInCall() {
    return this.isCallActive;
  }

  /**
   * Get current call user ID
   */
  getCurrentCallUserId() {
    return this.currentCallUserId;
  }
}

// Export for use in main script
if (typeof module !== 'undefined' && module.exports) {
  module.exports = VoiceCallManager;
}
