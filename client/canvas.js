
/**
 * Canvas Drawing Module
 * Handles all canvas rendering, drawing operations, and history management
 */

class CanvasManager {
    constructor(canvasId) {
        this.canvas = document.getElementById(canvasId);
        this.ctx = this.canvas.getContext('2d', { willReadFrequently: false });
        
        // Drawing state
        this.isDrawing = false;
        this.currentTool = 'brush';
        this.currentColor = '#000000';
        this.strokeWidth = 3;
        
        // Current path being drawn
        this.currentPath = null;
        
        // History for undo/redo - stores drawing actions
        this.history = [];
        this.redoStack = [];
        this.historyIndex = -1;
        
        // Remote cursors
        this.remoteCursors = new Map();
        
        // Performance tracking
        this.lastDrawTime = 0;
        this.drawThrottle = 16; // ~60fps
        
        this.initializeCanvas();
        this.setupEventListeners();
    }

    initializeCanvas() {
        // Set canvas size based on container
        this.resizeCanvas();
        window.addEventListener('resize', () => this.resizeCanvas());
        
        // Set initial canvas state
        this.ctx.lineCap = 'round';
        this.ctx.lineJoin = 'round';
        this.clearCanvas();
    }

    resizeCanvas() {
        const container = this.canvas.parentElement;
        const maxWidth = container.clientWidth - 64;
        const maxHeight = container.clientHeight - 64;
        
        // Set canvas to reasonable size
        const width = Math.min(maxWidth, 1200);
        const height = Math.min(maxHeight, 800);
        
        // Only do work if size actually changed
        if (this.canvas.width === width && this.canvas.height === height) return;
        
        this.canvas.width = width;
        this.canvas.height = height;
        
        // Setting width/height resets the canvas context state; restore defaults
        this.ctx.lineCap = 'round';
        this.ctx.lineJoin = 'round';
        
        // Redraw all paths from history — reliable at any resolution
        this.redrawCanvas();
    }

    setupEventListeners() {
        // Mouse events
        this.canvas.addEventListener('mousedown', (e) => this.handleStart(e));
        this.canvas.addEventListener('mousemove', (e) => this.handleMove(e));
        this.canvas.addEventListener('mouseup', (e) => this.handleEnd(e));
        this.canvas.addEventListener('mouseleave', (e) => this.handleEnd(e));
        
        // Touch events for mobile
        this.canvas.addEventListener('touchstart', (e) => {
            e.preventDefault();
            this.handleStart(e.touches[0]);
        }, { passive: false });
        
        this.canvas.addEventListener('touchmove', (e) => {
            e.preventDefault();
            this.handleMove(e.touches[0]);
        }, { passive: false });
        
        this.canvas.addEventListener('touchend', (e) => {
            e.preventDefault();
            this.handleEnd(e);
        }, { passive: false });
    }

    getCanvasCoordinates(event) {
        const rect = this.canvas.getBoundingClientRect();
        const scaleX = this.canvas.width / rect.width;
        const scaleY = this.canvas.height / rect.height;
        
        return {
            x: (event.clientX - rect.left) * scaleX,
            y: (event.clientY - rect.top) * scaleY
        };
    }

    handleStart(event) {
        this.isDrawing = true;
        const pos = this.getCanvasCoordinates(event);
        
        // Create new path
        this.currentPath = {
            tool: this.currentTool,
            color: this.currentColor,
            width: this.strokeWidth,
            points: [pos]
        };
        
        // Notify WebSocket of draw start
        if (window.wsManager) {
            window.wsManager.sendDrawStart(this.currentPath);
        }
    }

    handleMove(event) {
        if (!this.isDrawing) {
            // Send cursor position even when not drawing
            if (window.wsManager) {
                const pos = this.getCanvasCoordinates(event);
                window.wsManager.sendCursorMove(pos);
            }
            return;
        }
        
        // Throttle drawing for performance
        const now = Date.now();
        if (now - this.lastDrawTime < this.drawThrottle) {
            return;
        }
        this.lastDrawTime = now;
        
        const pos = this.getCanvasCoordinates(event);
        this.currentPath.points.push(pos);
        
        // Draw the line segment locally for immediate feedback
        this.drawPathSegment(this.currentPath, this.currentPath.points.length - 2);
        
        // Send update to server
        if (window.wsManager) {
            window.wsManager.sendDrawMove(pos);
        }
    }

