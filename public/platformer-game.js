class Player {
  constructor(x, y, jumpPower = 12) {
    this.x = x;
    this.y = y;
    this.width = 16;
    this.height = 16;
    this.velocityX = 0;
    this.velocityY = 0;
    this.speed = 5;
    this.jumpPower = jumpPower;
    this.isJumping = false;
    this.dashCooldown = 0;
    this.dashDuration = 0;
    this.dashPower = 15;
    this.color = '#FF8800';
    this.checkpointX = x;
    this.checkpointY = y;
  }

  update(input, gravity = 0.6) {
    if (this.dashDuration > 0) {
      this.dashDuration--;
      if (input.left) this.velocityX = -this.dashPower;
      if (input.right) this.velocityX = this.dashPower;
    } else {
      if (input.left) this.velocityX = -this.speed;
      else if (input.right) this.velocityX = this.speed;
      else this.velocityX *= 0.8;
    }

    if (input.dash && this.dashCooldown === 0) {
      this.dashDuration = 8;
      this.dashCooldown = 30;
    }

    if (this.dashCooldown > 0) this.dashCooldown--;

    this.velocityY += gravity;
    this.velocityY = Math.min(this.velocityY, 15);

    this.x += this.velocityX;
    this.y += this.velocityY;
  }

  draw(ctx, cameraX, cameraY) {
    const screenX = this.x - cameraX;
    const screenY = this.y - cameraY;
    ctx.fillStyle = this.color;
    ctx.fillRect(screenX, screenY, this.width, this.height);

    if (this.dashDuration > 0) {
      ctx.fillStyle = 'rgba(255, 136, 0, 0.4)';
      ctx.fillRect(screenX - 4, screenY - 4, this.width + 8, this.height + 8);
    }
  }

  jump() {
    if (!this.isJumping) {
      this.velocityY = -this.jumpPower;
      this.isJumping = true;
    }
  }

  setCheckpoint() {
    this.checkpointX = this.x;
    this.checkpointY = this.y;
  }

  respawn() {
    this.x = this.checkpointX;
    this.y = this.checkpointY;
    this.velocityX = 0;
    this.velocityY = 0;
  }
}

class PhysicsSystem {
  static checkCollision(player, platform) {
    return (
      player.x < platform.x + platform.width &&
      player.x + player.width > platform.x &&
      player.y < platform.y + platform.height &&
      player.y + player.height > platform.y
    );
  }

  static resolveCollision(player, platform) {
    const overlapLeft = player.x + player.width - platform.x;
    const overlapRight = platform.x + platform.width - player.x;
    const overlapTop = player.y + player.height - platform.y;
    const overlapBottom = platform.y + platform.height - player.y;

    const minOverlap = Math.min(overlapLeft, overlapRight, overlapTop, overlapBottom);

    if (minOverlap === overlapTop && player.velocityY >= 0) {
      player.y = platform.y - player.height;
      player.velocityY = 0;
      player.isJumping = false;
    } else if (minOverlap === overlapBottom && player.velocityY < 0) {
      player.y = platform.y + platform.height;
      player.velocityY = 0;
    } else if (minOverlap === overlapLeft && player.velocityX > 0) {
      player.x = platform.x - player.width;
    } else if (minOverlap === overlapRight && player.velocityX < 0) {
      player.x = platform.x + platform.width;
    }
  }
}

