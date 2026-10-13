class CandyCrushGame {
  constructor(containerId) {
    this.container = document.getElementById(containerId);
    if (!this.container) {
      throw new Error('Candy crush container not found.');
    }

    this.rows = 8;
    this.cols = 8;
    this.level = 1;
    this.maxLevel = 5;
    this.gameWon = false;
    this.score = 0;
    this.movesLeft = this.getMovesForLevel(this.level);
    this.selected = null;
    this.message = 'Level 1: easy start!';
    this.isBusy = false;
    this.crushingCells = [];
    this.freshCells = [];
    this.effects = [];
    this.praiseText = '';
    this.starCount = 0;
    this.rewardState = null;
    this.soundEnabled = true;
    this.audioContext = null;
    this.boardObstacles = [];

    this.candyTypes = this.getCandyPool();
    this.colorMap = {
      '🍒': '#ff5c8a',
      '🍋': '#ffd857',
      '🍇': '#8f7cff',
      '🥝': '#77e37a',
      '🫐': '#5bd5ff',
      '🍊': '#ff9f43'
    };

    this.board = [];
    this.init();
  }

  init() {
    this.prepareLevelObstacles();
    this.fillBoard();
    this.render();
  }

  prepareLevelObstacles() {
    this.boardObstacles = Array.from({ length: this.rows }, () => Array(this.cols).fill(null));
  }

  getMovesForLevel(level) {
    const moves = [14, 13, 11, 10, 9];
    return moves[level - 1] || 9;
  }

  getTargetForLevel(level) {
    const targets = [90, 180, 280, 400, 560];
    return targets[level - 1] || 560;
  }

  getCandyPool() {
    const pools = [
      ['🍒', '🍋', '🍇'],
      ['🍒', '🍋', '🍇', '🥝'],
      ['🍒', '🍋', '🍇', '🥝', '🫐'],
      ['🍒', '🍋', '🍇', '🥝', '🫐', '🍊'],
      ['🍒', '🍋', '🍇', '🥝', '🫐', '🍊']
    ];
    return pools[this.level - 1] || pools[pools.length - 1];
  }

  getLevelLabel() {
    const labels = ['Very Easy', 'Easy', 'Steady', 'Tricky', 'Challenging'];
    return labels[this.level - 1] || 'Challenging';
  }

  getRandomCandy() {
    this.candyTypes = this.getCandyPool();
    return this.candyTypes[Math.floor(Math.random() * this.candyTypes.length)];
  }

  fillBoard() {
    this.board = Array.from({ length: this.rows }, () => Array(this.cols).fill(null));

    for (let row = 0; row < this.rows; row++) {
      for (let col = 0; col < this.cols; col++) {
        let candy;
        do {
          candy = this.getRandomCandy();
        } while (
          (col >= 2 && this.board[row][col - 1] === candy && this.board[row][col - 2] === candy) ||
          (row >= 2 && this.board[row - 1][col] === candy && this.board[row - 2][col] === candy)
        );

        this.board[row][col] = candy;
      }
    }
  }

  render() {
    this.container.innerHTML = '';

    const shell = document.createElement('div');
    shell.className = 'candy-crush-shell';

    const topBar = document.createElement('div');
    topBar.className = 'candy-topbar';
    topBar.innerHTML = `
      <div class="candy-score-box">
        <span class="candy-label">Level</span>
        <strong>${this.level}/${this.maxLevel}</strong>
      </div>
      <div class="candy-score-box">
        <span class="candy-label">Target</span>
        <strong>${this.getTargetForLevel(this.level)}</strong>
      </div>
      <div class="candy-score-box">
        <span class="candy-label">Score</span>
        <strong>${this.score}</strong>
      </div>
      <div class="candy-score-box">
        <span class="candy-label">Moves</span>
        <strong>${this.movesLeft}</strong>
      </div>
    `;

    const status = document.createElement('div');
    status.className = 'candy-status';
    status.textContent = this.message;

    if (this.rewardState) {
      const reward = document.createElement('div');
      reward.className = `reward-banner ${this.rewardState.tone}`;
      reward.innerHTML = `
        <strong>${this.rewardState.title}</strong>
        <div class="reward-stars">
          <span>★</span><span>★</span><span>★</span>
        </div>
        <small>${this.rewardState.subtitle}</small>
      `;
      shell.appendChild(reward);
    }

    const board = document.createElement('div');
    board.className = 'candy-board';
    board.style.gridTemplateColumns = `repeat(${this.cols}, minmax(0, 1fr))`;

    for (let row = 0; row < this.rows; row++) {
      for (let col = 0; col < this.cols; col++) {
        const tile = document.createElement('button');
        tile.type = 'button';
        tile.className = 'candy-tile';
        tile.dataset.row = String(row);
        tile.dataset.col = String(col);
        tile.style.setProperty('--tile-color', this.colorMap[this.board[row][col]] || '#7e7bdc');

        const isSelected = this.selected && this.selected.row === row && this.selected.col === col;
        const isCrushing = this.crushingCells.some(cell => cell.row === row && cell.col === col);
        const isFresh = this.freshCells.some(cell => cell.row === row && cell.col === col);
        const obstacle = this.boardObstacles[row]?.[col];

        if (isSelected) {
          tile.classList.add('selected');
        }
        if (isCrushing) {
          tile.classList.add('crushing');
        }
        if (isFresh) {
          tile.classList.add('fresh-fall');
        }
        if (obstacle) {
          tile.classList.add(`tile-${obstacle}`);
        }

        const candy = document.createElement('span');
        candy.className = 'candy-glyph';
        candy.textContent = this.board[row][col];

        if (obstacle) {
          const obstacleLayer = document.createElement('span');
          obstacleLayer.className = `obstacle-layer ${obstacle}`;
          tile.appendChild(obstacleLayer);
        }

        tile.appendChild(candy);
        tile.addEventListener('click', () => this.handleTileClick(row, col));
        board.appendChild(tile);
      }
    }

    const overlayLayer = document.createElement('div');
    overlayLayer.className = 'candy-overlay-layer';
    this.effects.forEach(effect => {
      const fx = document.createElement('div');
      fx.className = `fx fx-${effect.type}`;
      fx.style.left = `${effect.x}%`;
      fx.style.top = `${effect.y}%`;
      fx.textContent = effect.text || '';
      overlayLayer.appendChild(fx);
    });

    if (this.praiseText) {
      const praise = document.createElement('div');
      praise.className = 'praise-overlay';
      praise.textContent = this.praiseText;
      overlayLayer.appendChild(praise);
    }

    const stars = document.createElement('div');
    stars.className = 'star-counter';
    stars.innerHTML = Array.from({ length: 3 }, (_, i) => '<span class="star-dot ' + (i < this.starCount ? 'active' : '') + '">★</span>').join('');

    const controls = document.createElement('div');
    controls.className = 'candy-controls';

    const resetBtn = document.createElement('button');
    resetBtn.className = 'candy-btn';
    resetBtn.textContent = 'New Game';
    resetBtn.addEventListener('click', () => this.resetGame());

    const hintBtn = document.createElement('button');
    hintBtn.className = 'candy-btn secondary';
    hintBtn.textContent = 'Hint';
    hintBtn.addEventListener('click', () => this.showHint());

    const soundBtn = document.createElement('button');
    soundBtn.className = 'candy-btn secondary';
    soundBtn.textContent = this.soundEnabled ? 'Sound: On' : 'Sound: Off';
    soundBtn.setAttribute('aria-pressed', String(this.soundEnabled));
    soundBtn.addEventListener('click', () => {
      this.soundEnabled = !this.soundEnabled;
      this.render();
    });

    controls.append(resetBtn, hintBtn, soundBtn);
    shell.append(topBar, status, board, overlayLayer, stars, controls);
    this.container.appendChild(shell);
  }

  playCandySound(kind, matchSize = 3) {
    if (!this.soundEnabled) {
      return;
    }

    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) {
        return;
      }

      this.audioContext ||= new AudioContextClass();
      const context = this.audioContext;
      if (context.state === 'suspended') {
        context.resume();
      }

      const melodies = {
        match: matchSize >= 7 ? [523.25, 659.25, 783.99, 1046.5] : [523.25, 659.25, 783.99],
        drop: [659.25, 523.25, 440],
        level: [659.25, 783.99, 987.77, 1318.51],
        victory: [523.25, 659.25, 783.99, 1046.5, 1318.51]
      };
      const notes = melodies[kind] || melodies.match;
      const startTime = context.currentTime;

      notes.forEach((frequency, index) => {
        const noteStart = startTime + index * 0.095;
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(frequency, noteStart);
        gain.gain.setValueAtTime(0.0001, noteStart);
        const peakGain = kind === 'drop' ? 0.022 : kind === 'match' ? 0.045 : 0.065;
        const noteLength = kind === 'drop' ? 0.16 : 0.24;
        gain.gain.exponentialRampToValueAtTime(peakGain, noteStart + 0.018);
        gain.gain.exponentialRampToValueAtTime(0.0001, noteStart + noteLength);
        oscillator.connect(gain);
        gain.connect(context.destination);
        oscillator.start(noteStart);
        oscillator.stop(noteStart + noteLength + 0.01);
      });
    } catch (error) {
      console.warn('Candy game sound could not be played.', error);
    }
  }

  addEffect(type, x, y, text = '') {
    const id = Date.now() + Math.random();
    this.effects.push({ id, type, x, y, text });
    window.setTimeout(() => {
      this.effects = this.effects.filter(effect => effect.id !== id);
      this.render();
    }, 1200);
    this.render();
  }

  showPraise(text) {
    this.praiseText = text;
    this.render();
    window.setTimeout(() => {
      this.praiseText = '';
      this.render();
    }, 900);
  }

  showLevelReward(title, subtitle, tone = 'gold') {
    this.rewardState = { title, subtitle, tone };
    this.playCandySound(tone === 'platinum' ? 'victory' : 'level');
    this.render();

    window.setTimeout(() => {
      this.rewardState = null;
      this.render();
    }, 1700);
  }

  handleTileClick(row, col) {
    if (this.isBusy || this.gameWon) {
      return;
    }

    if (!this.selected) {
      this.selected = { row, col };
      this.message = 'Select a neighboring candy to swap.';
      this.render();
      return;
    }

    const selected = this.selected;
    if (selected.row === row && selected.col === col) {
      this.selected = null;
      this.message = 'Selection cleared.';
      this.render();
      return;
    }

    if (!this.areAdjacent(selected, { row, col })) {
      this.selected = { row, col };
      this.message = 'Choose a nearby candy.';
      this.render();
      return;
    }

    this.swapTiles(selected, { row, col });
    const matches = this.findMatches();

    if (!matches.length) {
      this.swapTiles(selected, { row, col });
      this.selected = null;
      this.message = 'No match there — try another swap!';
      this.render();
      return;
    }

    this.movesLeft -= 1;
    this.selected = null;
    this.resolveMatches(matches);
  }

  areAdjacent(a, b) {
    return Math.abs(a.row - b.row) + Math.abs(a.col - b.col) === 1;
  }

  swapTiles(a, b) {
    const tmp = this.board[a.row][a.col];
    this.board[a.row][a.col] = this.board[b.row][b.col];
    this.board[b.row][b.col] = tmp;
  }

  findMatches() {
    const matches = [];

    for (let row = 0; row < this.rows; row++) {
      let streak = 1;
      for (let col = 1; col <= this.cols; col++) {
        const current = this.board[row][col];
        const previous = this.board[row][col - 1];

        if (current && current === previous) {
          streak += 1;
        } else {
          if (streak >= 3) {
            const match = [];
            for (let i = col - streak; i < col; i++) {
              match.push({ row, col: i });
            }
            matches.push(match);
          }
          streak = 1;
        }
      }
    }

    for (let col = 0; col < this.cols; col++) {
      let streak = 1;
      for (let row = 1; row <= this.rows; row++) {
        const current = this.board[row];
        const previous = this.board[row - 1];

        if (current && previous && current[col] && current[col] === previous[col]) {
          streak += 1;
        } else {
          if (streak >= 3) {
            const match = [];
            for (let i = row - streak; i < row; i++) {
              match.push({ row: i, col });
            }
            matches.push(match);
          }
          streak = 1;
        }
      }
    }

    return matches;
  }

  resolveMatches(matches) {
    this.isBusy = true;
    const clearSet = new Set();

    matches.forEach(match => {
      match.forEach(({ row, col }) => clearSet.add(`${row},${col}`));
    });

    this.crushingCells = Array.from(clearSet).map(key => {
      const [row, col] = key.split(',').map(Number);
      return { row, col };
    });

    const comboText = clearSet.size >= 7 ? 'Divine!' : clearSet.size >= 5 ? 'Delicious!' : clearSet.size >= 4 ? 'Tasty!' : 'Sweet!';
    this.playCandySound('match', clearSet.size);
    this.showPraise(comboText);
    this.addEffect(clearSet.size >= 6 ? 'color-bomb' : clearSet.size >= 4 ? 'striped' : 'pop', 50, 50, comboText);
    this.addEffect('cascade-flash', 50, 50);

    this.render();

    window.setTimeout(() => {
      clearSet.forEach(key => {
        const [row, col] = key.split(',').map(Number);
        this.board[row][col] = null;
      });

      this.score += clearSet.size * 35;
      this.freshCells = [];
      this.collapseBoard();
      this.playCandySound('drop', clearSet.size);
      this.crushingCells = [];

      if (this.movesLeft <= 0 && this.score < this.getTargetForLevel(this.level)) {
        this.message = `Level failed! Final score: ${this.score}`;
      } else if (this.score >= this.getTargetForLevel(this.level)) {
        this.starCount = 3;
        if (this.level >= this.maxLevel) {
          this.gameWon = true;
          this.message = `You cleared all levels! Final score: ${this.score}`;
          this.addEffect('sugar-crush', 50, 50, 'Sugar Crush!');
          this.showLevelReward('ALL LEVELS CLEARED', 'Sweet victory reward unlocked', 'platinum');
        } else {
          this.message = `Level ${this.level} cleared! Ready for level ${this.level + 1}.`;
          this.addEffect('star-burst', 50, 50, 'Level Clear!');
          this.showLevelReward('LEVEL CLEAR', `Reward unlocked for ${this.getLevelLabel()}`, 'gold');
        }
      } else {
        this.message = `Level ${this.level} • ${this.getLevelLabel()} - keep going!`;
      }

      this.isBusy = false;
      this.render();

      if (this.gameWon) {
        return;
      }

      if (this.score >= this.getTargetForLevel(this.level) && this.level < this.maxLevel) {
        window.setTimeout(() => this.advanceToNextLevel(), 800);
      }
    }, 420);
  }

  advanceToNextLevel() {
    if (this.gameWon) {
      return;
    }

    this.level += 1;
    this.score = 0;
    this.movesLeft = this.getMovesForLevel(this.level);
    this.selected = null;
    this.starCount = 0;
    this.candyTypes = this.getCandyPool();
    this.prepareLevelObstacles();
    this.fillBoard();
    this.message = `Level ${this.level} • ${this.getLevelLabel()} mode`;
    this.render();
  }

  collapseBoard() {
    this.freshCells = [];

    for (let col = 0; col < this.cols; col++) {
      const column = [];
      for (let row = this.rows - 1; row >= 0; row--) {
        if (this.board[row][col] !== null) {
          column.push(this.board[row][col]);
        }
      }

      while (column.length < this.rows) {
        const randomCandy = this.getRandomCandy();
        column.push(randomCandy);
        this.freshCells.push({ row: this.rows - column.length, col });
      }

      for (let row = this.rows - 1; row >= 0; row--) {
        this.board[row][col] = column[this.rows - 1 - row];
      }
    }
  }

  resetGame() {
    this.level = 1;
    this.maxLevel = 5;
    this.gameWon = false;
    this.score = 0;
    this.movesLeft = this.getMovesForLevel(this.level);
    this.selected = null;
    this.starCount = 0;
    this.praiseText = '';
    this.effects = [];
    this.rewardState = null;
    this.message = 'Level 1 • very easy start!';
    this.candyTypes = this.getCandyPool();
    this.prepareLevelObstacles();
    this.fillBoard();
    this.render();
  }

  showHint() {
    if (this.isBusy) {
      return;
    }

    for (let row = 0; row < this.rows; row++) {
      for (let col = 0; col < this.cols; col++) {
        const moves = [
          { row: row + 1, col },
          { row: row - 1, col },
          { row, col: col + 1 },
          { row, col: col - 1 }
        ];

        for (const target of moves) {
          if (target.row < 0 || target.row >= this.rows || target.col < 0 || target.col >= this.cols) {
            continue;
          }

          const original = this.board[row][col];
          const swapTarget = this.board[target.row][target.col];
          this.board[row][col] = swapTarget;
          this.board[target.row][target.col] = original;

          const matches = this.findMatches();
          this.board[row][col] = original;
          this.board[target.row][target.col] = swapTarget;

          if (matches.length) {
            this.selected = { row, col };
            this.message = 'Hint: try swapping this sweet with its neighbor!';
            this.render();
            return;
          }
        }
      }
    }

    this.message = 'No hint available right now — try a new board.';
    this.render();
  }
}

window.CandyCrushGame = CandyCrushGame;
