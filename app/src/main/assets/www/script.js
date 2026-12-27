/**
 * Modern Chess APK - Complete Upgraded Edition
 * Offline-ready SVG pieces, Web Audio SFX, Haptics, Live Chess Clocks,
 * Board Themes, Flip Board, PST Minimax AI, and Online PeerJS Multiplayer.
 */

const SVG_PIECES = {
    w: {
        p: 'pieces/w_p.svg',
        n: 'pieces/w_n.svg',
        b: 'pieces/w_b.svg',
        r: 'pieces/w_r.svg',
        q: 'pieces/w_q.svg',
        k: 'pieces/w_k.svg'
    },
    b: {
        p: 'pieces/b_p.svg',
        n: 'pieces/b_n.svg',
        b: 'pieces/b_b.svg',
        r: 'pieces/b_r.svg',
        q: 'pieces/b_q.svg',
        k: 'pieces/b_k.svg'
    }
};

const PIECE_VALUES = {
    p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000
};

const MATERIAL_POINTS = {
    p: 1, n: 3, b: 3, r: 5, q: 9
};

// Classical Piece-Square Tables (from White's perspective; mirrored vertically for Black)
const PST = {
    p: [
        [0,  0,  0,  0,  0,  0,  0,  0],
        [50, 50, 50, 50, 50, 50, 50, 50],
        [10, 10, 20, 30, 30, 20, 10, 10],
        [5,  5, 10, 27, 27, 10,  5,  5],
        [0,  0,  0, 24, 24,  0,  0,  0],
        [5, -5,-10,  0,  0,-10, -5,  5],
        [5, 10, 10,-20,-20, 10, 10,  5],
        [0,  0,  0,  0,  0,  0,  0,  0]
    ],
    n: [
        [-50,-40,-30,-30,-30,-30,-40,-50],
        [-40,-20,  0,  0,  0,  0,-20,-40],
        [-30,  0, 10, 15, 15, 10,  0,-30],
        [-30,  5, 15, 20, 20, 15,  5,-30],
        [-30,  0, 15, 20, 20, 15,  0,-30],
        [-30,  5, 10, 15, 15, 10,  5,-30],
        [-40,-20,  0,  5,  5,  0,-20,-40],
        [-50,-40,-30,-30,-30,-30,-40,-50]
    ],
    b: [
        [-20,-10,-10,-10,-10,-10,-10,-20],
        [-10,  0,  0,  0,  0,  0,  0,-10],
        [-10,  0,  5, 10, 10,  5,  0,-10],
        [-10,  5,  5, 10, 10,  5,  5,-10],
        [-10,  0, 10, 10, 10, 10,  0,-10],
        [-10, 10, 10, 10, 10, 10, 10,-10],
        [-10,  5,  0,  0,  0,  0,  5,-10],
        [-20,-10,-10,-10,-10,-10,-10,-20]
    ],
    r: [
        [0,  0,  0,  0,  0,  0,  0,  0],
        [5, 10, 10, 10, 10, 10, 10,  5],
        [-5,  0,  0,  0,  0,  0,  0, -5],
        [-5,  0,  0,  0,  0,  0,  0, -5],
        [-5,  0,  0,  0,  0,  0,  0, -5],
        [-5,  0,  0,  0,  0,  0,  0, -5],
        [-5,  0,  0,  0,  0,  0,  0, -5],
        [0,  0,  0,  5,  5,  0,  0,  0]
    ],
    q: [
        [-20,-10,-10, -5, -5,-10,-10,-20],
        [-10,  0,  0,  0,  0,  0,  0,-10],
        [-10,  0,  5,  5,  5,  5,  0,-10],
        [-5,   0,  5,  5,  5,  5,  0, -5],
        [0,    0,  5,  5,  5,  5,  0, -5],
        [-10,  5,  5,  5,  5,  5,  0,-10],
        [-10,  0,  5,  0,  0,  0,  0,-10],
        [-20,-10,-10, -5, -5,-10,-10,-20]
    ],
    k: [
        [-30,-40,-40,-50,-50,-40,-40,-30],
        [-30,-40,-40,-50,-50,-40,-40,-30],
        [-30,-40,-40,-50,-50,-40,-40,-30],
        [-30,-40,-40,-50,-50,-40,-40,-30],
        [-20,-30,-30,-40,-40,-30,-30,-20],
        [-10,-20,-20,-20,-20,-20,-20,-10],
        [20,  20,  0,  0,  0,  0, 20, 20],
        [20,  30, 10,  0,  0, 10, 30, 20]
    ]
};

const THEMES = ['classic', 'wood', 'ocean', 'slate'];

// --- Native Haptics Helper ---
function triggerHaptic(ms = 14) {
    try {
        if (window.AndroidBridge && typeof window.AndroidBridge.vibrate === 'function') {
            window.AndroidBridge.vibrate(ms);
        } else if (navigator.vibrate) {
            navigator.vibrate(ms);
        }
    } catch (_) {
        // Optional
    }
}

// --- Synthesized Sound Manager (Zero external audio files needed) ---
class SoundManager {
    constructor() {
        this.enabled = localStorage.getItem('chess_sound') !== 'off';
        this.ctx = null;
    }

    ensureContext() {
        if (!this.enabled) return null;
        if (!this.ctx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (AudioCtx) {
                this.ctx = new AudioCtx();
            }
        }
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => {});
        }
        return this.ctx;
    }

    toggle() {
        this.enabled = !this.enabled;
        localStorage.setItem('chess_sound', this.enabled ? 'on' : 'off');
        this.updateButton();
        if (this.enabled) this.play('move');
    }

    updateButton() {
        const btn = document.getElementById('sound-btn');
        if (btn) {
            btn.textContent = this.enabled ? '🔊' : '🔇';
            btn.title = this.enabled ? 'Desactivar sonido' : 'Activar sonido';
        }
    }

    tone(freq, duration, type = 'sine', gainVal = 0.14, delay = 0) {
        const ctx = this.ensureContext();
        if (!ctx) return;
        const start = ctx.currentTime + delay;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, start);
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.65), start + duration);
        gain.gain.setValueAtTime(gainVal, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + duration);
    }

    play(kind) {
        if (!this.enabled) return;
        switch (kind) {
            case 'move':
                this.tone(240, 0.065, 'triangle', 0.16);
                break;
            case 'capture':
                this.tone(160, 0.09, 'sawtooth', 0.15);
                this.tone(100, 0.08, 'triangle', 0.18, 0.02);
                break;
            case 'castle':
                this.tone(240, 0.06, 'triangle', 0.15, 0);
                this.tone(310, 0.07, 'triangle', 0.15, 0.07);
                break;
            case 'check':
                this.tone(520, 0.11, 'sine', 0.16, 0);
                this.tone(660, 0.14, 'sine', 0.16, 0.08);
                break;
            case 'promote':
                this.tone(392, 0.09, 'sine', 0.15, 0);
                this.tone(523, 0.11, 'sine', 0.15, 0.08);
                this.tone(659, 0.14, 'sine', 0.16, 0.16);
                break;
            case 'gameOver':
                this.tone(440, 0.14, 'triangle', 0.16, 0);
                this.tone(554, 0.14, 'triangle', 0.16, 0.13);
                this.tone(659, 0.28, 'triangle', 0.18, 0.26);
                break;
        }
    }
}