class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.cameraX = 0;
    this.cameraY = 0;
  }

  updateCamera(player, canvasWidth, canvasHeight) {
    const targetX = player.x - canvasWidth / 4;
    const targetY = player.y - canvasHeight / 3;
    this.cameraX += (targetX - this.cameraX) * 0.1;
    this.cameraY += (targetY - this.cameraY) * 0.1;
  }

  drawBackground(width, height) {
    const gradient = this.ctx.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, '#E8E8E8');
    gradient.addColorStop(1, '#D0D0D0');
    this.ctx.fillStyle = gradient;
    this.ctx.fillRect(0, 0, width, height);

    this.ctx.fillStyle = 'rgba(180, 180, 180, 0.15)';
    const parallaxOffset1 = (this.cameraX * 0.3) % 400;
    const parallaxOffset2 = (this.cameraX * 0.5) % 300;

    for (let i = -2; i < width / 200 + 2; i++) {
      this.ctx.fillRect(
        i * 200 - parallaxOffset1,
        height * 0.2,
        150,
        80
      );
      this.ctx.fillRect(
        i * 300 - parallaxOffset2,
        height * 0.5,
        200,
        100
      );
    }
  }

  drawPlatforms(platforms) {
    this.ctx.fillStyle = '#333333';
    platforms.forEach(platform => {
      const screenX = platform.x - this.cameraX;
      const screenY = platform.y - this.cameraY;
      this.ctx.fillRect(screenX, screenY, platform.width, platform.height);
      
      this.ctx.strokeStyle = '#555555';
      this.ctx.lineWidth = 1;
      this.ctx.strokeRect(screenX, screenY, platform.width, platform.height);
    });
  }

  drawUI(player, currentLevel, levelName) {
    this.ctx.fillStyle = '#333333';
    this.ctx.font = 'bold 14px Arial';
    this.ctx.fillText(`Level ${currentLevel + 1}: ${levelName}`, 10, 20);
    
    this.ctx.font = '12px Arial';
    this.ctx.fillText(`Dash: ${player.dashCooldown > 0 ? '⏳' : '✓'}`, 10, 40);
    this.ctx.fillText(`Height: ${Math.max(0, Math.floor(player.checkpointY - player.y) / 10)}`, 10, 55);
    
    // Progress indicator
    this.ctx.fillStyle = 'rgba(0, 0, 0, 0.1)';
    this.ctx.fillRect(10, 65, 200, 20);
    this.ctx.fillStyle = '#FF8800';
    this.ctx.fillRect(10, 65, Math.min(200, (this.cameraX / 50) % 200), 20);
    this.ctx.fillStyle = '#333333';
    this.ctx.font = '10px Arial';
    this.ctx.fillText('Progress →', 15, 78);
  }

  drawFinishLine(finishX, finishY) {
    const screenX = finishX - this.cameraX;
    const screenY = finishY - this.cameraY;
    
    // Draw finish line flag
    this.ctx.fillStyle = '#00DD00';
    this.ctx.fillRect(screenX - 2, screenY - 60, 4, 60);
    
    // Draw flag area
    this.ctx.fillStyle = '#FF0000';
    this.ctx.beginPath();
    this.ctx.moveTo(screenX + 2, screenY - 60);
    this.ctx.lineTo(screenX + 2, screenY - 50);
    this.ctx.lineTo(screenX + 40, screenY - 55);
    this.ctx.closePath();
    this.ctx.fill();
    
    // Label
    this.ctx.fillStyle = '#00DD00';
    this.ctx.font = 'bold 12px Arial';
    this.ctx.fillText('FINISH', screenX - 20, screenY - 65);
  }

  clear() {
    this.ctx.fillStyle = '#FFFFFF';
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
  }
}

class InputHandler {
  constructor() {
    this.keys = {};
    this.input = { left: false, right: false, jump: false, dash: false };

    document.addEventListener('keydown', (e) => {
      this.keys[e.key.toLowerCase()] = true;
      if (e.key === ' ') e.preventDefault();
    });

    document.addEventListener('keyup', (e) => {
      this.keys[e.key.toLowerCase()] = false;
    });
  }

  update() {
    this.input.left = this.keys['a'] || this.keys['arrowleft'];
    this.input.right = this.keys['d'] || this.keys['arrowright'];
    this.input.jump = this.keys[' '] || this.keys['w'] || this.keys['arrowup'];
    this.input.dash = this.keys['shift'] || this.keys['e'];
    return this.input;
  }
}

