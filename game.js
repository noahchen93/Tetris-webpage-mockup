const COLS = 10;
const ROWS = 22;
const BLOCK_SIZE = 30;

const COLORS = {
    0: 'transparent',
    1: '#06b6d4', // Cyan (I)
    2: '#f97316', // Orange (L)
    3: '#2563eb', // Blue (J)
    4: '#eab308', // Yellow (O)
    5: '#22c55e', // Green (S)
    6: '#d946ef', // Fuchsia (T)
    7: '#ef4444', // Red (Z)
};

const SHAPES = {
    'I': [[1, 1, 1, 1]],
    'J': [[0, 2, 0], [2, 2, 2]],
    'L': [[0, 3, 0], [3, 3, 3]],
    'O': [[4, 4], [4, 4]],
    'S': [[0, 5, 5], [5, 5, 0]],
    'T': [[0, 6, 0], [6, 6, 6]],
    'Z': [[7, 7, 0], [0, 7, 7]],
};


class Piece {
    constructor(shape, color, ctx) {
        this.shape = shape;
        this.color = color;
        this.ctx = ctx;
        this.x = Math.floor(COLS / 2) - Math.floor(this.shape[0].length / 2);
        this.y = 0;
    }

    draw() {
        this.ctx.fillStyle = this.color;
        this.shape.forEach((row, y) => {
            row.forEach((value, x) => {
                if (value > 0) {
                    this.ctx.fillRect(this.x + x, this.y + y, 1, 1);
                }
            });
        });
    }

    move(p) {
        this.x = p.x;
        this.y = p.y;
        this.shape = p.shape;
    }

    rotate() {
        const newShape = [];
        for (let y = 0; y < this.shape[0].length; y++) {
            const newRow = [];
            for (let x = this.shape.length - 1; x >= 0; x--) {
                newRow.push(this.shape[x][y]);
            }
            newShape.push(newRow);
        }
        this.shape = newShape;
    }
}

export class Game {
    constructor(canvas, scoreElement) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.scoreElement = scoreElement;
        
        const container = canvas.parentElement;
        const containerRect = container.getBoundingClientRect();
        this.canvas.width = containerRect.width;
        this.canvas.height = containerRect.height;
        const scaleX = this.canvas.width / COLS;
        const scaleY = this.canvas.height / ROWS;
        this.blockSize = Math.min(scaleX, scaleY);
        this.ctx.scale(this.blockSize, this.blockSize);
        