const soundManager = new SoundManager();

// --- Network Manager for PeerJS ---
class NetworkManager {
    constructor(gameManager) {
        this.peer = null;
        this.conn = null;
        this.myId = null;
        this.gameManager = gameManager;
        this.isHost = false;
    }

    init() {
        const idDisplay = document.getElementById('my-peer-id');
        const hostStatus = document.getElementById('host-status');

        if (typeof Peer === 'undefined') {
            if (idDisplay) idDisplay.textContent = 'No disponible';
            if (hostStatus) hostStatus.textContent = 'PeerJS no está cargado. Verifica tu conexión.';
            return;
        }

        this.destroy();

        try {
            this.peer = new Peer(null, { debug: 1 });
        } catch (err) {
            if (hostStatus) hostStatus.textContent = 'Error al iniciar conexión online.';
            return;
        }

        this.peer.on('open', (id) => {
            this.myId = id;
            if (idDisplay) idDisplay.textContent = id;
            if (hostStatus) hostStatus.textContent = 'Listo · Esperando a tu amigo...';
        });

        this.peer.on('connection', (conn) => {
            this.handleConnection(conn, true);
        });

        this.peer.on('error', (err) => {
            let msg = 'Error de conexión';
            if (err.type === 'peer-unavailable') {
                msg = 'ID no encontrado. Verifica el código.';
            } else if (err.type === 'network' || err.type === 'server-error') {
                msg = 'Sin conexión a internet para jugar online.';
            }
            const joinStatus = document.getElementById('join-status');
            if (joinStatus) joinStatus.textContent = msg;
            if (hostStatus && !this.myId) hostStatus.textContent = msg;
        });
    }

    destroy() {
        if (this.conn) {
            try { this.conn.close(); } catch (_) {}
            this.conn = null;
        }
        if (this.peer) {
            try { this.peer.destroy(); } catch (_) {}
            this.peer = null;
        }
        this.myId = null;
    }

    connect(peerId) {
        if (!this.peer) {
            document.getElementById('join-status').textContent = 'Esperando conexión con el servidor...';
            return;
        }
        const trimmed = peerId.trim();
        if (!trimmed) return;
        const conn = this.peer.connect(trimmed);
        this.handleConnection(conn, false);
    }

    handleConnection(conn, isIncoming) {
        if (this.conn) {
            try { this.conn.close(); } catch (_) {}
        }
        this.conn = conn;
        this.isHost = isIncoming;

        this.conn.on('open', () => {
            document.getElementById('host-status').textContent = '¡Conectado!';
            document.getElementById('join-status').textContent = '¡Conectado!';

            if (this.isHost) {
                setTimeout(() => {
                    this.conn.send({
                        type: 'START',
                        color: 'b',
                        minutes: selectedMinutes
                    });
                    this.gameManager.startOnlineGame(true, selectedMinutes);
                }, 400);
            }
        });

        this.conn.on('data', (data) => {
            if (data.type === 'START') {
                const mins = typeof data.minutes === 'number' ? data.minutes : selectedMinutes;
                this.gameManager.startOnlineGame(false, mins);
            } else if (data.type === 'MOVE') {
                this.gameManager.handleNetworkMove(data.move);
            } else if (data.type === 'GAME_OVER') {
                alert('El oponente abandonó la partida.');
                returnToMenu();
            }
        });

        this.conn.on('close', () => {
            if (currentGame && currentGame.mode === 'online' && !currentGame.gameOver) {
                alert('La conexión con tu oponente se cerró.');
                returnToMenu();
            }
        });
    }

    sendMove(move) {
        if (this.conn && this.conn.open) {
            this.conn.send({ type: 'MOVE', move });
        }
    }
}

// --- Chess Game Engine ---
class ChessGame {
    constructor(mode = 'pvp', difficulty = 'medium', networkManager = null, playerColor = 'w', timeMinutes = 10) {
        this.board = [];
        this.turn = 'w';
        this.selectedSquare = null;
        this.validMoves = [];
        this.moveHistory = [];
        this.captured = { w: [], b: [] };
        this.gameOver = false;
        this.mode = mode; // 'pvp', 'ai', 'online'
        this.difficulty = difficulty; // 'easy', 'medium', 'hard'
        this.aiDepth = difficulty === 'easy' ? 1 : (difficulty === 'hard' ? 3 : 2);
        this.networkManager = networkManager;
        this.myColor = playerColor;
        this.isFlipped = (mode === 'online' && playerColor === 'b');
        this.boardHistory = [];
        this.lastMove = null;
        this.pendingMove = null;
        this.promotionData = null;
        this.aiThinking = false;
        this.aiTimeoutId = null;

        // Clock state
        this.timeMinutes = timeMinutes;
        this.clocks = {
            w: timeMinutes > 0 ? timeMinutes * 60 * 1000 : null,
            b: timeMinutes > 0 ? timeMinutes * 60 * 1000 : null
        };
        this.timerInterval = null;
        this.lastTickAt = null;

        this.gameState = this.createInitialGameState();

        this.initBoard();
        this.updatePlayerLabels();
        this.renderBoard();
        this.updateMoveHistory();
        this.updateCapturedDisplay();
        this.updateStatusBar();
        this.updateClocksDisplay();
        this.startClock();
    }

    createInitialGameState() {
        return {
            wKingMoved: false,
            bKingMoved: false,
            wRookKMoved: false,
            wRookQMoved: false,
            bRookKMoved: false,
            bRookQMoved: false,
            enPassantTarget: null,
            halfMoveClock: 0
        };
    }

    destroy() {
        this.stopClock();
        if (this.aiTimeoutId) {
            clearTimeout(this.aiTimeoutId);
            this.aiTimeoutId = null;
        }
    }

    initBoard() {
        const setupRow = (color) => ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'].map(type => ({ type, color }));
        const pawnRow = (color) => Array(8).fill(null).map(() => ({ type: 'p', color }));
        const emptyRow = () => Array(8).fill(null);

        this.board = [
            setupRow('b'),
            pawnRow('b'),
            emptyRow(),
            emptyRow(),
            emptyRow(),
            emptyRow(),
            pawnRow('w'),
            setupRow('w')
        ];

        this.moveHistory = [];
        this.captured = { w: [], b: [] };
        this.boardHistory = [];
        this.turn = 'w';
        this.gameOver = false;
        this.lastMove = null;
        this.pendingMove = null;
        this.promotionData = null;
        this.aiThinking = false;
        this.gameState = this.createInitialGameState();

        this.clocks = {
            w: this.timeMinutes > 0 ? this.timeMinutes * 60 * 1000 : null,
            b: this.timeMinutes > 0 ? this.timeMinutes * 60 * 1000 : null
        };

        document.getElementById('promotion-modal').classList.add('hidden');
        document.getElementById('game-over-modal').classList.add('hidden');
    }

    // Determine which color is shown at the top/bottom panel based on flip state
    getBottomColor() {
        return this.isFlipped ? 'b' : 'w';
    }

    getTopColor() {
        return this.isFlipped ? 'w' : 'b';
    }