// LEVEL DEFINITIONS - Three difficulty levels
const LEVELS = {
  EASY: {
    name: 'Easy - Getting Started',
    gravity: 0.5,
    platforms: [
      { x: 0, y: 500, width: 800, height: 40 },      // Start
      { x: 200, y: 450, width: 250, height: 20 },
      { x: 600, y: 420, width: 250, height: 20 },
      { x: 1000, y: 390, width: 250, height: 20 },
      { x: 1400, y: 360, width: 250, height: 20 },
      { x: 1800, y: 330, width: 250, height: 20 },
      { x: 2200, y: 300, width: 250, height: 20 },
      { x: 2600, y: 270, width: 250, height: 20 },
      { x: 3000, y: 240, width: 250, height: 20 },
      { x: 3400, y: 200, width: 300, height: 20 },   // Finish
    ],
    jumpPower: 12,
    speed: 5,
    finishX: 3500,
    finishY: 150
  },
  MEDIUM: {
    name: 'Medium - Challenge Yourself',
    gravity: 0.6,
    platforms: [
      { x: 0, y: 500, width: 600, height: 40 },      // Start
      { x: 150, y: 450, width: 180, height: 18 },
      { x: 450, y: 420, width: 180, height: 18 },
      { x: 750, y: 380, width: 200, height: 18 },
      { x: 100, y: 340, width: 150, height: 18 },
      { x: 400, y: 300, width: 180, height: 18 },
      { x: 750, y: 260, width: 170, height: 18 },
      { x: 200, y: 220, width: 150, height: 18 },
      { x: 550, y: 180, width: 180, height: 18 },
      { x: 900, y: 140, width: 180, height: 18 },
      { x: 300, y: 100, width: 200, height: 18 },
      { x: 700, y: 60, width: 150, height: 18 },
      { x: 1100, y: 20, width: 300, height: 18 },    // Finish
    ],
    jumpPower: 12,
    speed: 5,
    finishX: 1200,
    finishY: -50
  },
  HARD: {
    name: 'Hard - Master Level',
    gravity: 0.7,
    platforms: [
      { x: 0, y: 500, width: 400, height: 40 },      // Start
      { x: 100, y: 450, width: 120, height: 16 },
      { x: 280, y: 410, width: 130, height: 16 },
      { x: 500, y: 370, width: 100, height: 16 },
      { x: 50, y: 330, width: 110, height: 16 },
      { x: 250, y: 290, width: 120, height: 16 },
      { x: 500, y: 250, width: 100, height: 16 },
      { x: 150, y: 210, width: 130, height: 16 },
      { x: 400, y: 170, width: 120, height: 16 },
      { x: 650, y: 150, width: 100, height: 16 },
      { x: 200, y: 110, width: 110, height: 16 },
      { x: 500, y: 70, width: 100, height: 16 },
      { x: 800, y: 30, width: 120, height: 16 },
      { x: 300, y: -20, width: 350, height: 20 },    // Finish
    ],
    jumpPower: 11,
    speed: 5,
    finishX: 450,
    finishY: -100
  }
};

const LEVEL_DATA = LEVELS.EASY.platforms;

class PlatformerGame {
  constructor(containerId) {
    this.container = document.getElementById(containerId);
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.container.clientWidth;
    this.canvas.height = this.container.clientHeight;
    this.canvas.style.display = 'block';
    this.canvas.style.background = '#FFFFFF';
    this.container.appendChild(this.canvas);

    this.currentLevelIndex = null;
    this.player = null;
    this.renderer = new Renderer(this.canvas);
    this.inputHandler = new InputHandler();
    this.platforms = [];
    this.gameRunning = false;
    this.lastJumpInput = false;
    this.gameWon = false;
    this.levelComplete = false;
    this.completedLevels = [];
    
    window.addEventListener('resize', () => this.resize());
    this.showLevelSelection();
  }

