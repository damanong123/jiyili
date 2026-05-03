const express = require('express');
const session = require('express-session');
const bodyParser = require('body-parser');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const path = require('path');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

app.use(session({
    secret: 'memory-game-secret-key-2024',
    resave: false,
    saveUninitialized: false,
    cookie: { secure: false, maxAge: 24 * 60 * 60 * 1000 }
}));

app.use(express.static(path.join(__dirname, 'public')));

const users = {};
const gameSessions = {};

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

function generateRandomColors(count) {
    const result = [];
    for (let i = 0; i < count; i++) {
        const randomIndex = Math.floor(Math.random() * COLORS.length);
        result.push(COLORS[randomIndex]);
    }
    return result;
}

function generateFlashingColors(colorSequence, flashCount) {
    const availableIndices = colorSequence.map((_, index) => index);
    const flashIndices = [];
    
    for (let i = 0; i < flashCount && availableIndices.length > 0; i++) {
        const randomPos = Math.floor(Math.random() * availableIndices.length);
        flashIndices.push(availableIndices[randomPos]);
        availableIndices.splice(randomPos, 1);
    }
    
    return flashIndices.sort((a, b) => a - b);
}

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.post('/api/register', (req, res) => {
    const { username, password } = req.body;
    
    if (!username || !password) {
        return res.json({ success: false, message: '用户名和密码不能为空' });
    }
    
    if (users[username]) {
        return res.json({ success: false, message: '用户名已存在' });
    }
    
    const hashedPassword = bcrypt.hashSync(password, 10);
    users[username] = {
        password: hashedPassword,
        scores: {
            simple: { highScore: 0, totalGames: 0 },
            hard: { highScore: 0, totalGames: 0 }
        }
    };
    
    req.session.user = { username };
    
    res.json({ success: true, message: '注册成功', user: { username } });
});

app.post('/api/login', (req, res) => {
    const { username, password } = req.body;
    
    if (!username || !password) {
        return res.json({ success: false, message: '用户名和密码不能为空' });
    }
    
    const user = users[username];
    if (!user || !bcrypt.compareSync(password, user.password)) {
        return res.json({ success: false, message: '用户名或密码错误' });
    }
    
    req.session.user = { username };
    
    res.json({ success: true, message: '登录成功', user: { username } });
});

app.get('/api/logout', (req, res) => {
    req.session.destroy();
    res.json({ success: true, message: '已登出' });
});

app.get('/api/user', (req, res) => {
    if (!req.session.user) {
        return res.json({ success: false, message: '未登录' });
    }
    
    const user = users[req.session.user.username];
    res.json({ 
        success: true, 
        user: { 
            username: req.session.user.username,
            scores: user.scores
        }
    });
});

app.post('/api/game/start', (req, res) => {
    if (!req.session.user) {
        return res.json({ success: false, message: '请先登录' });
    }
    
    const { mode } = req.body;
    
    if (mode !== 'simple' && mode !== 'hard') {
        return res.json({ success: false, message: '无效的游戏模式' });
    }
    
    const sessionId = req.sessionID + '-' + Date.now();
    const initialCount = 3;
    const initialFlashCount = mode === 'hard' ? 1 : 0;
    
    const colorSequence = generateRandomColors(initialCount);
    const flashIndices = mode === 'hard' ? generateFlashingColors(colorSequence, initialFlashCount) : [];
    
    gameSessions[sessionId] = {
        username: req.session.user.username,
        mode,
        level: 1,
        colorSequence,
        flashIndices,
        startTime: Date.now(),
        correctAnswers: 0,
        totalQuestions: 0
    };
    
    res.json({
        success: true,
        sessionId,
        mode,
        level: 1,
        colorSequence,
        flashIndices,
        colorNames: COLOR_NAMES
    });
});

app.post('/api/game/answer', (req, res) => {
    if (!req.session.user) {
        return res.json({ success: false, message: '请先登录' });
    }
    
    const { sessionId, userSequence, userFlashIndices } = req.body;
    
    const gameSession = gameSessions[sessionId];
    if (!gameSession) {
        return res.json({ success: false, message: '游戏会话不存在' });
    }
    
    if (gameSession.username !== req.session.user.username) {
        return res.json({ success: false, message: '无权访问此游戏会话' });
    }
    
    gameSession.totalQuestions++;
    
    let isCorrect = true;
    
    if (JSON.stringify(userSequence) !== JSON.stringify(gameSession.colorSequence)) {
        isCorrect = false;
    }
    
    if (gameSession.mode === 'hard' && isCorrect) {
        const sortedUserFlashIndices = [...userFlashIndices].sort((a, b) => a - b);
        if (JSON.stringify(sortedUserFlashIndices) !== JSON.stringify(gameSession.flashIndices)) {
            isCorrect = false;
        }
    }
    
    if (isCorrect) {
        gameSession.correctAnswers++;
        gameSession.level++;
        
        const newColorCount = 3 + Math.floor((gameSession.level - 1) / 2);
        const newFlashCount = gameSession.mode === 'hard' ? Math.min(1 + Math.floor((gameSession.level - 1) / 3), Math.floor(newColorCount / 2)) : 0;
        
        const newColorSequence = generateRandomColors(newColorCount);
        const newFlashIndices = gameSession.mode === 'hard' ? generateFlashingColors(newColorSequence, newFlashCount) : [];
        
        gameSession.colorSequence = newColorSequence;
        gameSession.flashIndices = newFlashIndices;
        
        res.json({
            success: true,
            correct: true,
            level: gameSession.level,
            colorSequence: newColorSequence,
            flashIndices: newFlashIndices,
            colorNames: COLOR_NAMES
        });
    } else {
        const endTime = Date.now();
        const totalTime = Math.floor((endTime - gameSession.startTime) / 1000);
        const accuracy = gameSession.totalQuestions > 0 
            ? Math.round((gameSession.correctAnswers / gameSession.totalQuestions) * 100) 
            : 0;
        
        const user = users[gameSession.username];
        if (user) {
            user.scores[gameSession.mode].totalGames++;
            if (gameSession.level > user.scores[gameSession.mode].highScore) {
                user.scores[gameSession.mode].highScore = gameSession.level - 1;
            }
        }
        
        delete gameSessions[sessionId];
        
        res.json({
            success: true,
            correct: false,
            gameOver: true,
            finalLevel: gameSession.level - 1,
            totalTime,
            correctAnswers: gameSession.correctAnswers,
            totalQuestions: gameSession.totalQuestions,
            accuracy
        });
    }
});

app.post('/api/game/quit', (req, res) => {
    const { sessionId } = req.body;
    
    if (gameSessions[sessionId]) {
        delete gameSessions[sessionId];
    }
    
    res.json({ success: true, message: '游戏已结束' });
});

app.listen(PORT, () => {
    console.log(`记忆力游戏服务器运行在 http://localhost:${PORT}`);
});
