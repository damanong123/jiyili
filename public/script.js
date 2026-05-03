const COLORS = ['red', 'blue', 'green', 'yellow', 'orange', 'purple', 'pink', 'cyan'];
const COLOR_NAMES = {
    'red': '红色',
    'blue': '蓝色',
    'green': '绿色',
    'yellow': '黄色',
    'orange': '橙色',
    'purple': '紫色',
    'pink': '粉色',
    'cyan': '青色'
};

const COLOR_VALUES = {
    'red': '#ff4757',
    'blue': '#3742fa',
    'green': '#2ed573',
    'yellow': '#ffa502',
    'orange': '#ff6348',
    'purple': '#8e44ad',
    'pink': '#ff6b9d',
    'cyan': '#00d2d3'
};

let currentUser = null;
let gameSession = {
    sessionId: null,
    mode: null,
    level: 1,
    colorSequence: [],
    flashIndices: [],
    selectedColors: [],
    selectedFlashIndices: [],
    expectedFlashCount: 0
};

function showMessage(elementId, message, type) {
    const messageEl = document.getElementById(elementId);
    messageEl.textContent = message;
    messageEl.className = 'message ' + type;
}

function clearMessage(elementId) {
    const messageEl = document.getElementById(elementId);
    messageEl.textContent = '';
    messageEl.className = 'message';
}

function switchTab(tab) {
    const loginTab = document.getElementById('login-tab');
    const registerTab = document.getElementById('register-tab');
    const loginForm = document.getElementById('login-form');
    const registerForm = document.getElementById('register-form');
    
    if (tab === 'login') {
        loginTab.classList.add('active');
        registerTab.classList.remove('active');
        loginForm.classList.remove('hidden');
        registerForm.classList.add('hidden');
    } else {
        loginTab.classList.remove('active');
        registerTab.classList.add('active');
        loginForm.classList.add('hidden');
        registerForm.classList.remove('hidden');
    }
    
    clearMessage('login-message');
    clearMessage('register-message');
}

async function apiCall(endpoint, method = 'GET', data = null) {
    const options = {
        method,
        credentials: 'include',
        headers: {
            'Content-Type': 'application/json'
        }
    };
    
    if (data) {
        options.body = JSON.stringify(data);
    }
    
    const response = await fetch(endpoint, options);
    return response.json();
}

async function register() {
    const username = document.getElementById('register-username').value.trim();
    const password = document.getElementById('register-password').value;
    const confirm = document.getElementById('register-confirm').value;
    
    if (!username || !password) {
        showMessage('register-message', '用户名和密码不能为空', 'error');
        return;
    }
    
    if (password !== confirm) {
        showMessage('register-message', '两次输入的密码不一致', 'error');
        return;
    }
    
    if (password.length < 4) {
        showMessage('register-message', '密码长度至少4位', 'error');
        return;
    }
    
    try {
        const result = await apiCall('/api/register', 'POST', { username, password });
        
        if (result.success) {
            showMessage('register-message', '注册成功！请使用新账号登录', 'success');
            setTimeout(() => {
                switchTab('login');
                document.getElementById('login-username').value = username;
                document.getElementById('login-password').value = '';
                document.getElementById('login-password').focus();
            }, 1500);
        } else {
            showMessage('register-message', result.message, 'error');
        }
    } catch (error) {
        showMessage('register-message', '网络错误，请重试', 'error');
    }
}

async function login() {
    const username = document.getElementById('login-username').value.trim();
    const password = document.getElementById('login-password').value;
    
    if (!username || !password) {
        showMessage('login-message', '用户名和密码不能为空', 'error');
        return;
    }
    
    try {
        const result = await apiCall('/api/login', 'POST', { username, password });
        
        if (result.success) {
            currentUser = result.user;
            showMessage('login-message', '登录成功，正在进入游戏...', 'success');
            setTimeout(() => {
                showMainScreen();
            }, 1000);
        } else {
            showMessage('login-message', result.message, 'error');
        }
    } catch (error) {
        showMessage('login-message', '网络错误，请重试', 'error');
    }
}

async function logout() {
    try {
        await apiCall('/api/logout', 'GET');
        currentUser = null;
        showAuthScreen();
    } catch (error) {
        console.error('Logout error:', error);
    }
}

async function checkSession() {
    try {
        const result = await apiCall('/api/user', 'GET');
        
        if (result.success) {
            currentUser = result.user;
            showMainScreen();
        } else {
            showAuthScreen();
        }
    } catch (error) {
        showAuthScreen();
    }
}

function showAuthScreen() {
    document.getElementById('auth-container').classList.remove('hidden');
    document.getElementById('main-container').classList.add('hidden');
    document.getElementById('game-container').classList.add('hidden');
    document.getElementById('result-container').classList.add('hidden');
    
    document.getElementById('login-username').value = '';
    document.getElementById('login-password').value = '';
    document.getElementById('register-username').value = '';
    document.getElementById('register-password').value = '';
    document.getElementById('register-confirm').value = '';
    clearMessage('login-message');
    clearMessage('register-message');
}