  showLevelSelection() {
    // Draw level selection screen
    const ctx = this.renderer.ctx;
    ctx.fillStyle = '#F5F5F5';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    
    ctx.fillStyle = '#333333';
    ctx.font = 'bold 32px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('🎮 Platformer Game', this.canvas.width / 2, 60);
    
    ctx.font = 'bold 20px Arial';
    ctx.fillText('Select Difficulty Level', this.canvas.width / 2, 120);
    
    // Create level buttons
    const levels = [
      { name: 'Easy - Getting Started', index: 0, color: '#00AA00' },
      { name: 'Medium - Challenge Yourself', index: 1, color: '#FF8800' },
      { name: 'Hard - Master Level', index: 2, color: '#DD0000' }
    ];
    
    const buttonWidth = 300;
    const buttonHeight = 60;
    const spacing = 100;
    
    levels.forEach((level, i) => {
      const y = 200 + i * spacing;
      const x = (this.canvas.width - buttonWidth) / 2;
      
      // Button background
      ctx.fillStyle = level.color;
      ctx.fillRect(x, y, buttonWidth, buttonHeight);
      
      // Button text
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 16px Arial';
      ctx.textAlign = 'center';
      ctx.fillText(level.name, this.canvas.width / 2, y + 40);
      
      // Store button for click detection
      if (!this.levelButtons) this.levelButtons = [];
      this.levelButtons[i] = { x, y, width: buttonWidth, height: buttonHeight, index: i };
    });
    
    ctx.fillStyle = '#999999';
    ctx.font = '12px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('Click on a level or press 1/2/3 keys', this.canvas.width / 2, this.canvas.height - 20);
    
    // Add keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      if (e.key === '1') this.startLevel(0);
      if (e.key === '2') this.startLevel(1);
      if (e.key === '3') this.startLevel(2);
    });
    
    // Add click detection
    this.canvas.addEventListener('click', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      
      this.levelButtons.forEach(btn => {
        if (x >= btn.x && x <= btn.x + btn.width && y >= btn.y && y <= btn.y + btn.height) {
          this.startLevel(btn.index);
        }
      });
    });
  }

  startLevel(levelIndex) {
    const levelKey = Object.keys(LEVELS)[levelIndex];
    const levelData = LEVELS[levelKey];
    
    this.currentLevelIndex = levelIndex;
    this.player = new Player(50, 400, levelData.jumpPower);
    this.platforms = levelData.platforms.map(p => ({ ...p }));
    this.gameRunning = true;
    this.levelComplete = false;
    this.gameWon = false;
    this.finishX = levelData.finishX;
    this.finishY = levelData.finishY;
    this.levelGravity = levelData.gravity;
    this.levelName = levelData.name;
    
    // Remove old event listeners and add new modal click handler
    this.canvas.removeEventListener('click', this.modalClickHandler);
    this.modalClickHandler = (e) => {
      if (!this.levelComplete) return;
      
      const rect = this.canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      
      const modalWidth = 400;
      const modalHeight = 280;
      const modalX = (this.canvas.width - modalWidth) / 2;
      const modalY = (this.canvas.height - modalHeight) / 2;
      const buttonWidth = 140;
      const buttonHeight = 40;
      const buttonY = modalY + 150;
      
      const canCompleteNext = this.currentLevelIndex < 2;
      
      if (canCompleteNext) {
        // Next Level button
        if (x >= modalX + 30 && x <= modalX + 30 + buttonWidth && y >= buttonY && y <= buttonY + buttonHeight) {
          this.startLevel(this.currentLevelIndex + 1);
        }
        // Retry button
        if (x >= modalX + 230 && x <= modalX + 230 + buttonWidth && y >= buttonY && y <= buttonY + buttonHeight) {
          this.startLevel(this.currentLevelIndex);
        }
      } else {
        // Back Menu button
        if (x >= modalX + 130 && x <= modalX + 130 + buttonWidth && y >= buttonY && y <= buttonY + buttonHeight) {
          this.gameRunning = false;
          this.levelButtons = [];
          this.showLevelSelection();
        }
      }
    };
    
    this.canvas.addEventListener('click', this.modalClickHandler);
    
    this.gameLoop();
  }

  resize() {
    this.canvas.width = this.container.clientWidth;
    this.canvas.height = this.container.clientHeight;
  }

  checkLevelCompletion() {
    const finishRadius = 50;
    const distToFinish = Math.sqrt(
      Math.pow(this.player.x - this.finishX, 2) + 
      Math.pow(this.player.y - this.finishY, 2)
    );
    
    if (distToFinish < finishRadius) {
      this.levelComplete = true;
      if (!this.completedLevels.includes(this.currentLevelIndex)) {
        this.completedLevels.push(this.currentLevelIndex);
      }
    }
  }

  showLevelComplete() {
    const ctx = this.renderer.ctx;
    const canCompleteNext = this.currentLevelIndex < 2;
    
    // Semi-transparent overlay
    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    
    // Modal box
    const modalWidth = 400;
    const modalHeight = 280;
    const modalX = (this.canvas.width - modalWidth) / 2;
    const modalY = (this.canvas.height - modalHeight) / 2;
    
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(modalX, modalY, modalWidth, modalHeight);
    
    // Title
    ctx.fillStyle = '#00DD00';
    ctx.font = 'bold 32px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('🎉 Level Complete!', this.canvas.width / 2, modalY + 50);
    
    // Level info
    ctx.fillStyle = '#333333';
    ctx.font = 'bold 16px Arial';
    ctx.fillText(`Level ${this.currentLevelIndex + 1}: ${this.levelName}`, this.canvas.width / 2, modalY + 100);
    
    // Buttons
    const buttonWidth = 140;
    const buttonHeight = 40;
    const buttonY = modalY + 150;
    const spacing = 20;
    
    if (canCompleteNext) {
      // Next Level button
      ctx.fillStyle = '#00AA00';
      ctx.fillRect(modalX + 30, buttonY, buttonWidth, buttonHeight);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 14px Arial';
      ctx.textAlign = 'center';
      ctx.fillText('Next Level', modalX + 100, buttonY + 28);
      
      // Retry button
      ctx.fillStyle = '#FF8800';
      ctx.fillRect(modalX + 230, buttonY, buttonWidth, buttonHeight);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText('Retry', modalX + 300, buttonY + 28);
    } else {
      // You won! Restart button
      ctx.fillStyle = '#0066DD';
      ctx.fillRect(modalX + 130, buttonY, buttonWidth, buttonHeight);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 14px Arial';
      ctx.textAlign = 'center';
      ctx.fillText('Back Menu', modalX + 200, buttonY + 28);
    }
    
    // Instructions
    ctx.fillStyle = '#666666';
    ctx.font = '12px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('Click buttons or press N(ext) / R(etry) / M(enu)', this.canvas.width / 2, modalY + 240);
  }

  gameLoop = () => {
    if (!this.gameRunning) return;

    this.renderer.clear();
    this.renderer.drawBackground(this.canvas.width, this.canvas.height);

    const input = this.inputHandler.update();

    if (input.jump && !this.lastJumpInput) {
      this.player.jump();
    }
    this.lastJumpInput = input.jump;

    this.player.update(input, this.levelGravity);

    this.platforms.forEach(platform => {
      if (PhysicsSystem.checkCollision(this.player, platform)) {
        PhysicsSystem.resolveCollision(this.player, platform);
      }
    });

    if (this.player.y > this.canvas.height + 200) {
      this.player.respawn();
    }

    let onPlatform = false;
    this.platforms.forEach(platform => {
      if (
        this.player.x < platform.x + platform.width &&
        this.player.x + this.player.width > platform.x &&
        this.player.y + this.player.height <= platform.y + 5 &&
        this.player.y + this.player.height >= platform.y - 5
      ) {
        onPlatform = true;
        if (this.player.y !== this.player.checkpointY || this.player.x !== this.player.checkpointX) {
          this.player.setCheckpoint();
        }
      }
    });

    if (!onPlatform && !this.player.isJumping) {
      this.player.isJumping = true;
    }

    this.renderer.updateCamera(this.player, this.canvas.width, this.canvas.height);
    this.renderer.drawPlatforms(this.platforms);
    this.renderer.drawFinishLine(this.finishX, this.finishY);
    this.player.draw(this.renderer.ctx, this.renderer.cameraX, this.renderer.cameraY);
    this.renderer.drawUI(this.player, this.currentLevelIndex, this.levelName);

    if (!this.levelComplete) {
      this.checkLevelCompletion();
    } else {
      this.showLevelComplete();
      
      // Keyboard controls to continue
      if (this.inputHandler.keys['n'] || this.inputHandler.keys['N']) {
        this.inputHandler.keys['n'] = false;
        this.inputHandler.keys['N'] = false;
        if (this.currentLevelIndex < 2) {
          this.startLevel(this.currentLevelIndex + 1);
        }
      } else if (this.inputHandler.keys['r'] || this.inputHandler.keys['R']) {
        this.inputHandler.keys['r'] = false;
        this.inputHandler.keys['R'] = false;
        this.startLevel(this.currentLevelIndex);
      } else if (this.inputHandler.keys['m'] || this.inputHandler.keys['M']) {
        this.inputHandler.keys['m'] = false;
        this.inputHandler.keys['M'] = false;
        this.gameRunning = false;
        this.levelButtons = [];
        this.showLevelSelection();
        return;
      }
    }

    requestAnimationFrame(this.gameLoop);
  };

  stop() {
    this.gameRunning = false;
  }
}

function initPlatformerGame(containerId) {
  return new PlatformerGame(containerId);
}