    getColorLabel(color) {
        if (this.mode === 'online') {
            const isMe = color === this.myColor;
            const colorName = color === 'w' ? 'Blancas' : 'Negras';
            return isMe ? `Tú (${colorName})` : `Oponente (${colorName})`;
        }
        if (this.mode === 'ai') {
            if (color === 'b') {
                const lvl = this.difficulty === 'easy' ? 'Fácil' : (this.difficulty === 'hard' ? 'Difícil' : 'Medio');
                return `IA · ${lvl}`;
            }
            return 'Tú (Blancas)';
        }
        return color === 'w' ? 'Blancas' : 'Negras';
    }

    updatePlayerLabels() {
        const topColor = this.getTopColor();
        const bottomColor = this.getBottomColor();

        document.getElementById('name-top').textContent = this.getColorLabel(topColor);
        document.getElementById('name-bottom').textContent = this.getColorLabel(bottomColor);

        const avatarTop = document.getElementById('avatar-top');
        const avatarBottom = document.getElementById('avatar-bottom');

        avatarTop.textContent = topColor === 'w' ? '♔' : '♚';
        avatarTop.className = `avatar ${topColor === 'w' ? 'avatar-white' : 'avatar-black'}`;

        avatarBottom.textContent = bottomColor === 'w' ? '♔' : '♚';
        avatarBottom.className = `avatar ${bottomColor === 'w' ? 'avatar-white' : 'avatar-black'}`;

        this.updateActiveTurnPanels();
    }

    updateActiveTurnPanels() {
        const topPanel = document.getElementById('panel-top');
        const bottomPanel = document.getElementById('panel-bottom');
        const topColor = this.getTopColor();
        const bottomColor = this.getBottomColor();

        topPanel.classList.toggle('active-turn', !this.gameOver && this.turn === topColor);
        bottomPanel.classList.toggle('active-turn', !this.gameOver && this.turn === bottomColor);
    }

    toggleFlip() {
        this.isFlipped = !this.isFlipped;
        this.updatePlayerLabels();
        this.renderBoard();
        this.updateCapturedDisplay();
        this.updateClocksDisplay();
        triggerHaptic(10);
    }

    // --- Live Chess Clocks ---
    startClock() {
        this.stopClock();
        if (this.timeMinutes <= 0) {
            this.updateClocksDisplay();
            return;
        }
        this.lastTickAt = Date.now();
        this.timerInterval = setInterval(() => {
            if (this.gameOver || this.promotionData) {
                this.lastTickAt = Date.now();
                return;
            }
            // Start ticking once at least one move has been made
            if (this.moveHistory.length === 0) {
                this.lastTickAt = Date.now();
                return;
            }
            const now = Date.now();
            const delta = now - this.lastTickAt;
            this.lastTickAt = now;

            this.clocks[this.turn] = Math.max(0, this.clocks[this.turn] - delta);
            this.updateClocksDisplay();

            if (this.clocks[this.turn] <= 0) {
                this.endGame('timeout');
            }
        }, 250);
    }

    stopClock() {
        if (this.timerInterval) {
            clearInterval(this.timerInterval);
            this.timerInterval = null;
        }
    }

    formatClock(ms) {
        if (ms === null) return '∞';
        const totalSec = Math.ceil(ms / 1000);
        const mins = Math.floor(totalSec / 60);
        const secs = totalSec % 60;
        return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    }

    updateClocksDisplay() {
        const topColor = this.getTopColor();
        const bottomColor = this.getBottomColor();
        const topEl = document.getElementById('timer-top');
        const bottomEl = document.getElementById('timer-bottom');

        const topMs = this.clocks[topColor];
        const bottomMs = this.clocks[bottomColor];

        topEl.textContent = this.formatClock(topMs);
        bottomEl.textContent = this.formatClock(bottomMs);

        topEl.classList.toggle('unlimited', topMs === null);
        bottomEl.classList.toggle('unlimited', bottomMs === null);

        topEl.classList.toggle('low-time', topMs !== null && topMs > 0 && topMs <= 30000 && !this.gameOver && this.turn === topColor);
        bottomEl.classList.toggle('low-time', bottomMs !== null && bottomMs > 0 && bottomMs <= 30000 && !this.gameOver && this.turn === bottomColor);
    }

    updateStatusBar() {
        const pill = document.getElementById('game-status-pill');
        const dot = document.getElementById('turn-dot');
        const text = document.getElementById('game-status-text');

        pill.classList.remove('in-check', 'thinking');
        dot.className = `turn-dot ${this.turn === 'w' ? 'white' : 'black'}`;

        if (this.gameOver) {
            text.textContent = 'Partida terminada';
        } else if (this.aiThinking) {
            pill.classList.add('thinking');
            text.textContent = 'IA pensando...';
        } else if (this.isInCheck(this.turn)) {
            pill.classList.add('in-check');
            text.textContent = `¡Jaque! · ${this.turn === 'w' ? 'Blancas' : 'Negras'}`;
        } else {
            text.textContent = `Turno: ${this.turn === 'w' ? 'Blancas' : 'Negras'}`;
        }

        this.updateActiveTurnPanels();
    }

    renderBoard() {
        const boardEl = document.getElementById('chessboard');
        boardEl.innerHTML = '';

        const files = 'abcdefgh';
        const ranks = '87654321';

        for (let viewRow = 0; viewRow < 8; viewRow++) {
            for (let viewCol = 0; viewCol < 8; viewCol++) {
                const row = this.isFlipped ? 7 - viewRow : viewRow;
                const col = this.isFlipped ? 7 - viewCol : viewCol;

                const square = document.createElement('div');
                square.className = `square ${(row + col) % 2 === 0 ? 'light' : 'dark'}`;
                square.dataset.row = row;
                square.dataset.col = col;

                // Last move highlight
                if (this.lastMove &&
                    ((this.lastMove.fromRow === row && this.lastMove.fromCol === col) ||
                     (this.lastMove.toRow === row && this.lastMove.toCol === col))) {
                    square.classList.add('last-move');
                }

                // Coordinates on left and bottom edges of current view
                if (viewCol === 0) {
                    const rankSpan = document.createElement('span');
                    rankSpan.className = 'coord-rank';
                    rankSpan.textContent = ranks[row];
                    square.appendChild(rankSpan);
                }
                if (viewRow === 7) {
                    const fileSpan = document.createElement('span');
                    fileSpan.className = 'coord-file';
                    fileSpan.textContent = files[col];
                    square.appendChild(fileSpan);
                }

                const piece = this.board[row][col];
                if (piece) {
                    const pieceEl = document.createElement('div');
                    pieceEl.className = 'piece';
                    pieceEl.style.backgroundImage = `url('${SVG_PIECES[piece.color][piece.type]}')`;
                    square.appendChild(pieceEl);

                    if (piece.type === 'k' && this.isInCheck(piece.color)) {
                        square.classList.add('in-check');
                    }
                }

                boardEl.appendChild(square);
            }
        }
    }

