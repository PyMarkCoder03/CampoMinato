const STORAGE_KEY = 'campo_minato_settings_v1';

const grid = document.getElementById('grid');
const resetBtn = document.getElementById('reset-btn');
const mineDisplay = document.getElementById('mine-count');
const timerDisplay = document.getElementById('timer');

const customPanel = document.getElementById('custom-panel');
const customRowsInput = document.getElementById('custom-rows');
const customColsInput = document.getElementById('custom-cols');
const customMinesInput = document.getElementById('custom-mines');
const customUpdateBtn = document.getElementById('custom-update-btn');

const aboutModal = document.getElementById('about-modal');
const modalOkBtn = document.getElementById('modal-ok-btn');
const modalCloseX = document.getElementById('modal-close-x');

// Stato delle opzioni attive
let currentDifficulty = 'easy';
let currentMode = 'logic';
let questionMarkEnabled = true;

let config = { rows: 9, cols: 9, mines: 10 };
let customConfig = { rows: 16, cols: 30, mines: 120 };
let cells = [];
let gameOver = false;
let firstClick = true;
let minesFlagged = 0;
let timerInterval = null;
let timeElapsed = 0;
let isMouseDown = false;

// Impostazioni difficoltà
const difficulties = {
    easy: { rows: 9, cols: 9, mines: 10 },
    medium: { rows: 16, cols: 16, mines: 40 },
    expert: { rows: 16, cols: 30, mines: 99 }
};

function loadSettings() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return;
        const saved = JSON.parse(raw);

        if (['easy', 'medium', 'expert', 'custom'].includes(saved.difficulty)) {
            currentDifficulty = saved.difficulty;
        }
        if (['logic', 'random', 'safe'].includes(saved.mode)) {
            currentMode = saved.mode;
        }
        if (typeof saved.questionMarkEnabled === 'boolean') {
            questionMarkEnabled = saved.questionMarkEnabled;
        }
        if (saved.customConfig) {
            const cols = Math.min(Math.max(parseInt(saved.customConfig.cols, 10) || 30, 8), 50);
            const rows = Math.min(Math.max(parseInt(saved.customConfig.rows, 10) || 30, 8), 50);
            const maxMines = Math.min(2000, (cols * rows) - 9);
            const mines = Math.min(Math.max(parseInt(saved.customConfig.mines, 10) || 150, 1), maxMines);
            customConfig = { rows, cols, mines };
        }
    } catch (err) {
        console.warn('Impossibile leggere le impostazioni salvate:', err);
    }
}

function saveSettings() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({
            difficulty: currentDifficulty,
            mode: currentMode,
            questionMarkEnabled,
            customConfig
        }));
    } catch (err) {
        console.warn('Impossibile salvare le impostazioni:', err);
    }
}

function syncMenuUI() {
    // Sincronizza spunta difficoltà
    document.querySelectorAll('.dropdown-item[data-type="difficulty"]').forEach(btn => {
        const active = btn.getAttribute('data-value') === currentDifficulty;
        btn.classList.toggle('active', active);
        btn.querySelector('.checkmark').innerHTML = active ? '<i class="fas fa-check"></i>' : '';
    });

    // Sincronizza spunta modalità
    document.querySelectorAll('.dropdown-item[data-type="mode"]').forEach(btn => {
        const active = btn.getAttribute('data-value') === currentMode;
        btn.classList.toggle('active', active);
        btn.querySelector('.checkmark').innerHTML = active ? '<i class="fas fa-check"></i>' : '';
    });

    // Sincronizza spunta punto interrogativo
    const qmItem = document.querySelector('.dropdown-item[data-type="setting"][data-value="question-mark"]');
    if (qmItem) {
        qmItem.classList.toggle('active', questionMarkEnabled);
        qmItem.querySelector('.checkmark').innerHTML = questionMarkEnabled ? '<i class="fas fa-check"></i>' : '';
    }

    // Sincronizza valori input personalizzati
    customColsInput.value = customConfig.cols;
    customRowsInput.value = customConfig.rows;
    customMinesInput.value = customConfig.mines;
}