async function showMainScreen() {
    document.getElementById('auth-container').classList.add('hidden');
    document.getElementById('main-container').classList.remove('hidden');
    document.getElementById('game-container').classList.add('hidden');
    document.getElementById('result-container').classList.add('hidden');
    
    document.getElementById('user-display').textContent = currentUser.username;
    
    try {
        const result = await apiCall('/api/user', 'GET');
        if (result.success) {
            const scores = result.user.scores;
            document.getElementById('simple-highscore').textContent = scores.simple.highScore;
            document.getElementById('simple-games').textContent = scores.simple.totalGames;
            document.getElementById('hard-highscore').textContent = scores.hard.highScore;
            document.getElementById('hard-games').textContent = scores.hard.totalGames;
        }
    } catch (error) {
        console.error('Failed to fetch user scores:', error);
    }
}

async function startGame(mode) {
    gameSession.mode = mode;
    gameSession.selectedColors = [];
    gameSession.selectedFlashIndices = [];
    
    try {
        const result = await apiCall('/api/game/start', 'POST', { mode });
        
        if (result.success) {
            gameSession.sessionId = result.sessionId;
            gameSession.level = result.level;
            gameSession.colorSequence = result.colorSequence;
            gameSession.flashIndices = result.flashIndices;
            gameSession.expectedFlashCount = result.flashIndices.length;
            
            showGameScreen();
            startRound();
        } else {
            alert(result.message);
        }
    } catch (error) {
        alert('网络错误，请重试');
    }
}

function showGameScreen() {
    document.getElementById('auth-container').classList.add('hidden');
    document.getElementById('main-container').classList.add('hidden');
    document.getElementById('game-container').classList.remove('hidden');
    document.getElementById('result-container').classList.add('hidden');
    
    document.getElementById('current-level').textContent = gameSession.level;
    document.getElementById('mode-display').textContent = gameSession.mode === 'simple' ? '简单模式' : '困难模式';
}

function startRound() {
    const instruction = document.getElementById('game-instruction');
    const colorDisplay = document.getElementById('color-display');
    const answerArea = document.getElementById('answer-area');
    const hardModeArea = document.getElementById('hard-mode-area');
    
    instruction.innerHTML = '<p>请记住下面显示的颜色顺序</p>';
    colorDisplay.innerHTML = '';
    answerArea.classList.add('hidden');
    
    if (gameSession.mode === 'hard') {
        hardModeArea.classList.remove('hidden');
        document.getElementById('answer-instruction').textContent = '请按顺序点击选择颜色，并选择跳动的颜色位置';
    } else {
        hardModeArea.classList.add('hidden');
        document.getElementById('answer-instruction').textContent = '请按顺序点击选择颜色';
    }
    
    gameSession.selectedColors = [];
    gameSession.selectedFlashIndices = [];
    
    gameSession.colorSequence.forEach((color, index) => {
        const colorBlock = document.createElement('div');
        colorBlock.className = 'color-block';
        colorBlock.style.backgroundColor = COLOR_VALUES[color];
        colorBlock.dataset.index = index;
        
        if (gameSession.mode === 'hard' && gameSession.flashIndices.includes(index)) {
            colorBlock.classList.add('flash');
        }
        
        colorDisplay.appendChild(colorBlock);
    });
    
    const displayTime = 10000 + gameSession.colorSequence.length * 2000;
    
    setTimeout(() => {
        const blocks = colorDisplay.querySelectorAll('.color-block');
        blocks.forEach(block => {
            block.classList.add('hide');
        });
        
        setTimeout(() => {
            instruction.innerHTML = '<p>请回想并选择你看到的颜色顺序</p>';
            showAnswerArea();
        }, 300);
    }, displayTime);
}

function showAnswerArea() {
    const answerArea = document.getElementById('answer-area');
    const colorPalette = document.getElementById('color-palette');
    const selectedDisplay = document.getElementById('selected-display');
    const flashSelection = document.getElementById('flash-selection');
    
    answerArea.classList.remove('hidden');
    
    colorPalette.innerHTML = '';
    COLORS.forEach(color => {
        const paletteColor = document.createElement('div');
        paletteColor.className = 'palette-color';
        paletteColor.style.backgroundColor = COLOR_VALUES[color];
        paletteColor.dataset.color = color;
        paletteColor.title = COLOR_NAMES[color];
        paletteColor.onclick = () => selectColor(color);
        colorPalette.appendChild(paletteColor);
    });
    
    selectedDisplay.innerHTML = '';
    
    if (gameSession.mode === 'hard') {
        flashSelection.innerHTML = '';
        for (let i = 0; i < gameSession.colorSequence.length; i++) {
            const option = document.createElement('div');
            option.className = 'flash-option';
            option.textContent = i + 1;
            option.dataset.index = i;
            option.onclick = () => toggleFlashIndex(i);
            flashSelection.appendChild(option);
        }
        document.getElementById('flash-count').textContent = '0';
    }
}