    resetGame() {
        if (this.mode === 'online') {
            if (window.AndroidBridge && window.AndroidBridge.showToast) {
                window.AndroidBridge.showToast('No se puede reiniciar una partida online');
            }
            return;
        }
        if (this.aiTimeoutId) {
            clearTimeout(this.aiTimeoutId);
            this.aiTimeoutId = null;
        }
        this.initBoard();
        this.deselectSquare();
        this.renderBoard();
        this.updateMoveHistory();
        this.updateCapturedDisplay();
        this.updateStatusBar();
        this.updateClocksDisplay();
        this.startClock();
        triggerHaptic(15);
    }

    undoMove() {
        if (this.mode === 'online') return;
        if (this.boardHistory.length === 0) return;

        if (this.aiTimeoutId) {
            clearTimeout(this.aiTimeoutId);
            this.aiTimeoutId = null;
            this.aiThinking = false;
        }

        // In AI mode, pop back until it's White's turn so the player can replay cleanly
        let previousState = this.boardHistory.pop();
        if (this.mode === 'ai' && previousState.turn === 'b' && this.boardHistory.length > 0) {
            previousState = this.boardHistory.pop();
        }

        this.board = previousState.board;
        this.turn = previousState.turn;
        this.gameState = previousState.gameState;
        this.captured = previousState.captured;
        this.moveHistory = previousState.moveHistory;
        this.lastMove = previousState.lastMove;
        this.clocks = { ...previousState.clocks };
        this.gameOver = false;
        this.pendingMove = null;
        this.promotionData = null;

        document.getElementById('promotion-modal').classList.add('hidden');
        document.getElementById('game-over-modal').classList.add('hidden');

        this.deselectSquare();
        this.renderBoard();
        this.updateMoveHistory();
        this.updateCapturedDisplay();
        this.updateStatusBar();
        this.updateClocksDisplay();
        this.startClock();
        triggerHaptic(12);
    }

    saveState() {
        this.boardHistory.push({
            board: this.copyBoard(),
            turn: this.turn,
            gameState: { ...this.gameState },
            captured: { w: [...this.captured.w], b: [...this.captured.b] },
            moveHistory: this.moveHistory.map(m => ({ ...m })),
            lastMove: this.lastMove ? { ...this.lastMove } : null,
            clocks: { ...this.clocks }
        });
    }

    handleSquareClick(e) {
        if (this.gameOver || this.promotionData || this.aiThinking) return;
        if (this.mode === 'online' && this.turn !== this.myColor) return;
        if (this.mode === 'ai' && this.turn === 'b') return;

        const square = e.target.closest('.square');
        if (!square) return;

        const row = parseInt(square.dataset.row, 10);
        const col = parseInt(square.dataset.col, 10);
        const clickedPiece = this.board[row][col];

        if (this.selectedSquare) {
            const move = this.validMoves.find(m => m.row === row && m.col === col);
            if (move) {
                this.executeMove(move);
                return;
            }
        }

        if (clickedPiece && clickedPiece.color === this.turn) {
            this.selectSquare(row, col);
        } else {
            this.deselectSquare();
        }
    }

    selectSquare(row, col) {
        this.deselectSquare();
        this.selectedSquare = { row, col };
        this.validMoves = this.getValidMoves(row, col, this.board[row][col], true);

        const squareEl = document.querySelector(`.square[data-row="${row}"][data-col="${col}"]`);
        if (squareEl) squareEl.classList.add('highlighted');

        this.validMoves.forEach(move => {
            const el = document.querySelector(`.square[data-row="${move.row}"][data-col="${move.col}"]`);
            if (!el) return;
            const hint = document.createElement('div');
            const isCapture = Boolean(this.board[move.row][move.col]) || Boolean(move.enPassant);
            hint.className = isCapture ? 'hint-capture' : 'hint-dot';
            el.appendChild(hint);
        });
    }

    deselectSquare() {
        if (this.selectedSquare) {
            const squareEl = document.querySelector(`.square[data-row="${this.selectedSquare.row}"][data-col="${this.selectedSquare.col}"]`);
            if (squareEl) squareEl.classList.remove('highlighted');
        }
        document.querySelectorAll('.hint-dot, .hint-capture').forEach(el => el.remove());
        this.selectedSquare = null;
        this.validMoves = [];
    }

    executeMove(move, isAI = false, isNetwork = false) {
        if (!isNetwork) this.saveState();

        const fromRow = this.selectedSquare ? this.selectedSquare.row : move.fromRow;
        const fromCol = this.selectedSquare ? this.selectedSquare.col : move.fromCol;

        const piece = this.board[fromRow][fromCol];
        if (!piece) return;

        const targetPiece = this.board[move.row][move.col];
        let capturedOccurred = Boolean(targetPiece);

        if (piece.type === 'k') {
            if (piece.color === 'w') this.gameState.wKingMoved = true;
            else this.gameState.bKingMoved = true;
        }
        if (piece.type === 'r') {
            if (piece.color === 'w') {
                if (fromCol === 0) this.gameState.wRookQMoved = true;
                if (fromCol === 7) this.gameState.wRookKMoved = true;
            } else {
                if (fromCol === 0) this.gameState.bRookQMoved = true;
                if (fromCol === 7) this.gameState.bRookKMoved = true;
            }
        }
        // If a rook on its home corner is captured, revoke castling right for that corner
        if (targetPiece && targetPiece.type === 'r') {
            if (move.row === 7 && move.col === 0) this.gameState.wRookQMoved = true;
            if (move.row === 7 && move.col === 7) this.gameState.wRookKMoved = true;
            if (move.row === 0 && move.col === 0) this.gameState.bRookQMoved = true;
            if (move.row === 0 && move.col === 7) this.gameState.bRookKMoved = true;
        }

        if (move.castle) {
            const rookFromCol = move.castle === 'K' ? 7 : 0;
            const rookToCol = move.castle === 'K' ? 5 : 3;
            this.board[move.row][rookToCol] = this.board[move.row][rookFromCol];
            this.board[move.row][rookFromCol] = null;
        }

        if (move.enPassant) {
            const capturedRow = piece.color === 'w' ? move.row + 1 : move.row - 1;
            const epPawn = this.board[capturedRow][move.col];
            if (epPawn) {
                this.captured[this.turn].push(epPawn.type);
                this.board[capturedRow][move.col] = null;
                capturedOccurred = true;
            }
        }

        this.board[move.row][move.col] = piece;
        this.board[fromRow][fromCol] = null;

        if (targetPiece) {
            this.captured[this.turn].push(targetPiece.type);
        }

        if (piece.type === 'p' && Math.abs(move.row - fromRow) === 2) {
            this.gameState.enPassantTarget = { row: (fromRow + move.row) / 2, col: move.col };
        } else {
            this.gameState.enPassantTarget = null;
        }

        if (piece.type === 'p' || capturedOccurred) {
            this.gameState.halfMoveClock = 0;
        } else {
            this.gameState.halfMoveClock++;
        }

        // Handle Pawn Promotion
        if (piece.type === 'p' && (move.row === 0 || move.row === 7)) {
            if (isAI || isNetwork) {
                const promoType = move.promotion || 'q';
                this.board[move.row][move.col].type = promoType;
                this.finishMove(fromRow, fromCol, move.row, move.col, piece, capturedOccurred, move, promoType, isNetwork);
                return;
            } else {
                this.pendingMove = {
                    fromRow, fromCol,
                    toRow: move.row, toCol: move.col,
                    piece, capturedOccurred, move
                };
                this.deselectSquare();
                this.renderBoard();
                this.showPromotionModal(move.row, move.col, piece.color);
                return;
            }
        }

        if (this.mode === 'online' && !isNetwork) {
            this.networkManager.sendMove({
                fromRow, fromCol,
                row: move.row, col: move.col,
                castle: move.castle,
                enPassant: move.enPassant
            });
        }

        this.finishMove(fromRow, fromCol, move.row, move.col, piece, capturedOccurred, move, null, isNetwork);
    }

