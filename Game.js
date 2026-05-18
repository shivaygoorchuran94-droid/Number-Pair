const FEEDBACK_FORM_URL = 'https://forms.gle/KgHUbHnPwa45iW6P7';

// Game state object
const gameState = {
    isActive: false,
    cards: [],
    flippedCards: [],
    matchedPairs: 0,
    totalPairs: 0,
    moves: 0,
    score: 0,
    startTime: null,
    timerInterval: null,
    hintTimeout: null,
    canFlip: true,
    settings: null,
    player: null,
    // Change 3: lives property
    lives: null
};

// Player object constructor
function Player(name, bestScore, gamesPlayed) {
    this.name = name;
    this.bestScore = bestScore || 0;
    this.gamesPlayed = gamesPlayed || 0;
}

// Pair definitions for the game
const pairDefinitions = {
    numberWord: [
        { left: '1', right: 'one' }, { left: '2', right: 'two' },
        { left: '3', right: 'three' }, { left: '4', right: 'four' },
        { left: '5', right: 'five' }, { left: '6', right: 'six' },
        { left: '7', right: 'seven' }, { left: '8', right: 'eight' },
        { left: '9', right: 'nine' }, { left: '10', right: 'ten' }
    ],
    sumAnswer: [
        { left: '1 + 1', right: '2' }, { left: '2 + 2', right: '4' },
        { left: '3 + 2', right: '5' }, { left: '4 + 3', right: '7' },
        { left: '5 + 4', right: '9' }, { left: '2 + 3', right: '5' },
        { left: '3 + 4', right: '7' }, { left: '4 + 5', right: '9' },
        { left: '1 + 2', right: '3' }, { left: '2 + 4', right: '6' }
    ]
};

/* Difficulty settings
   Easy: unlimited lives, higher points, longer flip delay
   Medium: 5 lives, standard points/delay
   Hard: 3 lives, lower points, faster flip delay
*/
const difficultySettings = {
    easy: { pointsPerMatch: 20, flipDelay: 1500, timeBonus: 50, hintDelay: 3000, lives: -1 }, // -1 = unlimited
    medium: { pointsPerMatch: 15, flipDelay: 1000, timeBonus: 40, hintDelay: 2000, lives: 5 },
    hard: { pointsPerMatch: 10, flipDelay: 700, timeBonus: 30, hintDelay: 1500, lives: 3 }
};

// Cookie functions (unchanged)
function setCookie(name, value, days) {
    const expires = new Date();
    expires.setTime(expires.getTime() + (days * 24 * 60 * 60 * 1000));
    document.cookie = `${name}=${encodeURIComponent(value)};expires=${expires.toUTCString()};path=/`;
}

function getCookie(name) {
    const cookies = document.cookie.split(';');
    for (let cookie of cookies) {
        const [cookieName, cookieValue] = cookie.split('=');
        if (cookieName.trim() === name) {
            return decodeURIComponent(cookieValue);
        }
    }
    return null;
}

// Load settings from localStorage
function loadSettings() {
    const savedSettings = localStorage.getItem('gameSettings');
    if (savedSettings) {
        gameState.settings = JSON.parse(savedSettings);
    } else {
        gameState.settings = {
            playerName: 'Guest',
            boardSize: '4x4',
            difficulty: 'medium',
            pairType: 'numberWord',
            showTimer: true,
            enableHints: false,
            shuffleAnimation: true
        };
    }
    
    const bestScore = getCookie(`bestScore_${gameState.settings.playerName}`);
    const gamesPlayed = parseInt(getCookie(`gamesPlayed_${gameState.settings.playerName}`)) || 0;
    
    gameState.player = new Player(
        gameState.settings.playerName,
        bestScore ? parseInt(bestScore) : 0,
        gamesPlayed
    );
    
    updateDisplayPlayer();
    updateBestScoreDisplay();
    
    // Change 4: Update hint button visibility based on settings
    updateHintButtonVisibility();
}