        this.board = this.createBoard();
        this.score = 0;
        this.gameOver = false;
        this.piece = null;
        this.requestId = null;
        this.time = { start: 0, elapsed: 0, level: 1000 };
        this.gameStartTime = 0;
    }

    createBoard() {
        return Array.from({ length: ROWS }, () => Array(COLS).fill(0));
    }

    reset() {
        this.board = this.createBoard();
        this.score = 0;
        this.updateScore(0);
        this.gameOver = false;
        this.spawnPiece();
    }
    
    start() {
        this.reset();
        this.gameStartTime = Date.now();
        if (typeof gtag === 'function') {
            gtag('event', 'game_start');
        }
        this.addEventListeners();
        this.animate();
    }

    animate(now = 0) {
        this.time.elapsed = now - this.time.start;
        if (this.time.elapsed > this.time.level) {
            this.time.start = now;
            if (!this.drop()) {
                this.gameOver = true;
            }
        }
        
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        this.drawBoard();
        this.piece.draw();

        if (!this.gameOver) {
            this.requestId = requestAnimationFrame(this.animate.bind(this));
        } else {
            this.drawGameOver();
        }
    }

    drawBoard() {
        this.board.forEach((row, y) => {
            row.forEach((value, x) => {
                if (value > 0) {
                    this.ctx.fillStyle = COLORS[value];
                    this.ctx.fillRect(x, y, 1, 1);
                }
            });
        });
    }
    
    drawGameOver() {
        this.ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
        this.ctx.fillRect(0, ROWS / 2 - 2, COLS, 4);
        
        this.ctx.font = '1.5px "Roboto Mono", monospace';
        this.ctx.fillStyle = '#ef4444';
        this.ctx.textAlign = 'center';
        this.ctx.fillText('GAME OVER', COLS / 2, ROWS / 2);

        this.ctx.font = '0.8px "Noto Sans SC", sans-serif';
        this.ctx.fillStyle = 'white';
        this.ctx.fillText('按 "R" 重新开始', COLS / 2, ROWS / 2 + 1.5);
    }

    spawnPiece() {
        const shapeNames = Object.keys(SHAPES);
        const randomShapeName = shapeNames[Math.floor(Math.random() * shapeNames.length)];
        const shape = SHAPES[randomShapeName];
        const colorIndex = Object.values(SHAPES).indexOf(shape) + 1;
        this.piece = new Piece(shape, COLORS[colorIndex], this.ctx);
    }

    drop() {
        let p = { ...this.piece, y: this.piece.y + 1 };
        if (this.isValidMove(p)) {
            this.piece.move(p);
            return true;
        } else {
            this.freeze();
            this.clearLines();
            if (this.piece.y === 0) {
                const duration = Math.round((Date.now() - this.gameStartTime) / 1000);
                if (typeof gtag === 'function') {
                    gtag('event', 'game_over', { 
                        'score': this.score, 
                        'duration': duration 
                    });
                }
                return false; // Game Over
            }
            this.spawnPiece();
            return true;
        }
    }

    freeze() {
        this.piece.shape.forEach((row, y) => {
            row.forEach((value, x) => {
                if (value > 0) {
                    this.board[this.piece.y + y][this.piece.x + x] = value;
                }
            });
        });
    }

    clearLines() {
        let linesCleared = 0;
        this.board.forEach((row, y) => {
            if (row.every(value => value > 0)) {
                linesCleared++;
                this.board.splice(y, 1);
                this.board.unshift(Array(COLS).fill(0));
            }
        });
        if (linesCleared > 0) {
            const points = [0, 40, 100, 300, 1200];
            this.updateScore(points[linesCleared]);
            if (typeof gtag === 'function') {
                gtag('event', 'line_cleared', {
                    'lines_cleared': linesCleared
                });
            }


        }
    }

    updateScore(points) {
        this.score += points;
        this.scoreElement.textContent = this.score;
        this.time.level = Math.max(200, 1000 - Math.floor(this.score / 1000) * 50);
    }

    isValidMove(p) {
        return p.shape.every((row, dy) => {
            return row.every((value, dx) => {
                let x = p.x + dx;
                let y = p.y + dy;
                return (
                    value === 0 ||
                    (this.insideWalls(x) && this.aboveFloor(y) && !this.collides(x, y))
                );
            });
        });
    }

    insideWalls(x) { return x >= 0 && x < COLS; }
    aboveFloor(y) { return y < ROWS; }
    collides(x, y) { return this.board[y] && this.board[y][x] !== 0; }
    
    activateAbility(abilityName) {

        console.log(`Ability activated: ${abilityName}`);
        



        if (typeof gtag === 'function') {
            gtag('event', 'ability_used', {
                'ability_name': abilityName
            });
        }
    }

    handleKeyPress(e) {
        if (this.gameOver) {
            if (e.key === 'r' || e.key === 'R') {
                this.start(); // Changed from reset to properly track new game start
            }
            return;
        }
        
        let p = { ...this.piece, shape: [...this.piece.shape.map(row => [...row])] };

        if (e.key === 'ArrowLeft') {
            p.x -= 1;
        } else if (e.key === 'ArrowRight') {
            p.x += 1;
        } else if (e.key === 'ArrowDown') {
            this.drop();
        } else if (e.key === 'ArrowUp') {
            p.shape = p.shape[0].map((_, colIndex) => p.shape.map(row => row[colIndex]).reverse());
        } else if (e.key === ' ') {
            while (this.isValidMove(p)) {
                this.piece.move(p);
                p.y++;
            }
            this.freeze();
            this.clearLines();
            this.spawnPiece();
        }

        if (this.isValidMove(p)) {
            this.piece.move(p);
            this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
            this.drawBoard();
            this.piece.draw();
        }
    }

    addEventListeners() {
        document.addEventListener('keydown', this.handleKeyPress.bind(this));
    }
}