    finishMove(fromRow, fromCol, toRow, toCol, piece, capturedOccurred, move, promotionType = null, isNetwork = false) {
        this.lastMove = { fromRow, fromCol, toRow, toCol };
        const opponent = this.turn === 'w' ? 'b' : 'w';
        const givesCheck = this.isInCheck(opponent);
        const notation = this.getMoveNotation(fromRow, fromCol, toRow, toCol, piece, capturedOccurred, move, promotionType, givesCheck);

        if (this.turn === 'w') {
            this.moveHistory.push({ white: notation, black: null });
        } else if (this.moveHistory.length > 0) {
            this.moveHistory[this.moveHistory.length - 1].black = notation;
        } else {
            this.moveHistory.push({ white: null, black: notation });
        }

        this.turn = opponent;
        this.lastTickAt = Date.now();
        this.pendingMove = null;

        this.deselectSquare();
        this.renderBoard();
        this.updateMoveHistory();
        this.updateCapturedDisplay();
        this.updateClocksDisplay();

        // Check game termination
        const opponentHasMoves = this.hasAnyValidMoves(this.turn);
        if (givesCheck && !opponentHasMoves) {
            this.endGame('checkmate');
            return;
        } else if (!opponentHasMoves) {
            this.endGame('stalemate');
            return;
        } else if (this.gameState.halfMoveClock >= 100) {
            this.endGame('50move');
            return;
        } else if (this.isInsufficientMaterial()) {
            this.endGame('insufficient');
            return;
        }

        // Play audio & haptics
        if (givesCheck) {
            soundManager.play('check');
            triggerHaptic(35);
        } else if (promotionType) {
            soundManager.play('promote');
            triggerHaptic(25);
        } else if (move.castle) {
            soundManager.play('castle');
            triggerHaptic(18);
        } else if (capturedOccurred) {
            soundManager.play('capture');
            triggerHaptic(24);
        } else {
            soundManager.play('move');
            triggerHaptic(12);
        }

        this.updateStatusBar();

        // Trigger AI reply reliably (including after human pawn promotion!)
        if (this.mode === 'ai' && !this.gameOver && this.turn === 'b') {
            this.scheduleAIMove();
        }
    }

    scheduleAIMove() {
        this.aiThinking = true;
        this.updateStatusBar();
        this.aiTimeoutId = setTimeout(() => {
            this.aiTimeoutId = null;
            this.makeAIMove();
        }, 120);
    }

    showPromotionModal(row, col, color) {
        this.promotionData = { row, col, color };
        const modal = document.getElementById('promotion-modal');
        modal.querySelectorAll('.promo-piece').forEach(btn => {
            const type = btn.dataset.piece;
            btn.style.backgroundImage = `url('${SVG_PIECES[color][type]}')`;
        });
        modal.classList.remove('hidden');
    }

    handlePromotion(e) {
        const btn = e.target.closest('.promo-piece');
        if (!btn || !this.promotionData || !this.pendingMove) return;

        const pieceType = btn.dataset.piece;
        const { row, col } = this.promotionData;
        this.board[row][col].type = pieceType;

        document.getElementById('promotion-modal').classList.add('hidden');
        this.promotionData = null;

        const pm = this.pendingMove;

        // Send online move WITH chosen promotion piece!
        if (this.mode === 'online') {
            this.networkManager.sendMove({
                fromRow: pm.fromRow,
                fromCol: pm.fromCol,
                row: pm.toRow,
                col: pm.toCol,
                castle: pm.move.castle,
                enPassant: pm.move.enPassant,
                promotion: pieceType
            });
        }

        this.finishMove(pm.fromRow, pm.fromCol, pm.toRow, pm.toCol, { type: 'p', color: pm.piece.color }, pm.capturedOccurred, pm.move, pieceType);
    }

    getMoveNotation(fromRow, fromCol, toRow, toCol, piece, capture, move, promotionType, givesCheck) {
        const files = 'abcdefgh';
        const ranks = '87654321';
        let notation = '';

        if (move.castle) {
            notation = move.castle === 'K' ? 'O-O' : 'O-O-O';
        } else {
            if (piece.type !== 'p') {
                notation += piece.type.toUpperCase();
            } else if (capture) {
                notation += files[fromCol];
            }
            if (capture) notation += 'x';
            notation += files[toCol] + ranks[toRow];
            if (promotionType) {
                notation += '=' + promotionType.toUpperCase();
            }
        }

        if (givesCheck) {
            notation += this.hasAnyValidMoves(piece.color === 'w' ? 'b' : 'w') ? '+' : '#';
        }
        return notation;
    }

    // --- Move Generation & Validation ---
    getValidMoves(row, col, piece, checkSafety = true) {
        if (!piece) return [];
        const rawMoves = [];

        switch (piece.type) {
            case 'p': this.getPawnMoves(row, col, piece.color, rawMoves); break;
            case 'r': this.getSlidingMoves(row, col, piece.color, [[0, 1], [0, -1], [1, 0], [-1, 0]], rawMoves); break;
            case 'n': this.getKnightMoves(row, col, piece.color, rawMoves); break;
            case 'b': this.getSlidingMoves(row, col, piece.color, [[1, 1], [1, -1], [-1, 1], [-1, -1]], rawMoves); break;
            case 'q': this.getSlidingMoves(row, col, piece.color, [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]], rawMoves); break;
            case 'k': this.getKingMoves(row, col, piece.color, rawMoves, checkSafety); break;
        }

        if (!checkSafety) return rawMoves;