// Change 4: Show/hide hint button
function updateHintButtonVisibility() {
    const hintBtn = document.getElementById('hintBtn');
    if (hintBtn) {
        hintBtn.style.display = gameState.settings.enableHints ? 'inline-block' : 'none';
    }
}

// Generate game board - FIXED: ensures enough pairs for any board size
function generateBoard() {
    const boardSize = gameState.settings.boardSize;
    let rows, cols;
    switch(boardSize) {
        case '4x4': rows = 4; cols = 4; break;
        case '4x5': rows = 4; cols = 5; break;
        case '6x6': rows = 6; cols = 6; break;
        default: rows = 4; cols = 4;
    }
    
    gameState.totalPairs = (rows * cols) / 2;
    const pairsNeeded = gameState.totalPairs;
    
    let availablePairs = [];
    const pairType = gameState.settings.pairType;
    
    if (pairType === 'numberWord') {
        availablePairs = [...pairDefinitions.numberWord];
    } else if (pairType === 'sumAnswer') {
        availablePairs = [...pairDefinitions.sumAnswer];
    } else if (pairType === 'mixed') {
        const allPairs = [...pairDefinitions.numberWord, ...pairDefinitions.sumAnswer];
        availablePairs = allPairs.sort(() => Math.random() - 0.5);
    }
    
    // FIX: Ensure we have enough pairs for the board (duplicate if necessary)
    let selectedPairs = [];
    if (availablePairs.length >= pairsNeeded) {
        selectedPairs = availablePairs.slice(0, pairsNeeded);
    } else {
        // Not enough unique pairs, repeat existing ones to meet requirement
        selectedPairs = [];
        while (selectedPairs.length < pairsNeeded) {
            for (let i = 0; i < availablePairs.length && selectedPairs.length < pairsNeeded; i++) {
                // Create a deep copy of the pair with a new reference
                selectedPairs.push({ ...availablePairs[i] });
            }
        }
        addToLog(`⚠️ Note: Not enough unique pairs for board size. Some pairs are repeated.`);
    }
    
    const cards = [];
    selectedPairs.forEach((pair, index) => {
        cards.push({ id: index * 2, pairId: index, value: pair.left, type: 'left', matched: false, flipped: false });
        cards.push({ id: index * 2 + 1, pairId: index, value: pair.right, type: 'right', matched: false, flipped: false });
    });
    
    for (let i = cards.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [cards[i], cards[j]] = [cards[j], cards[i]];
    }
    
    gameState.cards = cards;
    gameState.matchedPairs = 0;
    gameState.moves = 0;
    gameState.score = 0;
    gameState.flippedCards = [];
    gameState.canFlip = true;
    
    // Change 3: Initialize lives based on difficulty
    const diff = gameState.settings.difficulty;
    gameState.lives = difficultySettings[diff].lives;
    updateLivesDisplay();
    
    updateStatsDisplay();
    renderBoard();
}

// Render board (unchanged)
function renderBoard() {
    const boardDiv = document.getElementById('gameBoard');
    const boardSize = gameState.settings.boardSize;
    
    boardDiv.className = `game-board board-${boardSize}`;
    boardDiv.innerHTML = '';
    
    gameState.cards.forEach((card, index) => {
        const cardDiv = document.createElement('div');
        cardDiv.className = 'number-card';
        if (card.matched) {
            cardDiv.classList.add('matched');
            cardDiv.textContent = card.value;
        } else if (card.flipped) {
            cardDiv.classList.add('flipped');
            cardDiv.textContent = card.value;
        } else {
            cardDiv.textContent = '?';
        }
        cardDiv.addEventListener('click', () => flipCard(index));
        boardDiv.appendChild(cardDiv);
    });
    
    updatePairsLeftDisplay();
}