function initGame() {
    if (currentDifficulty === 'custom') {
        config = { ...customConfig };
        customPanel.classList.remove('hidden');
    } else {
        config = difficulties[currentDifficulty];
        customPanel.classList.add('hidden');
    }

    // Reset timer e interfaccia
    clearInterval(timerInterval);
    timerInterval = null;
    timeElapsed = 0;
    timerDisplay.textContent = "000";
    minesFlagged = 0;
    updateMineDisplay();

    // Gestione griglia dinamica
    grid.style.gridTemplateColumns = `repeat(${config.cols}, 25px)`;
    grid.style.gridTemplateRows = `repeat(${config.rows}, 25px)`;
    grid.innerHTML = '';
    cells = [];
    gameOver = false;
    firstClick = true;
    resetBtn.innerHTML = '<img src="images/happy.svg">';

    for (let i = 0; i < config.rows * config.cols; i++) {
        const el = document.createElement('div');
        el.classList.add('cell');
        el.addEventListener('dragstart', (e) => e.preventDefault());

        el.addEventListener('mousedown', (e) => {
            if (gameOver || e.button !== 0) return;

            if (!cells[i].revealed && !cells[i].flagged) {
                isMouseDown = true;
                resetBtn.innerHTML = '<img src="images/surprised.svg">';
                el.classList.add('active');
            } else {
                isMouseDown = true;
            }
        });

        el.addEventListener('mouseenter', () => {
            if (isMouseDown && !gameOver) {
                if (!cells[i].revealed && !cells[i].flagged) {
                    el.classList.add('active');
                    resetBtn.innerHTML = '<img src="images/surprised.svg">';
                } else {
                    resetBtn.innerHTML = '<img src="images/happy.svg">';
                }
            }
        });

        el.addEventListener('mouseleave', () => {
            el.classList.remove('active');
        });

        el.addEventListener('mouseup', (e) => {
            if (isMouseDown && e.button === 0) {
                isMouseDown = false;
                el.classList.remove('active');
                handleClick(i);
                if (!gameOver) resetBtn.innerHTML = '<img src="images/happy.svg">';
            }
        });

        el.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            toggleFlag(i);
        });

        grid.appendChild(el);
        cells.push({ element: el, mine: false, revealed: false, flagged: false, question: false, neighbors: 0 });
    }
}

// Evento per il tasto "Aggiorna" nel pannello personalizzato
customUpdateBtn.addEventListener('click', () => {
    let cols = parseInt(customColsInput.value) || 9;
    let rows = parseInt(customRowsInput.value) || 9;
    let mines = parseInt(customMinesInput.value) || 10;

    // Vincoli dimensioni griglia (max 30x24, min 8x8)
    cols = Math.min(Math.max(cols, 8), 30);
    rows = Math.min(Math.max(rows, 8), 24);

    // Vincoli mine (max 667 o spazio massimo utile)
    const maxMinesPossible = Math.min(667, (cols * rows) - 9);
    mines = Math.min(Math.max(mines, 10), maxMinesPossible);

    // Aggiorna i campi di input con i valori corretti
    customColsInput.value = cols;
    customRowsInput.value = rows;
    customMinesInput.value = mines;

    customConfig = { rows, cols, mines };
    saveSettings();
    initGame();
});

// Resetta lo smile se il clic viene rilasciato fuori dalla griglia
window.addEventListener('mouseup', () => {
    if (isMouseDown) {
        isMouseDown = false;
        if (!gameOver) resetBtn.innerHTML = '<img src="images/happy.svg">';
        cells.forEach(c => c.element.classList.remove('active'));
    }
});

function handleClick(i) {
    if (gameOver || cells[i].flagged || cells[i].revealed) return;

    if (firstClick) {
        startTimer();
        placeMines(i);
        firstClick = false;
    }

    if (cells[i].mine) {
        endGame(false, i);
    } else {
        revealCell(i);
        if (checkWin()) endGame(true);
    }
}

function placeMines(excludeIndex) {
    let validGrid = false;
    let attempts = 0;
    const maxAttempts = (currentMode === 'logic') ? 200 : 1; // Ridotto per griglie molto grandi

    while (!validGrid && attempts < maxAttempts) {
        attempts++;

        cells.forEach(c => {
            c.mine = false;
            c.neighbors = 0;
        });

        let placed = 0;
        const total = config.rows * config.cols;

        while (placed < config.mines) {
            let r = Math.floor(Math.random() * total);
            let forbidden = false;

            if (currentMode === 'logic' || currentMode === 'safe') {
                forbidden = isNeighbor(r, excludeIndex);
            } else if (currentMode === 'random') {
                forbidden = false;
            }

            if (!cells[r].mine && !forbidden) {
                cells[r].mine = true;
                placed++;
            }
        }

        calculateNeighbors();

        if (currentMode === 'logic') {
            validGrid = isBoardSolvable(excludeIndex);
        } else {
            validGrid = true;
        }
    }
}