        return rawMoves.filter(move => {
            if (move.castle) {
                if (this.isInCheck(piece.color)) return false;
                const passCol = move.castle === 'K' ? 5 : 3;
                const destCol = move.castle === 'K' ? 6 : 2;
                const enemy = piece.color === 'w' ? 'b' : 'w';
                if (this.isSquareAttacked(row, passCol, enemy)) return false;
                if (this.isSquareAttacked(row, destCol, enemy)) return false;
                return true;
            }
            return !this.wouldBeInCheck(row, col, move, piece.color);
        });
    }

    getPawnMoves(row, col, color, moves) {
        const dir = color === 'w' ? -1 : 1;
        const startRow = color === 'w' ? 6 : 1;

        if (this.isValidPos(row + dir, col) && !this.board[row + dir][col]) {
            moves.push({ row: row + dir, col });
            if (row === startRow && !this.board[row + 2 * dir][col]) {
                moves.push({ row: row + 2 * dir, col });
            }
        }

        for (const dc of [-1, 1]) {
            const r = row + dir;
            const c = col + dc;
            if (this.isValidPos(r, c)) {
                const target = this.board[r][c];
                if (target && target.color !== color) {
                    moves.push({ row: r, col: c });
                } else if (this.gameState.enPassantTarget &&
                    this.gameState.enPassantTarget.row === r &&
                    this.gameState.enPassantTarget.col === c) {
                    moves.push({ row: r, col: c, enPassant: true });
                }
            }
        }
    }

    getSlidingMoves(row, col, color, directions, moves) {
        for (const [dr, dc] of directions) {
            let r = row + dr;
            let c = col + dc;
            while (this.isValidPos(r, c)) {
                const target = this.board[r][c];
                if (!target) {
                    moves.push({ row: r, col: c });
                } else {
                    if (target.color !== color) moves.push({ row: r, col: c });
                    break;
                }
                r += dr;
                c += dc;
            }
        }
    }

    getKnightMoves(row, col, color, moves) {
        const offsets = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
        for (const [dr, dc] of offsets) {
            const r = row + dr;
            const c = col + dc;
            if (this.isValidPos(r, c)) {
                const target = this.board[r][c];
                if (!target || target.color !== color) {
                    moves.push({ row: r, col: c });
                }
            }
        }
    }

    getKingMoves(row, col, color, moves, includeCastling = true) {
        for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
                if (dr === 0 && dc === 0) continue;
                const r = row + dr;
                const c = col + dc;
                if (this.isValidPos(r, c)) {
                    const target = this.board[r][c];
                    if (!target || target.color !== color) {
                        moves.push({ row: r, col: c });
                    }
                }
            }
        }

        if (!includeCastling) return;

        const isWhite = color === 'w';
        const kingMoved = isWhite ? this.gameState.wKingMoved : this.gameState.bKingMoved;
        const rank = isWhite ? 7 : 0;

        if (!kingMoved && row === rank && col === 4) {
            const rookKMoved = isWhite ? this.gameState.wRookKMoved : this.gameState.bRookKMoved;
            const rookK = this.board[rank][7];
            if (!rookKMoved && rookK && rookK.type === 'r' && rookK.color === color &&
                !this.board[rank][5] && !this.board[rank][6]) {
                moves.push({ row: rank, col: 6, castle: 'K' });
            }

            const rookQMoved = isWhite ? this.gameState.wRookQMoved : this.gameState.bRookQMoved;
            const rookQ = this.board[rank][0];
            if (!rookQMoved && rookQ && rookQ.type === 'r' && rookQ.color === color &&
                !this.board[rank][1] && !this.board[rank][2] && !this.board[rank][3]) {
                moves.push({ row: rank, col: 2, castle: 'Q' });
            }
        }
    }

    isValidPos(row, col) {
        return row >= 0 && row < 8 && col >= 0 && col < 8;
    }

    isInCheck(color) {
        let kingPos = null;
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const p = this.board[r][c];
                if (p && p.type === 'k' && p.color === color) {
                    kingPos = { row: r, col: c };
                    break;
                }
            }
            if (kingPos) break;
        }
        if (!kingPos) return false;
        return this.isSquareAttacked(kingPos.row, kingPos.col, color === 'w' ? 'b' : 'w');
    }

    isSquareAttacked(row, col, attackerColor) {
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const p = this.board[r][c];
                if (!p || p.color !== attackerColor) continue;
                if (p.type === 'p') {
                    const dir = attackerColor === 'w' ? -1 : 1;
                    if (r + dir === row && (c - 1 === col || c + 1 === col)) return true;
                } else {
                    const moves = this.getValidMoves(r, c, p, false);
                    if (moves.some(m => m.row === row && m.col === col && !m.castle)) return true;
                }
            }
        }
        return false;
    }

    wouldBeInCheck(fromRow, fromCol, move, color) {
        const savedBoard = this.copyBoard();
        this.applyMove(move, fromRow, fromCol);
        const inCheck = this.isInCheck(color);
        this.board = savedBoard;
        return inCheck;
    }

    copyBoard() {
        return this.board.map(row => row.map(p => (p ? { ...p } : null)));
    }

    applyMove(move, fromRow, fromCol) {
        const piece = this.board[fromRow][fromCol];
        if (!piece) return;

        if (move.castle) {
            const rookFromCol = move.castle === 'K' ? 7 : 0;
            const rookToCol = move.castle === 'K' ? 5 : 3;
            this.board[move.row][rookToCol] = this.board[move.row][rookFromCol];
            this.board[move.row][rookFromCol] = null;
        }

        if (move.enPassant) {
            const capturedRow = piece.color === 'w' ? move.row + 1 : move.row - 1;
            this.board[capturedRow][move.col] = null;
        }

        this.board[move.row][move.col] = piece;
        this.board[fromRow][fromCol] = null;

        if (piece.type === 'p' && (move.row === 0 || move.row === 7)) {
            this.board[move.row][move.col] = { type: move.promotion || 'q', color: piece.color };
        }
    }

    hasAnyValidMoves(color) {
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const p = this.board[r][c];
                if (p && p.color === color && this.getValidMoves(r, c, p, true).length > 0) {
                    return true;
                }
            }
        }
        return false;
    }

    isInsufficientMaterial() {
        const minors = [];
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const p = this.board[r][c];
                if (!p || p.type === 'k') continue;
                if (p.type === 'p' || p.type === 'r' || p.type === 'q') return false;
                minors.push({ type: p.type, color: p.color, sqColor: (r + c) % 2 });
            }
        }
        if (minors.length <= 1) return true; // K vs K, K+B vs K, K+N vs K
        if (minors.length === 2 && minors[0].type === 'b' && minors[1].type === 'b' &&
            minors[0].color !== minors[1].color && minors[0].sqColor === minors[1].sqColor) {
            return true; // K+B vs K+B on same-colored squares
        }
        return false;
    }

    endGame(reason) {
        this.gameOver = true;
        this.aiThinking = false;
        this.stopClock();
        this.updateStatusBar();
        this.updateClocksDisplay();

        soundManager.play('gameOver');
        triggerHaptic(60);

        const modal = document.getElementById('game-over-modal');
        const icon = document.getElementById('game-over-icon');
        const title = document.getElementById('game-over-title');
        const message = document.getElementById('game-over-message');

        const winner = this.turn === 'w' ? 'Negras' : 'Blancas';

        if (reason === 'checkmate') {
            icon.textContent = '🏆';
            title.textContent = '¡Jaque Mate!';
            message.textContent = `Ganan las ${winner}`;
        } else if (reason === 'timeout') {
            icon.textContent = '⏱️';
            title.textContent = '¡Tiempo Agotado!';
            message.textContent = `Ganan las ${winner} por tiempo`;
        } else if (reason === 'stalemate') {
            icon.textContent = '🤝';
            title.textContent = 'Tablas · Ahogado';
            message.textContent = 'El jugador no tiene movimientos legales';
        } else if (reason === 'insufficient') {
            icon.textContent = '🤝';
            title.textContent = 'Tablas';
            message.textContent = 'Material insuficiente para dar jaque mate';
        } else if (reason === '50move') {
            icon.textContent = '🤝';
            title.textContent = 'Tablas';
            message.textContent = 'Regla de los 50 movimientos';
        }

        modal.classList.remove('hidden');
    }

    // --- UI Updates ---
    updateCapturedDisplay() {
        const order = { q: 1, r: 2, b: 3, n: 4, p: 5 };
        const sortPieces = (arr) => [...arr].sort((a, b) => (order[a] || 9) - (order[b] || 9));

        const topColor = this.getTopColor();
        const bottomColor = this.getBottomColor();

        const renderIcons = (capturerColor) => {
            const victimColor = capturerColor === 'w' ? 'b' : 'w';
            return sortPieces(this.captured[capturerColor])
                .map(type => `<div class="captured-piece" style="background-image: url('${SVG_PIECES[victimColor][type]}')"></div>`)
                .join('');
        };

        document.getElementById('captured-top').innerHTML = renderIcons(topColor);
        document.getElementById('captured-bottom').innerHTML = renderIcons(bottomColor);

        // Material advantage calculation
        let whiteMat = 0;
        let blackMat = 0;
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const p = this.board[r][c];
                if (p && MATERIAL_POINTS[p.type]) {
                    if (p.color === 'w') whiteMat += MATERIAL_POINTS[p.type];
                    else blackMat += MATERIAL_POINTS[p.type];
                }
            }
        }
        const diffTop = topColor === 'w' ? whiteMat - blackMat : blackMat - whiteMat;
        const diffBottom = -diffTop;

        const matTop = document.getElementById('material-top');
        const matBottom = document.getElementById('material-bottom');

        if (diffTop > 0) {
            matTop.textContent = `+${diffTop}`;
            matTop.classList.remove('hidden');
        } else {
            matTop.classList.add('hidden');
        }

        if (diffBottom > 0) {
            matBottom.textContent = `+${diffBottom}`;
            matBottom.classList.remove('hidden');
        } else {
            matBottom.classList.add('hidden');
        }
    }

    updateMoveHistory() {
        const historyEl = document.getElementById('move-history');
        const countEl = document.getElementById('move-count');
        const totalPlies = this.moveHistory.reduce((acc, m) => acc + (m.white ? 1 : 0) + (m.black ? 1 : 0), 0);

        if (countEl) countEl.textContent = `${totalPlies} mov.`;

        if (this.moveHistory.length === 0) {
            historyEl.innerHTML = '<div class="history-empty">Sin movimientos aún</div>';
            return;
        }

        historyEl.innerHTML = this.moveHistory.map((m, i) => `
            <div class="move-row">
                <span class="move-num">${i + 1}.</span>
                <span class="move-white">${m.white || '...'}</span>
                <span class="move-black">${m.black || ''}</span>
            </div>
        `).join('');

        historyEl.scrollTop = historyEl.scrollHeight;
        historyEl.scrollLeft = historyEl.scrollWidth;
    }

    makeAIMove() {
        if (this.gameOver || this.turn !== 'b') {
            this.aiThinking = false;
            this.updateStatusBar();
            return;
        }

        const ai = new ChessAI(this, this.aiDepth, this.difficulty === 'easy');
        const bestMove = ai.getBestMove();
        this.aiThinking = false;

        if (bestMove) {
            this.selectedSquare = { row: bestMove.fromRow, col: bestMove.fromCol };
            this.executeMove(bestMove.move, true);
        } else {
            this.updateStatusBar();
        }
    }
}