// Helper for Change 1: evaluate sum expression or convert to number
function evaluateCardValue(card) {
    const val = card.value;
    // If it's a sum expression (contains '+')
    if (val.includes('+')) {
        const parts = val.split('+');
        if (parts.length === 2) {
            const a = parseInt(parts[0].trim(), 10);
            const b = parseInt(parts[1].trim(), 10);
            if (!isNaN(a) && !isNaN(b)) return a + b;
        }
        return NaN;
    }
    // Try to parse as number
    const num = parseFloat(val);
    return isNaN(num) ? val : num;
}

// Change 1: Modified match check for Sum & Answer mode
function isMatchingPair(cardA, cardB) {
    const pairType = gameState.settings.pairType;
    // For NumberWord and Mixed (original logic) keep pairId comparison
    if (pairType !== 'sumAnswer') {
        return cardA.pairId === cardB.pairId;
    }
    // Sum & Answer mode: compare evaluated values (any mathematically correct answer works)
    const valA = evaluateCardValue(cardA);
    const valB = evaluateCardValue(cardB);
    // Only consider match if one is a number and the other is a sum expression (or both numbers)
    // Actually in sumAnswer, left is expression, right is number. But cards are shuffled.
    // If both are numbers or both expressions, they shouldn't match anyway.
    // We'll compare numeric values if possible, else fallback to pairId.
    if (typeof valA === 'number' && typeof valB === 'number') {
        return valA === valB;
    }
    return cardA.pairId === cardB.pairId;
}

// Flip card – with lives deduction on wrong match (Change 3) and new match logic (Change 1)
function flipCard(index) {
    if (!gameState.isActive || !gameState.canFlip) return;
    
    const card = gameState.cards[index];
    if (card.matched || card.flipped) return;
    
    card.flipped = true;
    gameState.flippedCards.push(index);
    renderBoard();
    
    if (gameState.flippedCards.length === 2) {
        gameState.moves++;
        gameState.canFlip = false;
        updateStatsDisplay();
        addToLog(`Move ${gameState.moves}: Comparing cards...`);
        
        const card1 = gameState.cards[gameState.flippedCards[0]];
        const card2 = gameState.cards[gameState.flippedCards[1]];
        
        // Change 1: Use improved match check
        const isMatch = isMatchingPair(card1, card2);
        
        if (isMatch) {
            // Match found
            card1.matched = true;
            card2.matched = true;
            card1.flipped = false;
            card2.flipped = false;
            
            const pointsEarned = difficultySettings[gameState.settings.difficulty].pointsPerMatch;
            gameState.score += pointsEarned;
            gameState.matchedPairs++;
            
            addToLog(`✓ Match found! +${pointsEarned} points`);
            updateStatsDisplay();
            
            gameState.flippedCards = [];
            gameState.canFlip = true;
            renderBoard();
            
            if (gameState.matchedPairs === gameState.totalPairs) {
                endGame(true);
            }
        } else {
            // Change 3: Deduct life on wrong match (if not unlimited)
            if (gameState.lives > 0) {
                gameState.lives--;
                updateLivesDisplay();
                addToLog(`✗ No match! -1 life. ${gameState.lives} lives remaining.`);
                if (gameState.lives === 0) {
                    addToLog(`💀 Game Over! No lives left.`);
                    endGame(false);
                    return;
                }
            } else if (gameState.lives === 0) {
                // Already zero, game over
                endGame(false);
                return;
            } else {
                addToLog(`✗ No match!`);
            }
            
            const flipDelay = difficultySettings[gameState.settings.difficulty].flipDelay;
            setTimeout(() => {
                // Ensure game still active and cards not already matched
                if (gameState.isActive && gameState.flippedCards.length === 2) {
                    const idx1 = gameState.flippedCards[0];
                    const idx2 = gameState.flippedCards[1];
                    // Double-check cards still exist and are flipped (not matched in meantime)
                    if (gameState.cards[idx1] && !gameState.cards[idx1].matched) {
                        gameState.cards[idx1].flipped = false;
                    }
                    if (gameState.cards[idx2] && !gameState.cards[idx2].matched) {
                        gameState.cards[idx2].flipped = false;
                    }
                    gameState.flippedCards = [];
                    gameState.canFlip = true;
                    renderBoard();
                }
            }, flipDelay);
        }
        renderBoard();
    }
}

