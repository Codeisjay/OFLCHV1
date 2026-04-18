class RunnerParticle {
  constructor(x, y, vx, vy, life = 30) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.life = life;
    this.maxLife = life;
    this.size = 3;
  }

  update() {
    this.x += this.vx;
    this.y += this.vy;
    this.vy += 0.3;
    this.life--;
  }

  draw(ctx) {
    const alpha = this.life / this.maxLife;
    ctx.fillStyle = `rgba(212, 175, 55, ${alpha})`;
    ctx.fillRect(this.x, this.y, this.size, this.size);
  }

  isAlive() {
    return this.life > 0;
  }
}

class RunnerPlayer {
  constructor(lane = 1) {
    this.lane = lane;
    this.x = 0;
    this.y = 0;
    this.width = 30;
    this.height = 40;
    this.velocityY = 0;
    this.isJumping = false;
    this.isSliding = false;
    this.slideDuration = 0;
    this.targetLane = lane;
    this.laneTransitionSpeed = 8;
    this.jumpPower = 15;
    this.gravity = 0.8;
    this.runAnimation = 0;
  }

  update(input) {
    if (input.left && this.targetLane > 0) this.targetLane = 0;
    if (input.middle && this.targetLane === 1) this.targetLane = 1;
    if (input.right && this.targetLane < 2) this.targetLane = 2;

    const targetX = this.targetLane * 120 + 45;
    this.x += (targetX - this.x) * 0.15;

    if (input.jump && !this.isJumping && !this.isSliding) {
      this.velocityY = -this.jumpPower;
      this.isJumping = true;
    }

    if (input.slide && !this.isSliding && !this.isJumping) {
      this.isSliding = true;
      this.slideDuration = 15;
    }

    this.velocityY += this.gravity;
    this.y += this.velocityY;

    if (this.y >= 0) {
      this.y = 0;
      this.velocityY = 0;
      this.isJumping = false;
    }

    if (this.isSliding) {
      this.slideDuration--;
      if (this.slideDuration <= 0) {
        this.isSliding = false;
      }
    }

    if (!this.isJumping && !this.isSliding) {
      this.runAnimation += 0.15;
    }
  }

  draw(ctx, offsetX, offsetY) {
    ctx.save();
    ctx.translate(this.x + offsetX, this.y + offsetY);

    if (this.isJumping) {
      ctx.fillStyle = '#FF6B35';
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FFB000';
      ctx.fillRect(-8, 5, 6, 12);
      ctx.fillRect(2, 5, 6, 12);
    } else if (this.isSliding) {
      ctx.fillStyle = '#FF6B35';
      ctx.fillRect(-15, -8, 30, 16);

      ctx.fillStyle = '#FFB000';
      ctx.fillRect(-18, -5, 10, 10);
      ctx.fillRect(8, -5, 10, 10);
    } else {
      ctx.fillStyle = '#FF6B35';
      ctx.fillRect(-10, -15, 20, 25);

      ctx.fillStyle = '#FFB000';
      const legOffset = Math.sin(this.runAnimation) * 5;
      ctx.fillRect(-6, 10, 5, 10 + legOffset);
      ctx.fillRect(1, 10, 5, 10 - legOffset);
    }

    ctx.restore();
  }

  getWidth() {
    return this.isSliding ? 30 : this.width;
  }

  getHeight() {
    return this.isSliding ? 15 : this.height;
  }

  getLaneX() {
    return this.targetLane;
  }
}

class Obstacle {
  constructor(type, lane, distance) {
    this.type = type;
    this.lane = lane;
    this.distance = distance;
    this.width = 100;
    this.height = 50;
  }