// --- Upgraded Minimax AI with Piece-Square Tables & Move Ordering ---
class ChessAI {
    constructor(game, depth = 2, isEasy = false) {
        this.game = game;
        this.depth = depth;
        this.isEasy = isEasy;
    }

    collectMoves(color) {
        const list = [];
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const piece = this.game.board[r][c];
                if (piece && piece.color === color) {
                    const moves = this.game.getValidMoves(r, c, piece, true);
                    for (const move of moves) {
                        const target = this.game.board[move.row][move.col];
                        let priority = 0;
                        if (target) {
                            priority += 10 * PIECE_VALUES[target.type] - PIECE_VALUES[piece.type];
                        }
                        if (piece.type === 'p' && (move.row === 0 || move.row === 7)) {
                            priority += 800;
                        }
                        if (move.castle) priority += 60;
                        list.push({ fromRow: r, fromCol: c, move, priority });
                    }
                }
            }
        }
        list.sort((a, b) => b.priority - a.priority);
        return list;
    }

    getBestMove() {
        const moves = this.collectMoves('b');
        if (moves.length === 0) return null;

        let bestScore = -Infinity;
        let bestMove = moves[0];
        let alpha = -Infinity;
        const beta = Infinity;

        for (const item of moves) {
            const boardCopy = this.game.copyBoard();
            const stateCopy = { ...this.game.gameState };

            this.game.applyMove(item.move, item.fromRow, item.fromCol);
            let score = this.minimax(this.depth - 1, alpha, beta, false);

            // Add gentle randomness in Easy mode (or tiny tie-breaker noise in Medium/Hard)
            score += this.isEasy ? (Math.random() * 110 - 55) : (Math.random() * 6 - 3);

            this.game.board = boardCopy;
            this.game.gameState = stateCopy;

            if (score > bestScore) {
                bestScore = score;
                bestMove = item;
            }
            alpha = Math.max(alpha, score);
        }

        return bestMove;
    }

    minimax(depth, alpha, beta, isMaximizing) {
        const color = isMaximizing ? 'b' : 'w';

        if (depth === 0) {
            return this.evaluatePosition();
        }

        const moves = this.collectMoves(color);
        if (moves.length === 0) {
            if (this.game.isInCheck(color)) {
                return isMaximizing ? -50000 - depth : 50000 + depth;
            }
            return 0;
        }

        if (isMaximizing) {
            let maxScore = -Infinity;
            for (const item of moves) {
                const boardCopy = this.game.copyBoard();
                const stateCopy = { ...this.game.gameState };

                this.game.applyMove(item.move, item.fromRow, item.fromCol);
                const score = this.minimax(depth - 1, alpha, beta, false);

                this.game.board = boardCopy;
                this.game.gameState = stateCopy;

                if (score > maxScore) maxScore = score;
                if (score > alpha) alpha = score;
                if (beta <= alpha) break;
            }
            return maxScore;
        } else {
            let minScore = Infinity;
            for (const item of moves) {
                const boardCopy = this.game.copyBoard();
                const stateCopy = { ...this.game.gameState };

                this.game.applyMove(item.move, item.fromRow, item.fromCol);
                const score = this.minimax(depth - 1, alpha, beta, true);

                this.game.board = boardCopy;
                this.game.gameState = stateCopy;

                if (score < minScore) minScore = score;
                if (score < beta) beta = score;
                if (beta <= alpha) break;
            }
            return minScore;
        }
    }

    evaluatePosition() {
        let score = 0;
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const piece = this.game.board[r][c];
                if (!piece) continue;

                const base = PIECE_VALUES[piece.type];
                const pstRow = piece.color === 'w' ? r : 7 - r;
                const positional = PST[piece.type] ? PST[piece.type][pstRow][c] : 0;

                if (piece.color === 'b') {
                    score += base + positional;
                } else {
                    score -= base + positional;
                }
            }
        }
        return score;
    }
}