// Timer functions (unchanged)
function startTimer() {
    if (gameState.timerInterval) clearInterval(gameState.timerInterval);
    gameState.startTime = Date.now();
    if (gameState.settings.showTimer) {
        gameState.timerInterval = setInterval(() => {
            if (gameState.isActive) {
                const elapsed = Math.floor((Date.now() - gameState.startTime) / 1000);
                document.getElementById('displayTime').textContent = `${elapsed} s`;
            }
        }, 1000);
    }
}

function stopTimer() {
    if (gameState.timerInterval) {
        clearInterval(gameState.timerInterval);
        gameState.timerInterval = null;
    }
}

function calculateTimeBonus() {
    if (gameState.startTime) {
        const elapsedSeconds = (Date.now() - gameState.startTime) / 1000;
        const timeBonus = Math.max(0, Math.floor(difficultySettings[gameState.settings.difficulty].timeBonus - elapsedSeconds / 10));
        return timeBonus > 0 ? timeBonus : 0;
    }
    return 0;
}

// End game – modified to handle loss due to lives = 0
function endGame(isWin) {
    gameState.isActive = false;
    stopTimer();
    
    if (isWin) {
        const timeBonus = calculateTimeBonus();
        const finalScore = gameState.score + timeBonus;
        gameState.score = finalScore;
        
        addToLog(`🏆 Game Complete! Final Score: ${finalScore}`);
        addToLog(`⏱ Time Bonus: +${timeBonus} points`);
        
        if (finalScore > gameState.player.bestScore) {
            gameState.player.bestScore = finalScore;
            setCookie(`bestScore_${gameState.player.name}`, finalScore, 30);
            addToLog(`🎉 New Best Score! 🎉`);
            updateBestScoreDisplay();
        }
        
        gameState.player.gamesPlayed++;
        setCookie(`gamesPlayed_${gameState.player.name}`, gameState.player.gamesPlayed, 365);
        
        updateStatsDisplay();
        alert(`Congratulations ${gameState.player.name}!\nYou completed the game!\nFinal Score: ${finalScore}\nMoves: ${gameState.moves}\nBest Score: ${gameState.player.bestScore}`);
    } else {
        addToLog(`💀 Game Over - No lives left.`);
        alert(`Game Over! You ran out of lives.\nFinal Score: ${gameState.score}`);
    }
    
    updateStatsDisplay();
}

// Show hint – with visibility already controlled by CSS/JS (Change 4)
function showHint() {
    if (!gameState.isActive) {
        addToLog('Start the game first!');
        return;
    }
    if (!gameState.settings.enableHints) {
        addToLog('Hints are disabled. Enable them in settings.');
        return;
    }
    
    const unmatchedIndices = [];
    gameState.cards.forEach((card, index) => {
        if (!card.matched && !card.flipped) {
            unmatchedIndices.push(index);
        }
    });
    
    if (unmatchedIndices.length > 0) {
        const hintIndex = unmatchedIndices[Math.floor(Math.random() * unmatchedIndices.length)];
        const cardElement = document.querySelectorAll('.number-card')[hintIndex];
        cardElement.classList.add('hint');
        
        const hintDelay = difficultySettings[gameState.settings.difficulty].hintDelay;
        setTimeout(() => {
            cardElement.classList.remove('hint');
        }, hintDelay);
        
        addToLog(`💡 Hint shown for one card!`);
    }
}

