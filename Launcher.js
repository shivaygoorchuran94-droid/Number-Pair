// Launcher.js - Settings page for Number Pair Match Game

// Cookie handling functions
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

// Save settings to localStorage
function saveSettingsToLocalStorage() {
    const settings = {
        playerName: document.getElementById('playerName').value,
        boardSize: document.getElementById('boardSize').value,
        difficulty: document.getElementById('difficulty').value,
        pairType: document.querySelector('input[name="pairType"]:checked').value,
        showTimer: document.getElementById('showTimer').checked,
        enableHints: document.getElementById('enableHints').checked,
        shuffleAnimation: document.getElementById('shuffleAnimation').checked
    };
    localStorage.setItem('gameSettings', JSON.stringify(settings));
    
    // Save player name for cookie
    if (settings.playerName) {
        setCookie('playerName', settings.playerName, 30);
    }
}

// Load settings from localStorage
function loadSettingsFromLocalStorage() {
    const savedSettings = localStorage.getItem('gameSettings');
    if (savedSettings) {
        const settings = JSON.parse(savedSettings);
        document.getElementById('playerName').value = settings.playerName || '';
        document.getElementById('boardSize').value = settings.boardSize || '4x4';
        document.getElementById('difficulty').value = settings.difficulty || 'medium';
        
        const pairTypeRadio = document.querySelector(`input[name="pairType"][value="${settings.pairType}"]`);
        if (pairTypeRadio) pairTypeRadio.checked = true;
        
        document.getElementById('showTimer').checked = settings.showTimer !== undefined ? settings.showTimer : true;
        document.getElementById('enableHints').checked = settings.enableHints || false;
        document.getElementById('shuffleAnimation').checked = settings.shuffleAnimation !== undefined ? settings.shuffleAnimation : true;
        
        updatePreview();
        alert('Settings loaded!');
    } else {
        alert('No saved settings found.');
    }
}

// Reset settings to default
function resetSettings() {
    document.getElementById('playerName').value = '';
    document.getElementById('boardSize').value = '4x4';
    document.getElementById('difficulty').value = 'medium';
    document.querySelector('input[name="pairType"][value="numberWord"]').checked = true;
    document.getElementById('showTimer').checked = true;
    document.getElementById('enableHints').checked = false;
    document.getElementById('shuffleAnimation').checked = true;
    updatePreview();
    alert('Settings reset to default.');
}

// Update live preview
function updatePreview() {
    const playerName = document.getElementById('playerName').value || 'Guest';
    const boardSize = document.getElementById('boardSize').value;
    const difficulty = document.getElementById('difficulty').value;
    const pairType = document.querySelector('input[name="pairType"]:checked').value;
    const pairTypeText = {
        'numberWord': 'Number ↔ Word',
        'sumAnswer': 'Sum ↔ Answer',
        'mixed': 'Mixed'
    }[pairType];
    
    document.getElementById('previewText').innerHTML = `
        Player: ${playerName}<br>
        Board: ${boardSize} | Difficulty: ${difficulty}<br>
        Pair Type: ${pairTypeText}
    `;
}

// Change 4: Single Start Game function – saves settings and navigates to game
function startGame() {
    const playerName = document.getElementById('playerName').value;
    if (!playerName) {
        const enteredName = prompt('Please enter your player name to continue:');
        if (!enteredName) {
            alert('Player name is required to start the game!');
            return;
        }
        document.getElementById('playerName').value = enteredName;
    }
    // Save current settings
    saveSettingsToLocalStorage();
    // Navigate to game page
    window.location.href = 'game.html';
}

// Event listeners – Change 4: only one start button now
document.getElementById('startGameBtn').addEventListener('click', startGame);
document.getElementById('loadSettingsBtn').addEventListener('click', loadSettingsFromLocalStorage);
document.getElementById('resetSettingsBtn').addEventListener('click', resetSettings);

// Add input listeners for live preview
document.getElementById('playerName').addEventListener('input', updatePreview);
document.getElementById('boardSize').addEventListener('change', updatePreview);
document.getElementById('difficulty').addEventListener('change', updatePreview);
document.querySelectorAll('input[name="pairType"]').forEach(radio => {
    radio.addEventListener('change', updatePreview);
});

// Initialize preview
updatePreview();

// Load saved player name from cookie if exists
const savedPlayerName = getCookie('playerName');
if (savedPlayerName) {
    document.getElementById('playerName').value = savedPlayerName;
    updatePreview();
}