// --- App & Menu Management ---
let currentGame = null;
let networkManager = null;
let selectedMinutes = parseInt(localStorage.getItem('chess_minutes') || '10', 10);
if (Number.isNaN(selectedMinutes)) selectedMinutes = 10;

let currentTheme = localStorage.getItem('chess_theme') || 'classic';
if (!THEMES.includes(currentTheme)) currentTheme = 'classic';

function applyTheme(theme) {
    currentTheme = theme;
    localStorage.setItem('chess_theme', theme);
    THEMES.forEach(t => document.body.classList.remove(`theme-${t}`));
    document.body.classList.add(`theme-${theme}`);

    document.querySelectorAll('#menu-theme-picker .theme-swatch').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.theme === theme);
    });
}

function cycleTheme() {
    const idx = THEMES.indexOf(currentTheme);
    applyTheme(THEMES[(idx + 1) % THEMES.length]);
    triggerHaptic(10);
}

function returnToMenu() {
    if (currentGame) {
        currentGame.destroy();
        currentGame = null;
    }
    if (networkManager) {
        networkManager.destroy();
        networkManager = null;
    }

    document.getElementById('online-lobby-menu').classList.add('hidden');
    document.getElementById('game-over-modal').classList.add('hidden');
    document.getElementById('promotion-modal').classList.add('hidden');
    document.getElementById('game-mode-menu').classList.remove('hidden');
}

// Called by Android MainActivity on hardware/gesture Back press
window.handleAndroidBack = function () {
    const modeMenu = document.getElementById('game-mode-menu');
    const lobbyMenu = document.getElementById('online-lobby-menu');

    if (lobbyMenu && !lobbyMenu.classList.contains('hidden')) {
        returnToMenu();
        return true;
    }
    if (modeMenu && modeMenu.classList.contains('hidden')) {
        returnToMenu();
        return true;
    }
    return false;
};

const GameManager = {
    startOnlineGame: function (isHost, minutes = 10) {
        document.getElementById('online-lobby-menu').classList.add('hidden');
        if (currentGame) currentGame.destroy();
        const playerColor = isHost ? 'w' : 'b';
        currentGame = new ChessGame('online', 'medium', networkManager, playerColor, minutes);
    },

    handleNetworkMove: function (move) {
        if (currentGame) {
            currentGame.executeMove(move, false, true);
        }
    }
};

function startGame(mode, difficulty = 'medium') {
    document.getElementById('game-mode-menu').classList.add('hidden');
    triggerHaptic(14);

    if (mode === 'online') {
        const lobby = document.getElementById('online-lobby-menu');
        lobby.classList.remove('hidden');
        document.getElementById('my-peer-id').textContent = 'Generando ID...';
        document.getElementById('host-status').textContent = 'Conectando al servidor...';
        document.getElementById('join-status').textContent = '';

        networkManager = new NetworkManager(GameManager);
        networkManager.init();
    } else {
        if (currentGame) currentGame.destroy();
        currentGame = new ChessGame(mode, difficulty, null, 'w', selectedMinutes);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    applyTheme(currentTheme);
    soundManager.updateButton();

    // Time control pills
    document.querySelectorAll('#time-control-group .pill-btn').forEach(btn => {
        const mins = parseInt(btn.dataset.minutes, 10);
        btn.classList.toggle('active', mins === selectedMinutes);
        btn.addEventListener('click', () => {
            selectedMinutes = mins;
            localStorage.setItem('chess_minutes', String(mins));
            document.querySelectorAll('#time-control-group .pill-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            triggerHaptic(10);
        });
    });

    // Theme swatches in menu
    document.querySelectorAll('#menu-theme-picker .theme-swatch').forEach(btn => {
        btn.addEventListener('click', () => {
            applyTheme(btn.dataset.theme);
            triggerHaptic(10);
        });
    });

    // Mode selection buttons
    document.getElementById('mode-pvp').addEventListener('click', () => startGame('pvp'));
    document.getElementById('mode-online').addEventListener('click', () => startGame('online'));
    document.getElementById('mode-ai-easy').addEventListener('click', () => startGame('ai', 'easy'));
    document.getElementById('mode-ai-medium').addEventListener('click', () => startGame('ai', 'medium'));
    document.getElementById('mode-ai-hard').addEventListener('click', () => startGame('ai', 'hard'));

    // Lobby controls
    const copyIdBtn = document.getElementById('copy-id-btn');
    copyIdBtn.addEventListener('click', () => {
        const id = document.getElementById('my-peer-id').textContent;
        if (!id || id.includes('Generando') || id.includes('No disponible')) return;

        if (window.AndroidBridge && typeof window.AndroidBridge.copyToClipboard === 'function') {
            window.AndroidBridge.copyToClipboard(id);
            copyIdBtn.textContent = '¡Copiado!';
            setTimeout(() => (copyIdBtn.textContent = 'Copiar'), 2000);
        } else if (navigator.clipboard) {
            navigator.clipboard.writeText(id).then(() => {
                copyIdBtn.textContent = '¡Copiado!';
                setTimeout(() => (copyIdBtn.textContent = 'Copiar'), 2000);
            }).catch(() => {});
        }
    });

    document.getElementById('join-game-btn').addEventListener('click', () => {
        const id = document.getElementById('peer-id-input').value.trim();
        if (id && networkManager) {
            document.getElementById('join-status').textContent = 'Conectando...';
            networkManager.connect(id);
        }
    });

    document.getElementById('back-to-menu-btn').addEventListener('click', () => returnToMenu());

    // Top bar actions
    document.getElementById('menu-btn').addEventListener('click', () => returnToMenu());
    document.getElementById('theme-cycle-btn').addEventListener('click', () => cycleTheme());
    document.getElementById('sound-btn').addEventListener('click', () => soundManager.toggle());
    document.getElementById('flip-btn').addEventListener('click', () => {
        if (currentGame) currentGame.toggleFlip();
    });

    // Game controls (desktop + mobile footer)
    const bindReset = () => { if (currentGame) currentGame.resetGame(); };
    const bindUndo = () => { if (currentGame) currentGame.undoMove(); };
    const bindFlip = () => { if (currentGame) currentGame.toggleFlip(); };

    document.getElementById('reset-btn').addEventListener('click', bindReset);
    document.getElementById('undo-btn').addEventListener('click', bindUndo);
    document.getElementById('mobile-reset-btn').addEventListener('click', bindReset);
    document.getElementById('mobile-undo-btn').addEventListener('click', bindUndo);
    document.getElementById('mobile-flip-btn').addEventListener('click', bindFlip);
    document.getElementById('play-again-btn').addEventListener('click', bindReset);
    document.getElementById('game-over-menu-btn').addEventListener('click', () => returnToMenu());

    // Chessboard click/tap
    document.getElementById('chessboard').addEventListener('click', (e) => {
        if (currentGame) currentGame.handleSquareClick(e);
    });

    // Promotion selection
    document.querySelectorAll('.promo-piece').forEach(el => {
        el.addEventListener('click', (e) => {
            if (currentGame) currentGame.handlePromotion(e);
        });
    });

    // Render an initial decorative board behind the start menu
    currentGame = new ChessGame('pvp', 'medium', null, 'w', selectedMinutes);
    currentGame.stopClock();
});