// Save / Load session – updated to include lives (Change 3) and fixed canFlip state
function saveSession() {
    if (!gameState.isActive && gameState.matchedPairs === 0) {
        addToLog('Start a game first before saving.');
        return;
    }
    
    const sessionData = {
        cards: gameState.cards,
        matchedPairs: gameState.matchedPairs,
        totalPairs: gameState.totalPairs,
        moves: gameState.moves,
        score: gameState.score,
        flippedCards: gameState.flippedCards,
        isActive: gameState.isActive,
        settings: gameState.settings,
        player: gameState.player,
        lives: gameState.lives,
        startTime: gameState.startTime,
        canFlip: gameState.canFlip
    };
    
    sessionStorage.setItem('savedGame', JSON.stringify(sessionData));
    addToLog('💾 Game session saved!');
    alert('Game session saved successfully!');
}

function loadSession() {
    const savedGame = sessionStorage.getItem('savedGame');
    if (savedGame) {
        const sessionData = JSON.parse(savedGame);
        gameState.cards = sessionData.cards;
        gameState.matchedPairs = sessionData.matchedPairs;
        gameState.totalPairs = sessionData.totalPairs;
        gameState.moves = sessionData.moves;
        gameState.score = sessionData.score;
        gameState.flippedCards = sessionData.flippedCards || [];
        gameState.isActive = sessionData.isActive;
        gameState.settings = sessionData.settings;
        gameState.player = sessionData.player;
        gameState.lives = sessionData.lives;
        gameState.startTime = sessionData.startTime;
        
        // FIX: Restore canFlip based on pending flipped cards
        if (gameState.flippedCards.length > 0) {
            gameState.canFlip = false;
            // Also ensure any flipped cards are visually consistent
            for (let idx of gameState.flippedCards) {
                if (gameState.cards[idx]) gameState.cards[idx].flipped = true;
            }
        } else {
            gameState.canFlip = true;
        }
        
        // Stop any existing timer and restart if game active
        stopTimer();
        if (gameState.isActive) {
            if (gameState.startTime) {
                // Restart timer with original start time to maintain correct elapsed time
                if (gameState.settings.showTimer) {
                    gameState.timerInterval = setInterval(() => {
                        if (gameState.isActive && gameState.startTime) {
                            const elapsed = Math.floor((Date.now() - gameState.startTime) / 1000);
                            document.getElementById('displayTime').textContent = `${elapsed} s`;
                        }
                    }, 1000);
                }
            } else {
                startTimer();
            }
        } else {
            document.getElementById('displayTime').textContent = `0 s`;
        }
        
        updateStatsDisplay();
        updateLivesDisplay();
        renderBoard();
        // Change 4: Re-apply hint button visibility after load
        updateHintButtonVisibility();
        addToLog('📀 Game session loaded!');
        alert('Game loaded successfully!');
    } else {
        addToLog('No saved session found.');
        alert('No saved game found.');
    }
}

// Reset game – FIXED: properly resets without starting the game automatically
function resetGame() {
    if (gameState.isActive && gameState.matchedPairs > 0) {
        const confirmed = confirm('Are you sure you want to reset the current game? Progress will be lost.');
        if (!confirmed) return;
    }
    
    stopTimer();
    generateBoard();  // This creates new cards and resets all stats
    
    // Ensure game is inactive after reset
    gameState.isActive = false;
    gameState.flippedCards = [];
    gameState.canFlip = true;
    gameState.moves = 0;
    gameState.matchedPairs = 0;
    gameState.score = 0;
    gameState.startTime = null;
    
    // Reset time display
    document.getElementById('displayTime').textContent = `0 s`;
    
    updateStatsDisplay();
    updateLivesDisplay();
    renderBoard();
    addToLog('Game reset! Click Start Game to begin a new game.');
}