    handleEnd(event) {
        if (!this.isDrawing) return;
        
        this.isDrawing = false;
        
        // Add path to history
        if (this.currentPath && this.currentPath.points.length > 0) {
            this.addToHistory(this.currentPath);
            
            // Send draw end to server
            if (window.wsManager) {
                window.wsManager.sendDrawEnd(this.currentPath);
            }
        }
        
        this.currentPath = null;
    }

    // Draw a segment of a path (for real-time drawing)
    drawPathSegment(path, startIndex) {
        if (startIndex < 0 || startIndex >= path.points.length - 1) return;
        
        const ctx = this.ctx;
        ctx.save();
        
        // Set drawing style
        if (path.tool === 'eraser') {
            ctx.globalCompositeOperation = 'destination-out';
            ctx.strokeStyle = 'rgba(0,0,0,1)';
        } else {
            ctx.globalCompositeOperation = 'source-over';
            ctx.strokeStyle = path.color;
        }
        
        ctx.lineWidth = path.width;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        
        // Draw line segment
        ctx.beginPath();
        const start = path.points[startIndex];
        const end = path.points[startIndex + 1];
        
        ctx.moveTo(start.x, start.y);
        ctx.lineTo(end.x, end.y);
        ctx.stroke();
        
        ctx.restore();
    }

    // Draw complete path
    drawPath(path) {
        if (!path || !path.points || path.points.length === 0) return;
        
        const ctx = this.ctx;
        ctx.save();
        
        // Set drawing style
        if (path.tool === 'eraser') {
            ctx.globalCompositeOperation = 'destination-out';
            ctx.strokeStyle = 'rgba(0,0,0,1)';
        } else {
            ctx.globalCompositeOperation = 'source-over';
            ctx.strokeStyle = path.color;
        }
        
        ctx.lineWidth = path.width;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        
        // Draw the path
        ctx.beginPath();
        ctx.moveTo(path.points[0].x, path.points[0].y);
        
        for (let i = 1; i < path.points.length; i++) {
            ctx.lineTo(path.points[i].x, path.points[i].y);
        }
        
        ctx.stroke();
        ctx.restore();
    }

    // Add action to history
    addToHistory(action) {
        // Clear redo stack when new action is added
        this.redoStack = [];
        
        // Add to history
        this.history.push(action);
        this.historyIndex = this.history.length - 1;
        
        // Update UI
        this.updateHistoryUI();
    }

    // Undo last action
    undo() {
        if (this.historyIndex < 0) return null;
        
        const action = this.history[this.historyIndex];
        this.redoStack.push(action);
        this.historyIndex--;
        // Trim so redo's push is the only copy
        this.history = this.history.slice(0, this.historyIndex + 1);
        
        // Redraw canvas without the undone action
        this.redrawCanvas();
        this.updateHistoryUI();
        
        return action;
    }

    // Redo last undone action
    redo() {
        if (this.redoStack.length === 0) return null;
        
        const action = this.redoStack.pop();
        this.history.push(action);
        this.historyIndex = this.history.length - 1;
        
        // Draw the redone action
        this.drawPath(action);
        this.updateHistoryUI();
        
        return action;
    }

    // Apply undo/redo from remote user
    applyHistoryAction(action) {
        if (action.type === 'undo') {
            if (this.historyIndex >= 0) {
                const removed = this.history[this.historyIndex];
                this.redoStack.push(removed);
                this.historyIndex--;
                // Trim so redo's push is the only copy
                this.history = this.history.slice(0, this.historyIndex + 1);
                this.redrawCanvas();
            }
        } else if (action.type === 'redo') {
            if (this.redoStack.length > 0) {
                const restored = this.redoStack.pop();
                this.history.push(restored);
                this.historyIndex = this.history.length - 1;
                this.drawPath(restored);
            }
        }
        this.updateHistoryUI();
    }

    // Redraw entire canvas from history
    redrawCanvas() {
        this.clearCanvas();
        
        for (let i = 0; i <= this.historyIndex; i++) {
            this.drawPath(this.history[i]);
        }
    }

