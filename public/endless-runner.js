class SimplePlayer {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.width = 25;
    this.height = 35;
    this.velocityY = 0;
    this.isJumping = false;
    this.isSliding = false;
    this.slideDuration = 0;
    this.jumpPower = 14;
    this.gravity = 0.6;
    this.bounceAmount = 2;
    this.bouncePhase = 0;
    this.color = '#FF5722';
  }

  update(input, groundY) {
    if (input.jump && !this.isJumping && !this.isSliding) {
      this.velocityY = -this.jumpPower;
      this.isJumping = true;
    }

    if (input.slide && !this.isSliding && !this.isJumping) {
      this.isSliding = true;
      this.slideDuration = 12;
    }

    this.velocityY += this.gravity;
    this.y += this.velocityY;

    if (this.y >= groundY) {
      this.y = groundY;
      this.velocityY = 0;
      this.isJumping = false;
    }

    if (this.isSliding) {
      this.slideDuration--;
      if (this.slideDuration <= 0) {
        this.isSliding = false;
      }
    }

    if (!this.isJumping) {
      this.bouncePhase += 0.1;
    }
  }

  draw(ctx, groundY) {
    let bounceY = 0;
    if (!this.isJumping) {
      bounceY = Math.sin(this.bouncePhase) * this.bounceAmount;
    }

    ctx.save();
    ctx.fillStyle = this.color;

    if (this.isSliding) {
      ctx.fillRect(this.x, this.y + bounceY + 15, this.width, 20);
    } else {
      ctx.fillRect(this.x, this.y + bounceY, this.width, this.height);
    }

    ctx.restore();
  }

  getCollisionBox() {
    const box = {
      x: this.x,
      y: this.y,
      width: this.width,
      height: this.isSliding ? 20 : this.height
    };
    if (this.isSliding) {
      box.y += 15;
    }
    return box;
  }
}

class SimpleObstacle {
  constructor(x, y, type, groundY) {
    this.x = x;
    this.y = y;
    this.type = type;
    this.width = 30;
    this.height = type === 'block' ? 50 : 15;
    this.groundY = groundY;
    this.color = type === 'block' ? '#2C2C2C' : '#1B5E20';
  }

  update(speed) {
    this.x -= speed;
  }

  draw(ctx) {
    ctx.fillStyle = this.color;
    ctx.fillRect(this.x, this.y, this.width, this.height);

    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 1;
    ctx.strokeRect(this.x, this.y, this.width, this.height);
  }

  isOffScreen(screenWidth) {
    return this.x < -this.width;
  }

  getCollisionBox() {
    return {
      x: this.x,
      y: this.y,
      width: this.width,
      height: this.height
    };
  }
}

class SimpleCoin {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.width = 15;
    this.height = 15;
    this.rotation = 0;
    this.collected = false;
  }

  update(speed) {
    this.x -= speed;
    this.rotation += 0.1;
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x + this.width / 2, this.y + this.height / 2);
    ctx.rotate(this.rotation);

    ctx.fillStyle = '#FFD700';
    ctx.beginPath();
    ctx.arc(0, 0, this.width / 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#FFA500';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.restore();
  }

  isOffScreen(screenWidth) {
    return this.x < -this.width;
  }

  getCollisionBox() {
    return {
      x: this.x,
      y: this.y,
      width: this.width,
      height: this.height
    };
  }
}

class SimpleParticle {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.velocityX = (Math.random() - 0.5) * 4;
    this.velocityY = -Math.random() * 3 - 1;
    this.life = 30;
    this.maxLife = 30;
    this.size = 4;
  }

  update() {
    this.x += this.velocityX;
    this.y += this.velocityY;
    this.velocityY += 0.2;
    this.life--;
  }

  draw(ctx) {
    const alpha = this.life / this.maxLife;
    ctx.fillStyle = `rgba(200, 150, 100, ${alpha})`;
    ctx.fillRect(this.x - this.size / 2, this.y - this.size / 2, this.size, this.size);
  }

  isAlive() {
    return this.life > 0;
  }
}