  draw(ctx, playerDistance, offsetX, offsetY, screenWidth) {
    const relativeDistance = this.distance - playerDistance;
    const perspective = 1 + relativeDistance / 500;
    const screenY = 200 - (relativeDistance / 500) * 80;
    const screenX = this.lane * 120 + 50 + offsetX;

    if (screenY > 450 || screenY < -100) return;

    const scaledWidth = this.width * perspective;
    const scaledHeight = this.height * perspective;
    const x = screenX - scaledWidth / 2;
    const y = screenY - scaledHeight / 2;

    if (this.type === 'wall') {
      ctx.fillStyle = '#8B4513';
      ctx.fillRect(x, y, scaledWidth, scaledHeight);
      ctx.strokeStyle = '#654321';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, scaledWidth, scaledHeight);

      ctx.fillStyle = '#A0522D';
      for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 2; j++) {
          ctx.fillRect(x + i * (scaledWidth / 3) + 5, y + j * (scaledHeight / 2) + 5, 10, 10);
        }
      }
    } else if (this.type === 'gap') {
      ctx.fillStyle = '#2C1810';
      ctx.fillRect(x, y + scaledHeight / 2, scaledWidth, scaledHeight / 2);
      ctx.strokeStyle = '#654321';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y + scaledHeight / 2, scaledWidth, scaledHeight / 2);
    } else if (this.type === 'low') {
      ctx.fillStyle = '#DAA520';
      ctx.fillRect(x, y + scaledHeight / 2, scaledWidth, scaledHeight / 2);
      ctx.strokeStyle = '#B8860B';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y + scaledHeight / 2, scaledWidth, scaledHeight / 2);
    }
  }
}

class Runner {
  constructor(containerId) {
    this.container = document.getElementById(containerId);
    if (!this.container) {
      console.error('Container not found:', containerId);
      return;
    }

    this.canvas = document.createElement('canvas');
    let w = this.container.clientWidth;
    let h = this.container.clientHeight;
    
    // Fallback if container size is 0
    if (w === 0) w = 800;
    if (h === 0) h = 600;
    
    this.canvas.width = w;
    this.canvas.height = h;
    this.canvas.style.display = 'block';
    this.canvas.style.width = '100%';
    this.canvas.style.height = '100%';
    this.canvas.style.background = '#FF9500';
    this.container.style.width = '100%';
    this.container.style.height = '100%';
    this.container.innerHTML = '';
    this.container.appendChild(this.canvas);

    this.ctx = this.canvas.getContext('2d');
    this.gameRunning = true;
    this.gamePaused = false;
    this.gameOver = false;

    this.player = new RunnerPlayer(1);
    this.player.x = 45;
    this.player.y = 0;

    this.inputHandler = new RunnerInputHandler();
    this.obstacles = [];
    this.particles = [];
    this.playerDistance = 0;
    this.score = 0;
    this.speed = 6;
    this.maxSpeed = 12;
    this.nextObstacleDistance = 300;
    this.obstacleSpacing = 250;
    this.gameStartTime = Date.now();
    this.lastFrameTime = Date.now();

    this.cameraZ = 0;
    this.scrollOffset = 0;

    window.addEventListener('resize', () => this.resize());
    window.addEventListener('keydown', (e) => {
      if (e.key === 'p' || e.key === 'P') this.togglePause();
      if (e.key === 'r' || e.key === 'R') this.restart();
    });

    console.log('Runner game initialized with canvas:', this.canvas.width, 'x', this.canvas.height);
    
    // Ensure canvas is properly sized before starting game loop
    if (this.canvas.width > 0 && this.canvas.height > 0) {
      this.gameLoop();
    } else {
      console.warn('Canvas size is 0, waiting for layout...');
      setTimeout(() => this.gameLoop(), 100);
    }
  }

  togglePause() {
    if (!this.gameOver) this.gamePaused = !this.gamePaused;
  }

  restart() {
    this.gameRunning = true;
    this.gamePaused = false;
    this.gameOver = false;
    this.player = new RunnerPlayer(1);
    this.player.x = 45;
    this.player.y = 0;
    this.obstacles = [];
    this.particles = [];
    this.playerDistance = 0;
    this.score = 0;
    this.speed = 6;
    this.nextObstacleDistance = 300;
    this.gameStartTime = Date.now();
  }

