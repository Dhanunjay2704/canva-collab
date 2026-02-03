/**
 * Main Application Entry Point
 * Initializes canvas and WebSocket managers, sets up UI event handlers
 */

let canvasManager;
let wsManager;

// Initialize application when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    // Initialize canvas manager
    canvasManager = new CanvasManager('drawingCanvas');
    window.canvasManager = canvasManager;
    
    // Initialize WebSocket manager
    wsManager = new WebSocketManager(canvasManager);
    window.wsManager = wsManager;
    
    // Setup UI event handlers
    setupToolButtons();
    setupColorPicker();
    setupStrokeWidth();
    setupActionButtons();
    setupKeyboardShortcuts();
});

function setupToolButtons() {
    const toolButtons = document.querySelectorAll('.tool-btn');
    
    toolButtons.forEach(button => {
        button.addEventListener('click', () => {
            // Remove active class from all buttons
            toolButtons.forEach(btn => btn.classList.remove('active'));
            
            // Add active class to clicked button
            button.classList.add('active');
            
            // Set tool in canvas manager
            const tool = button.dataset.tool;
            canvasManager.setTool(tool);
            
            // Update cursor
            const canvas = document.getElementById('drawingCanvas');
            if (tool === 'eraser') {
                canvas.style.cursor = 'cell';
            } else {
                canvas.style.cursor = 'crosshair';
            }
        });
    });
}

function setupColorPicker() {
    const colorButtons = document.querySelectorAll('.color-btn');
    const customColorInput = document.getElementById('customColor');
    
    colorButtons.forEach(button => {
        button.addEventListener('click', () => {
            const color = button.dataset.color;
            
            if (color === 'custom') {
                // Trigger custom color picker
                customColorInput.click();
                return;
            }
            
            // Remove active class from all buttons
            colorButtons.forEach(btn => btn.classList.remove('active'));
            
            // Add active class to clicked button
            button.classList.add('active');
            
            // Set color in canvas manager
            canvasManager.setColor(color);
        });
    });
    
    // Custom color picker
    customColorInput.addEventListener('change', (e) => {
        const color = e.target.value;
        
        // Remove active from preset colors
        colorButtons.forEach(btn => btn.classList.remove('active'));
        
        // Set custom button as active
        const customButton = document.querySelector('.color-btn.custom-color');
        customButton.classList.add('active');
        
        // Update color
        canvasManager.setColor(color);
    });
}

function setupStrokeWidth() {
    const strokeSlider = document.getElementById('strokeWidth');
    const strokeValue = document.getElementById('strokeValue');
    
    strokeSlider.addEventListener('input', (e) => {
        const width = parseInt(e.target.value);
        strokeValue.textContent = width;
        canvasManager.setStrokeWidth(width);
    });
    
    // Initialize preview
    canvasManager.updateStrokePreview();
}

function setupActionButtons() {
    // Undo button
    const undoBtn = document.getElementById('undoBtn');
    undoBtn.addEventListener('click', () => {
        const action = canvasManager.undo();
        if (action) {
            wsManager.sendUndo();
        }
    });
    
    // Redo button
    const redoBtn = document.getElementById('redoBtn');
    redoBtn.addEventListener('click', () => {
        const action = canvasManager.redo();
        if (action) {
            wsManager.sendRedo();
        }
    });
    
    // Clear button
    const clearBtn = document.getElementById('clearBtn');
    clearBtn.addEventListener('click', () => {
        if (confirm('Are you sure you want to clear the entire canvas? This action cannot be undone.')) {
            canvasManager.clearAll();
            wsManager.sendClear();
        }
    });
}

function setupKeyboardShortcuts() {
    document.addEventListener('keydown', (e) => {
        // Undo: Ctrl+Z or Cmd+Z
        if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) {
            e.preventDefault();
            const action = canvasManager.undo();
            if (action) {
                wsManager.sendUndo();
            }
        }
        
        // Redo: Ctrl+Y or Cmd+Y or Ctrl+Shift+Z
        if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || (e.key === 'z' && e.shiftKey))) {
            e.preventDefault();
            const action = canvasManager.redo();
            if (action) {
                wsManager.sendRedo();
            }
        }
        
        // Tool shortcuts
        if (e.key === 'b' || e.key === 'B') {
            // Brush tool
            document.querySelector('[data-tool="brush"]').click();
        }
        
        if (e.key === 'e' || e.key === 'E') {
            // Eraser tool
            document.querySelector('[data-tool="eraser"]').click();
        }
    });
}

// Prevent accidental page refresh
window.addEventListener('beforeunload', (e) => {
    if (canvasManager && canvasManager.history.length > 0) {
        e.preventDefault();
        e.returnValue = '';
    }
});