class EndlessRunner {
  constructor(containerId) {
    this.container = document.getElementById(containerId);
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.container.clientWidth || 800;
    this.canvas.height = this.container.clientHeight || 600;
    this.canvas.style.display = 'block';
    this.canvas.style.width = '100%';
    this.canvas.style.height = '100%';
    this.canvas.style.backgroundColor = '#E3F2FD';
    
    this.container.innerHTML = '';
    this.container.appendChild(this.canvas);

    this.ctx = this.canvas.getContext('2d');

    this.gameRunning = true;
    this.gameOver = false;
    this.gamePaused = false;

    this.groundY = this.canvas.height * 0.75;
    this.player = new SimplePlayer(100, this.groundY);

    this.obstacles = [];
    this.coins = [];
    this.particles = [];

    this.speed = 6;
    this.maxSpeed = 10;
    this.score = 0;
    this.coinScore = 0;
    this.distance = 0;

    this.nextObstacleDistance = 0;
    this.nextCoinDistance = 0;
    this.spawnDistanceCounter = 0;

    this.input = { jump: false, slide: false };
    this.lastJumpInput = false;
    this.lastSlideInput = false;

    this.parallaxOffset = 0;

    this.setupInput();
    window.addEventListener('resize', () => this.resize());

    this.gameLoop();
  }

  setupInput() {
    document.addEventListener('keydown', (e) => {
      if (e.code === 'Space') {
        e.preventDefault();
        this.input.jump = true;
      }
      if (e.code === 'ArrowDown') {
        e.preventDefault();
        this.input.slide = true;
      }
      if (e.key === 'r' || e.key === 'R') {
        this.restart();
      }
      if (e.key === 'p' || e.key === 'P') {
        this.gamePaused = !this.gamePaused;
      }
    });

    document.addEventListener('keyup', (e) => {
      if (e.code === 'Space') {
        this.input.jump = false;
      }
      if (e.code === 'ArrowDown') {
        this.input.slide = false;
      }
    });
  }

  resize() {
    const w = this.container.clientWidth || 800;
    const h = this.container.clientHeight || 600;
    this.canvas.width = w;
    this.canvas.height = h;
    this.groundY = h * 0.75;
  }

  generateObstacles() {
    if (this.distance > this.nextObstacleDistance) {
      const type = Math.random() > 0.4 ? 'block' : 'lowbar';
      const y = type === 'block' ? this.groundY - 50 : this.groundY - 15;
      this.obstacles.push(new SimpleObstacle(this.canvas.width, y, type, this.groundY));
      this.nextObstacleDistance += 120 + Math.random() * 80;
    }

    if (this.distance > this.nextCoinDistance) {
      const y = this.groundY - 60;
      this.coins.push(new SimpleCoin(this.canvas.width, y));
      this.nextCoinDistance += 80 + Math.random() * 60;
    }
  }

  checkCollisions() {
    const playerBox = this.player.getCollisionBox();

    for (let obstacle of this.obstacles) {
      const obstacleBox = obstacle.getCollisionBox();
      if (
        playerBox.x < obstacleBox.x + obstacleBox.width &&
        playerBox.x + playerBox.width > obstacleBox.x &&
        playerBox.y < obstacleBox.y + obstacleBox.height &&
        playerBox.y + playerBox.height > obstacleBox.y
      ) {
        this.gameOver = true;
      }
    }

    for (let i = this.coins.length - 1; i >= 0; i--) {
      const coin = this.coins[i];
      const coinBox = coin.getCollisionBox();
      if (
        playerBox.x < coinBox.x + coinBox.width &&
        playerBox.x + playerBox.width > coinBox.x &&
        playerBox.y < coinBox.y + coinBox.height &&
        playerBox.y + playerBox.height > coinBox.y
      ) {
        this.coins.splice(i, 1);
        this.coinScore += 10;
      }
    }
  }

  spawnDust() {
    for (let i = 0; i < 2; i++) {
      this.particles.push(new SimpleParticle(this.player.x, this.groundY + 5));
    }
  }

  update() {
    if (this.gameOver || this.gamePaused) return;

    this.player.update(this.input, this.groundY);
    this.speed += 0.001;
    if (this.speed > this.maxSpeed) this.speed = this.maxSpeed;

    this.distance += this.speed;
    this.score = Math.floor(this.distance / 10) + this.coinScore;

    this.generateObstacles();

    this.obstacles.forEach(obstacle => obstacle.update(this.speed));
    this.coins.forEach(coin => coin.update(this.speed));
    this.particles.forEach(particle => particle.update());

    this.obstacles = this.obstacles.filter(o => !o.isOffScreen(this.canvas.width));
    this.coins = this.coins.filter(c => !c.isOffScreen(this.canvas.width));
    this.particles = this.particles.filter(p => p.isAlive());

    this.checkCollisions();

    if (Math.random() < 0.2) {
      this.spawnDust();
    }

    this.parallaxOffset -= this.speed * 0.3;
  }