  resize() {
    const w = this.container.clientWidth || 800;
    const h = this.container.clientHeight || 600;
    this.canvas.width = w;
    this.canvas.height = h;
    console.log('Resized canvas to:', w, 'x', h);
  }

  generateObstacles() {
    while (this.nextObstacleDistance < this.playerDistance + 2000) {
      const types = ['wall', 'gap', 'low'];
      const weights = [0.4, 0.35, 0.25];
      const rand = Math.random();
      let type = 'wall';
      let cumulative = 0;
      for (let i = 0; i < weights.length; i++) {
        cumulative += weights[i];
        if (rand < cumulative) {
          type = types[i];
          break;
        }
      }

      const lane = Math.floor(Math.random() * 3);
      this.obstacles.push(new Obstacle(type, lane, this.nextObstacleDistance));
      this.nextObstacleDistance += this.obstacleSpacing + Math.random() * 150;
    }
  }

  checkCollisions() {
    const playerLeft = this.player.lane * 120;
    const playerRight = playerLeft + 120;
    const playerTop = this.player.y;
    const playerBottom = this.player.y + this.player.getHeight();

    for (let obstacle of this.obstacles) {
      if (obstacle.distance > this.playerDistance + 1000) continue;

      const obstacleLeft = obstacle.lane * 120;
      const obstacleRight = obstacleLeft + 120;
      const relDist = obstacle.distance - this.playerDistance;
      const perspective = 1 + relDist / 500;

      if (
        playerLeft < obstacleRight &&
        playerRight > obstacleLeft &&
        relDist > -50 &&
        relDist < 100
      ) {
        if (obstacle.type === 'wall') {
          if (!this.player.isJumping) {
            this.gameOver = true;
          }
        } else if (obstacle.type === 'gap') {
          if (this.player.y > 50) {
            this.gameOver = true;
          }
        } else if (obstacle.type === 'low') {
          if (!this.player.isSliding) {
            this.gameOver = true;
          }
        }
      }
    }
  }

  spawnDust() {
    for (let i = 0; i < 2; i++) {
      const vx = (Math.random() - 0.5) * 2 - this.speed * 0.5;
      const vy = Math.random() * 2 + 2;
      this.particles.push(new RunnerParticle(this.player.x + Math.random() * 10, 10, vx, vy, 20));
    }
  }

  drawBackground() {
    const gradient = this.ctx.createLinearGradient(0, 0, 0, this.canvas.height);
    gradient.addColorStop(0, '#FF9500');
    gradient.addColorStop(0.7, '#FFB84D');
    gradient.addColorStop(1, '#8B7355');
    this.ctx.fillStyle = gradient;
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    const spiralOffset = (this.playerDistance * 0.5) % 200;
    this.ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
    for (let i = -3; i < 5; i++) {
      this.ctx.fillRect(i * 200 - spiralOffset, 100, 150, 80);
    }

    const treeOffset = (this.playerDistance * 0.3) % 400;
    this.ctx.fillStyle = '#228B22';
    for (let i = -2; i < 6; i++) {
      const tx = i * 200 - treeOffset;
      this.ctx.fillRect(tx, 250, 40, 150);
      this.ctx.beginPath();
      this.ctx.moveTo(tx + 20, 200);
      this.ctx.lineTo(tx - 30, 280);
      this.ctx.lineTo(tx + 70, 280);
      this.ctx.closePath();
      this.ctx.fill();
    }
  }

  drawPath() {
    const pathY = 220;
    const tileSize = 100;
    const tileOffset = (this.playerDistance % tileSize);

    for (let i = -2; i < 10; i++) {
      const tileX = i * tileSize - tileOffset;
      this.ctx.fillStyle = i % 2 === 0 ? '#8B7355' : '#A0826D';
      this.ctx.fillRect(tileX, pathY, tileSize, 100);

      this.ctx.strokeStyle = '#654321';
      this.ctx.lineWidth = 2;
      this.ctx.strokeRect(tileX, pathY, tileSize, 100);
    }

    this.ctx.fillStyle = '#654321';
    for (let lane = 0; lane < 3; lane++) {
      const x = lane * 120 + 60;
      this.ctx.fillRect(x - 2, pathY, 4, 100);
    }
  }