function selectColor(color) {
    if (gameSession.selectedColors.length >= gameSession.colorSequence.length) {
        return;
    }
    
    gameSession.selectedColors.push(color);
    updateSelectedDisplay();
}

function updateSelectedDisplay() {
    const selectedDisplay = document.getElementById('selected-display');
    selectedDisplay.innerHTML = '';
    
    gameSession.selectedColors.forEach((color, index) => {
        const selectedColor = document.createElement('div');
        selectedColor.className = 'selected-color';
        selectedColor.style.backgroundColor = COLOR_VALUES[color];
        selectedColor.title = COLOR_NAMES[color];
        
        const removeBtn = document.createElement('button');
        removeBtn.className = 'remove-btn';
        removeBtn.textContent = '×';
        removeBtn.onclick = (e) => {
            e.stopPropagation();
            gameSession.selectedColors.splice(index, 1);
            updateSelectedDisplay();
        };
        
        selectedColor.appendChild(removeBtn);
        selectedDisplay.appendChild(selectedColor);
    });
}

function toggleFlashIndex(index) {
    const flashSelection = document.getElementById('flash-selection');
    const options = flashSelection.querySelectorAll('.flash-option');
    
    const optionIndex = gameSession.selectedFlashIndices.indexOf(index);
    
    if (optionIndex > -1) {
        gameSession.selectedFlashIndices.splice(optionIndex, 1);
        options[index].classList.remove('selected');
    } else {
        if (gameSession.selectedFlashIndices.length >= gameSession.expectedFlashCount) {
            const removed = gameSession.selectedFlashIndices.shift();
            options[removed].classList.remove('selected');
        }
        gameSession.selectedFlashIndices.push(index);
        options[index].classList.add('selected');
    }
    
    document.getElementById('flash-count').textContent = gameSession.selectedFlashIndices.length;
}

function clearSelection() {
    gameSession.selectedColors = [];
    gameSession.selectedFlashIndices = [];
    updateSelectedDisplay();
    
    if (gameSession.mode === 'hard') {
        const flashSelection = document.getElementById('flash-selection');
        const options = flashSelection.querySelectorAll('.flash-option');
        options.forEach(option => option.classList.remove('selected'));
        document.getElementById('flash-count').textContent = '0';
    }
}

async function submitAnswer() {
    if (gameSession.selectedColors.length !== gameSession.colorSequence.length) {
        alert(`请选择 ${gameSession.colorSequence.length} 个颜色`);
        return;
    }
    
    if (gameSession.mode === 'hard') {
        if (gameSession.selectedFlashIndices.length !== gameSession.expectedFlashCount) {
            alert(`请选择 ${gameSession.expectedFlashCount} 个跳动的颜色位置`);
            return;
        }
    }
    
    const answerData = {
        sessionId: gameSession.sessionId,
        userSequence: [...gameSession.selectedColors],
        userFlashIndices: gameSession.mode === 'hard' ? [...gameSession.selectedFlashIndices] : []
    };
    
    try {
        const result = await apiCall('/api/game/answer', 'POST', answerData);
        
        if (result.success) {
            if (result.correct) {
                gameSession.level = result.level;
                gameSession.colorSequence = result.colorSequence;
                gameSession.flashIndices = result.flashIndices;
                gameSession.expectedFlashCount = result.flashIndices.length;
                
                document.getElementById('current-level').textContent = gameSession.level;
                
                showCorrectFeedback();
            } else {
                showGameOver(result);
            }
        } else {
            alert(result.message);
        }
    } catch (error) {
        alert('网络错误，请重试');
    }
}

function showCorrectFeedback() {
    const instruction = document.getElementById('game-instruction');
    instruction.innerHTML = '<p style="color: #2ed573; font-weight: bold;">✓ 回答正确！准备下一关...</p>';
    
    setTimeout(() => {
        startRound();
    }, 1500);
}

function showGameOver(result) {
    document.getElementById('game-container').classList.add('hidden');
    document.getElementById('result-container').classList.remove('hidden');
    
    document.getElementById('result-level').textContent = result.finalLevel;
    document.getElementById('result-time').textContent = formatTime(result.totalTime);
    document.getElementById('result-correct').textContent = result.correctAnswers;
    document.getElementById('result-total').textContent = result.totalQuestions;
    document.getElementById('result-accuracy').textContent = result.accuracy + '%';
}

function formatTime(seconds) {
    if (seconds < 60) {
        return seconds + '秒';
    }
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return mins + '分' + secs + '秒';
}

function playAgain() {
    startGame(gameSession.mode);
}

function backToMain() {
    showMainScreen();
}

async function quitGame() {
    if (gameSession.sessionId) {
        try {
            await apiCall('/api/game/quit', 'POST', { sessionId: gameSession.sessionId });
        } catch (error) {
            console.error('Quit game error:', error);
        }
    }
    showMainScreen();
}

document.addEventListener('DOMContentLoaded', () => {
    checkSession();
    
    document.getElementById('login-password').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') login();
    });
    
    document.getElementById('register-confirm').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') register();
    });
});