function isBoardSolvable(startIndex) {
    let knownState = new Array(cells.length).fill(0);

    function simulateReveal(idx) {
        if (knownState[idx] !== 0) return;
        knownState[idx] = 1;
        if (cells[idx].neighbors === 0) {
            getNeighbors(idx).forEach(nIdx => simulateReveal(nIdx));
        }
    }

    simulateReveal(startIndex);
    let progress = true;

    while (progress) {
        progress = false;

        for (let i = 0; i < cells.length; i++) {
            if (knownState[i] === 1 && cells[i].neighbors > 0) {
                const neighbors = getNeighbors(i);
                let hiddenCount = 0;
                let flaggedCount = 0;
                let hiddenIndices = [];

                neighbors.forEach(nIdx => {
                    if (knownState[nIdx] === 0) {
                        hiddenCount++;
                        hiddenIndices.push(nIdx);
                    } else if (knownState[nIdx] === 2) {
                        flaggedCount++;
                    }
                });

                const remainingMines = cells[i].neighbors - flaggedCount;

                if (remainingMines > 0 && hiddenCount === remainingMines) {
                    hiddenIndices.forEach(nIdx => {
                        knownState[nIdx] = 2;
                    });
                    progress = true;
                }

                if (remainingMines === 0 && hiddenCount > 0) {
                    hiddenIndices.forEach(nIdx => {
                        simulateReveal(nIdx);
                    });
                    progress = true;
                }
            }
        }
    }

    return cells.every((cell, idx) => cell.mine || knownState[idx] === 1);
}

function getNeighbors(index) {
    const r = Math.floor(index / config.cols), c = index % config.cols;
    let neighbors = [];
    for (let i = -1; i <= 1; i++) {
        for (let j = -1; j <= 1; j++) {
            if (i === 0 && j === 0) continue;
            let nr = r + i, nc = c + j;
            if (nr >= 0 && nr < config.rows && nc >= 0 && nc < config.cols) {
                neighbors.push(nr * config.cols + nc);
            }
        }
    }
    return neighbors;
}

function isNeighbor(idx1, idx2) {
    const r1 = Math.floor(idx1 / config.cols), c1 = idx1 % config.cols;
    const r2 = Math.floor(idx2 / config.cols), c2 = idx2 % config.cols;
    return Math.abs(r1 - r2) <= 1 && Math.abs(c1 - c2) <= 1;
}

function calculateNeighbors() {
    cells.forEach((cell, i) => {
        if (cell.mine) return;
        let count = 0;
        getNeighbors(i).forEach(nIdx => { if (cells[nIdx].mine) count++; });
        cell.neighbors = count;
    });
}

function revealCell(i) {
    if (cells[i].revealed || cells[i].flagged) return;

    cells[i].revealed = true;
    cells[i].element.classList.remove('active');
    cells[i].element.classList.add('revealed');
    cells[i].element.innerHTML = '';

    if (cells[i].neighbors > 0) {
        cells[i].element.textContent = cells[i].neighbors;
        cells[i].element.classList.add(`n${cells[i].neighbors}`);
    } else {
        getNeighbors(i).forEach(nIdx => revealCell(nIdx));
    }
}

function toggleFlag(i) {
    if (gameOver || cells[i].revealed) return;

    // Stato 0: Vuota -> Diventa bandierina
    if (!cells[i].flagged && !cells[i].question) {
        cells[i].flagged = true;
        cells[i].element.innerHTML = '<img src="images/flag.svg">';
        minesFlagged++;
    } 
    // Stato 1: Bandierina -> Se i punti interrogativi sono attivi, diventa '?', altrimenti torna vuota
    else if (cells[i].flagged) {
        cells[i].flagged = false;
        minesFlagged--;
        
        if (questionMarkEnabled) {
            cells[i].question = true;
            cells[i].element.innerHTML = '<img src="images/question.svg">';
        } else {
            cells[i].question = false;
            cells[i].element.innerHTML = '';
        }
    } 
    // Stato 2: Punto interrogativo -> Torna vuota
    else if (cells[i].question) {
        cells[i].question = false;
        cells[i].element.innerHTML = '';
    }

    updateMineDisplay();
}