  drawUI() {
    this.ctx.fillStyle = '#FFFFFF';
    this.ctx.font = 'bold 28px Arial';
    this.ctx.textAlign = 'center';
    this.ctx.fillText(`Score: ${this.score}`, this.canvas.width / 2, 50);

    this.ctx.font = '14px Arial';
    this.ctx.textAlign = 'left';
    this.ctx.fillText('Speed: ' + this.speed.toFixed(1), 10, 30);

    if (this.gamePaused) {
      this.ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
      this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
      this.ctx.fillStyle = '#FFFFFF';
      this.ctx.font = 'bold 48px Arial';
      this.ctx.textAlign = 'center';
      this.ctx.fillText('PAUSED', this.canvas.width / 2, this.canvas.height / 2);
      this.ctx.font = '20px Arial';
      this.ctx.fillText('Press P to Resume', this.canvas.width / 2, this.canvas.height / 2 + 50);
    }

    if (this.gameOver) {
      this.ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
      this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
      this.ctx.fillStyle = '#FF6B35';
      this.ctx.font = 'bold 48px Arial';
      this.ctx.textAlign = 'center';
      this.ctx.fillText('GAME OVER', this.canvas.width / 2, this.canvas.height / 2 - 60);
      this.ctx.fillStyle = '#FFB000';
      this.ctx.font = '32px Arial';
      this.ctx.fillText(`Final Score: ${this.score}`, this.canvas.width / 2, this.canvas.height / 2);
      this.ctx.fillStyle = '#FFFFFF';
      this.ctx.font = '18px Arial';
      this.ctx.fillText('Press R to Restart', this.canvas.width / 2, this.canvas.height / 2 + 60);
    }
  }

  gameLoop = () => {
    if (!this.gameRunning) return;

    const now = Date.now();
    const deltaTime = (now - this.lastFrameTime) / 16.67;
    this.lastFrameTime = now;

    this.ctx.fillStyle = '#FFFFFF';
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    this.drawBackground();
    this.drawPath();

    if (!this.gamePaused && !this.gameOver) {
      const input = this.inputHandler.update();

      this.speed += 0.002;
      if (this.speed > this.maxSpeed) this.speed = this.maxSpeed;

      this.playerDistance += this.speed;
      this.score = Math.floor(this.playerDistance / 10);

      this.player.update(input);
      this.generateObstacles();
      this.checkCollisions();

      if (Math.random() < 0.3) this.spawnDust();

      this.obstacles = this.obstacles.filter(o => o.distance > this.playerDistance - 500);
    }

    this.particles = this.particles.filter(p => {
      p.update();
      return p.isAlive();
    });

    for (let obstacle of this.obstacles) {
      obstacle.draw(this.ctx, this.playerDistance, 0, 0, this.canvas.width);
    }

    for (let particle of this.particles) {
      particle.draw(this.ctx);
    }

    this.player.draw(this.ctx, 0, 220);
    this.drawUI();

    requestAnimationFrame(this.gameLoop);
  };

  stop() {
    this.gameRunning = false;
  }
}

class RunnerInputHandler {
  constructor() {
    this.keys = {};
    this.input = { left: false, middle: false, right: false, jump: false, slide: false };

    document.addEventListener('keydown', (e) => {
      this.keys[e.key.toLowerCase()] = true;
    });

    document.addEventListener('keyup', (e) => {
      this.keys[e.key.toLowerCase()] = false;
    });
  }

  update() {
    this.input.left = this.keys['arrowleft'] || this.keys['a'];
    this.input.right = this.keys['arrowright'] || this.keys['d'];
    this.input.middle = !this.input.left && !this.input.right;
    this.input.jump = this.keys['arrowup'] || this.keys['w'] || this.keys[' '];
    this.input.slide = this.keys['arrowdown'] || this.keys['s'];
    return this.input;
  }
}

function initRunnerGame(containerId) {
  return new Runner(containerId);
}