// Start new game – FIXED: properly starts after reset
function startGame() {
    if (gameState.isActive) {
        const confirmReset = confirm('A game is already in progress. Start a new game?');
        if (!confirmReset) return;
        resetGame();
    } else {
        // If game not active but board exists, just reset to fresh state
        resetGame();
    }
    
    gameState.isActive = true;
    startTimer();
    addToLog(`🎮 Game started! Difficulty: ${gameState.settings.difficulty}`);
    addToLog(`Find all ${gameState.totalPairs} pairs to win!`);
    if (gameState.lives > 0) {
        addToLog(`❤️ You have ${gameState.lives} lives. Wrong guesses cost a life!`);
    } else if (gameState.lives === -1) {
        addToLog(`❤️ Unlimited lives (Easy mode).`);
    } else {
        addToLog(`❤️ You have ${gameState.lives} lives.`);
    }
    updateStatsDisplay();
    updateLivesDisplay();
}

// Back to settings (unchanged)
function backToSettings() {
    if (gameState.isActive && gameState.matchedPairs > 0) {
        const confirmBack = confirm('Game in progress. Go back to settings? Progress will be lost.');
        if (!confirmBack) return;
    }
    window.location.href = 'index.html';
}

// Display functions
function updateDisplayPlayer() {
    document.getElementById('displayPlayer').textContent = gameState.player.name;
    document.getElementById('displayBoardSize').textContent = gameState.settings.boardSize;
    document.getElementById('displayDifficulty').textContent = gameState.settings.difficulty;
    const pairTypeText = {
        'numberWord': 'Number ↔ Word',
        'sumAnswer': 'Sum ↔ Answer',
        'mixed': 'Mixed'
    }[gameState.settings.pairType];
    document.getElementById('displayPairType').textContent = pairTypeText;
}

function updateBestScoreDisplay() {
    document.getElementById('displayBestScore').textContent = gameState.player.bestScore;
}

function updateStatsDisplay() {
    document.getElementById('displayMoves').textContent = gameState.moves;
    document.getElementById('displayMatches').textContent = gameState.matchedPairs;
    document.getElementById('displayScore').textContent = gameState.score;
}

function updatePairsLeftDisplay() {
    const pairsLeft = gameState.totalPairs - gameState.matchedPairs;
    document.getElementById('displayPairsLeft').textContent = pairsLeft;
}

// Change 3: Lives display
function updateLivesDisplay() {
    const livesSpan = document.getElementById('displayLives');
    if (gameState.lives === -1) {
        livesSpan.textContent = '∞';
    } else {
        livesSpan.textContent = gameState.lives;
    }
}

function addToLog(message) {
    const logArea = document.getElementById('logArea');
    const timestamp = new Date().toLocaleTimeString();
    const logEntry = document.createElement('div');
    logEntry.className = 'log-entry';
    logEntry.innerHTML = `<small>[${timestamp}]</small> ${message}`;
    logArea.appendChild(logEntry);
    logArea.scrollTop = logArea.scrollHeight;
    while (logArea.children.length > 50) {
        logArea.removeChild(logArea.firstChild);
    }
}

// Initialize game
function init() {
    loadSettings();
    generateBoard();
    gameState.isActive = false;
    
    document.getElementById('startBtn').addEventListener('click', startGame);
    document.getElementById('hintBtn').addEventListener('click', showHint);
    document.getElementById('saveBtn').addEventListener('click', saveSession);
    document.getElementById('loadBtn').addEventListener('click', loadSession);
    document.getElementById('resetBtn').addEventListener('click', resetGame);
    document.getElementById('backBtn').addEventListener('click', backToSettings);
    document.getElementById('feedbackBtn').addEventListener('click', () => {
        window.open(FEEDBACK_FORM_URL, '_blank');
    });
    
    updateDisplayPlayer();
    updateBestScoreDisplay();
    updateStatsDisplay();
    updateLivesDisplay();
    renderBoard();
    addToLog('Game ready! Click Start Game to begin.');
}

window.addEventListener('DOMContentLoaded', init);