  drawBackground() {
    const gradient = this.ctx.createLinearGradient(0, 0, 0, this.canvas.height);
    gradient.addColorStop(0, '#87CEEB');
    gradient.addColorStop(1, '#E0F6FF');
    this.ctx.fillStyle = gradient;
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    this.ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
    const cloudSpacing = 150;
    const cloudOffset = (this.parallaxOffset * 0.5) % cloudSpacing;
    for (let i = -2; i < this.canvas.width / cloudSpacing + 2; i++) {
      const x = i * cloudSpacing - cloudOffset;
      this.drawCloud(x, 50, 40);
      this.drawCloud(x + cloudSpacing * 0.5, 150, 50);
    }
  }

  drawCloud(x, y, size) {
    this.ctx.beginPath();
    this.ctx.arc(x, y, size, 0, Math.PI * 2);
    this.ctx.arc(x + size, y, size, 0, Math.PI * 2);
    this.ctx.arc(x + size * 2, y, size, 0, Math.PI * 2);
    this.ctx.fill();
  }

  drawGround() {
    this.ctx.fillStyle = '#8D6E63';
    this.ctx.fillRect(0, this.groundY, this.canvas.width, this.canvas.height);

    this.ctx.fillStyle = '#A1887F';

    const tileWidth = 80;
    const tileOffset = (this.parallaxOffset) % tileWidth;
    for (let i = -1; i < this.canvas.width / tileWidth + 1; i++) {
      const x = i * tileWidth - tileOffset;
      this.ctx.fillRect(x, this.groundY, tileWidth / 2, this.canvas.height);
    }

    this.ctx.strokeStyle = '#654321';
    this.ctx.lineWidth = 2;
    this.ctx.beginPath();
    this.ctx.moveTo(0, this.groundY);
    this.ctx.lineTo(this.canvas.width, this.groundY);
    this.ctx.stroke();
  }

  draw() {
    this.drawBackground();
    this.drawGround();

    this.obstacles.forEach(o => o.draw(this.ctx));
    this.coins.forEach(c => c.draw(this.ctx));
    this.particles.forEach(p => p.draw(this.ctx));

    this.player.draw(this.ctx, this.groundY);

    this.drawUI();
  }

  drawUI() {
    this.ctx.fillStyle = '#000000';
    this.ctx.font = 'bold 32px Arial';
    this.ctx.textAlign = 'center';
    this.ctx.fillText(`Score: ${this.score}`, this.canvas.width / 2, 50);

    if (this.gamePaused) {
      this.ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
      this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
      this.ctx.fillStyle = '#FFFFFF';
      this.ctx.font = 'bold 48px Arial';
      this.ctx.fillText('PAUSED', this.canvas.width / 2, this.canvas.height / 2);
      this.ctx.font = '20px Arial';
      this.ctx.fillText('Press P to Resume', this.canvas.width / 2, this.canvas.height / 2 + 50);
    }

    if (this.gameOver) {
      this.ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
      this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
      this.ctx.fillStyle = '#FF5722';
      this.ctx.font = 'bold 48px Arial';
      this.ctx.textAlign = 'center';
      this.ctx.fillText('GAME OVER', this.canvas.width / 2, this.canvas.height / 2 - 40);
      this.ctx.fillStyle = '#FFFFFF';
      this.ctx.font = '28px Arial';
      this.ctx.fillText(`Final Score: ${this.score}`, this.canvas.width / 2, this.canvas.height / 2 + 20);
      this.ctx.font = '18px Arial';
      this.ctx.fillText('Press R to Restart', this.canvas.width / 2, this.canvas.height / 2 + 70);
    }
  }

  restart() {
    this.gameRunning = true;
    this.gameOver = false;
    this.gamePaused = false;
    this.player = new SimplePlayer(100, this.groundY);
    this.obstacles = [];
    this.coins = [];
    this.particles = [];
    this.speed = 6;
    this.score = 0;
    this.coinScore = 0;
    this.distance = 0;
    this.nextObstacleDistance = 200;
    this.nextCoinDistance = 150;
    this.parallaxOffset = 0;
  }

  gameLoop = () => {
    if (!this.gameRunning) return;

    this.update();
    this.draw();

    requestAnimationFrame(this.gameLoop);
  };

  stop() {
    this.gameRunning = false;
  }
}

function initEndlessRunner(containerId) {
  return new EndlessRunner(containerId);
}