    // Clear canvas
    clearCanvas() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        this.ctx.fillStyle = '#ffffff';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }

    // Clear all history and canvas
    clearAll() {
        this.history = [];
        this.redoStack = [];
        this.historyIndex = -1;
        this.clearCanvas();
        this.updateHistoryUI();
    }

    // Handle remote drawing
    handleRemoteDrawStart(userId, path) {
        // Store the path temporarily
        if (!this.remoteCursors.has(userId)) {
            this.remoteCursors.set(userId, {});
        }
        this.remoteCursors.get(userId).currentPath = path;
    }

    handleRemoteDrawMove(userId, point) {
        const cursor = this.remoteCursors.get(userId);
        if (!cursor || !cursor.currentPath) return;
        
        const path = cursor.currentPath;
        path.points.push(point);
        
        // Draw the segment in real-time
        this.drawPathSegment(path, path.points.length - 2);
    }

    handleRemoteDrawEnd(userId, completePath) {
        // Add to history
        this.addToHistory(completePath);
        
        // Clean up remote cursor path
        const cursor = this.remoteCursors.get(userId);
        if (cursor) {
            cursor.currentPath = null;
        }
    }

    // Update remote cursor position
    updateRemoteCursor(userId, position, color, userName) {
        const container = document.getElementById('cursorsContainer');
        let cursorElement = document.getElementById(`cursor-${userId}`);
        
        if (!cursorElement) {
            // Create new cursor
            cursorElement = document.createElement('div');
            cursorElement.id = `cursor-${userId}`;
            cursorElement.className = 'remote-cursor';
            cursorElement.style.backgroundColor = color;
            
            const label = document.createElement('div');
            label.className = 'cursor-label';
            label.textContent = userName;
            cursorElement.appendChild(label);
            
            container.appendChild(cursorElement);
            
            // Store in map (preserve any existing currentPath from an in-progress stroke)
            const existing = this.remoteCursors.get(userId) || {};
            existing.element = cursorElement;
            existing.color = color;
            existing.userName = userName;
            this.remoteCursors.set(userId, existing);
        }
        
        // Both rects are viewport-relative — subtraction is safe
        const canvasRect    = this.canvas.getBoundingClientRect();
        const containerRect = container.getBoundingClientRect();
        
        const x = (position.x / this.canvas.width)  * canvasRect.width  + canvasRect.left - containerRect.left;
        const y = (position.y / this.canvas.height) * canvasRect.height + canvasRect.top  - containerRect.top;
        
        cursorElement.style.left = `${x}px`;
        cursorElement.style.top  = `${y}px`;
    }

    // Remove remote cursor and clean up any in-progress stroke
    removeRemoteCursor(userId) {
        const cursorElement = document.getElementById(`cursor-${userId}`);
        if (cursorElement) {
            cursorElement.remove();
        }
        // If the user disconnected mid-stroke, their partial path is painted
        // on the canvas but was never added to history.  Redraw from history
        // to wipe it cleanly.
        const entry = this.remoteCursors.get(userId);
        if (entry && entry.currentPath) {
            this.redrawCanvas();
        }
        this.remoteCursors.delete(userId);
    }

    // Update history UI
    updateHistoryUI() {
        const countElement = document.getElementById('historyCount');
        if (countElement) {
            countElement.textContent = this.history.length;
        }
        
        // Update undo/redo buttons
        const undoBtn = document.getElementById('undoBtn');
        const redoBtn = document.getElementById('redoBtn');
        
        if (undoBtn) {
            undoBtn.disabled = this.historyIndex < 0;
        }
        if (redoBtn) {
            redoBtn.disabled = this.redoStack.length === 0;
        }
    }

    // Setters
    setTool(tool) {
        this.currentTool = tool;
    }

    setColor(color) {
        this.currentColor = color;
        this.updateStrokePreview();
    }

    setStrokeWidth(width) {
        this.strokeWidth = width;
        this.updateStrokePreview();
    }

    updateStrokePreview() {
        const preview = document.getElementById('strokePreview');
        if (preview) {
            preview.style.width = `${this.strokeWidth}px`;
            preview.style.height = `${this.strokeWidth}px`;
            preview.style.backgroundColor = this.currentTool === 'eraser' ? '#ffffff' : this.currentColor;
        }
    }
}

// Export for use in other modules
window.CanvasManager = CanvasManager;