function updateMineDisplay() {
    mineDisplay.textContent = (config.mines - minesFlagged).toString().padStart(3, '0');
}

function startTimer() {
    if (timerInterval) return;
    timerInterval = setInterval(() => {
        timeElapsed++;
        if (timeElapsed <= 999) timerDisplay.textContent = timeElapsed.toString().padStart(3, '0');
    }, 1000);
}

function checkWin() {
    return cells.every(cell => cell.mine || cell.revealed);
}

function endGame(win, clickedIndex = null) {
    gameOver = true;
    clearInterval(timerInterval);
    resetBtn.innerHTML = win ? '<img src="images/cool.svg">' : '<img src="images/sad.svg">';

    if (win) {
        minesFlagged = config.mines;
        updateMineDisplay();
    }

    cells.forEach((cell, idx) => {
        if (cell.mine) {
            if (win) {
                cell.element.innerHTML = '<img src="images/flag.svg">';
            } else {
                if (idx === clickedIndex) {
                    cell.element.classList.add('revealed', 'mine-hit');
                    cell.element.innerHTML = '<img src="images/mine.svg">';
                } else if (!cell.flagged) {
                    cell.element.classList.add('revealed', 'mine-revealed');
                    cell.element.innerHTML = '<img src="images/mine.svg">';
                }
            }
        } else {
            if (!win && cell.flagged) {
                cell.element.classList.add('revealed');
                cell.element.innerHTML = '<img src="images/wrong-mine.svg">';
            }
        }
    });
}

// --- GESTIONE DROPDOWN MENU CUSTOM ---
let isMenuOpen = false;

document.querySelectorAll('.dropdown-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const parent = btn.parentElement;
        const willOpen = !parent.classList.contains('open');

        closeAllMenus();

        if (willOpen) {
            parent.classList.add('open');
            isMenuOpen = true;
        }
    });

    btn.addEventListener('mouseenter', () => {
        if (isMenuOpen) {
            closeAllMenus();
            btn.parentElement.classList.add('open');
            isMenuOpen = true;
        }
    });
});

// --- GESTIONE FINESTRA MODALE PER LE INFO ---
function openAboutModal() {
    aboutModal.classList.remove('hidden');
}

function closeAboutModal() {
    aboutModal.classList.add('hidden');
}

modalOkBtn.addEventListener('click', closeAboutModal);
modalCloseX.addEventListener('click', closeAboutModal);

function closeAllMenus() {
    document.querySelectorAll('.dropdown').forEach(d => d.classList.remove('open'));
    isMenuOpen = false;
}

window.addEventListener('click', () => {
    closeAllMenus();
});

// Gestione del blocco che gestisce i clic sugli elementi del menu
document.querySelectorAll('.dropdown-item').forEach(item => {
    item.addEventListener('click', () => {
        const action = item.getAttribute('data-action');
        const type = item.getAttribute('data-type');
        const value = item.getAttribute('data-value');

        closeAllMenus();

        if (action === 'new-game') {
            initGame();
            return;
        } else if (action === 'about') {
            openAboutModal();
            return;
        }

        // Gestione attivazione/disattivazione punto interrogativo
        if (type === 'setting' && value === 'question-mark') {
            questionMarkEnabled = !questionMarkEnabled;
            const checkmark = item.querySelector('.checkmark');
            if (questionMarkEnabled) {
                item.classList.add('active');
                checkmark.innerHTML = '<i class="fas fa-check"></i>';
            } else {
                item.classList.remove('active');
                checkmark.innerHTML = '';
            }
            saveSettings();
            return;
        }

        if (type === 'difficulty') {
            currentDifficulty = value;
        } else if (type === 'mode') {
            currentMode = value;
        }

        const parentDropdown = item.closest('.dropdown-content');
        parentDropdown.querySelectorAll(`.dropdown-item[data-type="${type}"]`).forEach(btn => {
            btn.classList.remove('active');
            btn.querySelector('.checkmark').textContent = '';
        });

        item.classList.add('active');
        item.querySelector('.checkmark').innerHTML = '<i class="fas fa-check"></i>';

        saveSettings();
        initGame();
    });
});

resetBtn.addEventListener('click', initGame);
loadSettings();
syncMenuUI();
initGame();