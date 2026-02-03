/**
 * Drawing State Manager
 * Manages the global drawing history for undo/redo functionality
 */

class DrawingState {
    constructor() {
        // Main history array - stores all drawing actions
        this.history = [];
        
        // Redo stack - stores undone actions
        this.redoStack = [];
        
        // Current history index
        this.historyIndex = -1;
    }

    /**
     * Add a drawing action to history
     * @param {Object} action - Drawing action (path with points)
     */
    addAction(action) {
        // Clear redo stack when new action is added
        this.redoStack = [];
        
        // Add action to history
        this.history.push(action);
        this.historyIndex = this.history.length - 1;
        
        console.log(`Action added. History size: ${this.history.length}`);
    }

    /**
     * Undo the last action
     * @returns {Object|null} The undone action or null if nothing to undo
     */
    undo() {
        if (this.historyIndex < 0) {
            console.log('Nothing to undo');
            return null;
        }
        
        // Get the action to undo
        const action = this.history[this.historyIndex];
        
        // Move to redo stack
        this.redoStack.push(action);
        
        // Trim history so it ends at the new pointer (removes the undone item)
        this.historyIndex--;
        this.history = this.history.slice(0, this.historyIndex + 1);
        
        console.log(`Undone action. History index: ${this.historyIndex}, Redo stack: ${this.redoStack.length}`);
        
        return action;
    }

    /**
     * Redo the last undone action
     * @returns {Object|null} The redone action or null if nothing to redo
     */
    redo() {
        if (this.redoStack.length === 0) {
            console.log('Nothing to redo');
            return null;
        }
        
        // Get action from redo stack
        const action = this.redoStack.pop();
        
        // Push back into history so it is visible again
        this.history.push(action);
        this.historyIndex = this.history.length - 1;
        
        console.log(`Redone action. History index: ${this.historyIndex}, Redo stack: ${this.redoStack.length}`);
        
        return action;
    }

    /**
     * Get the current visible history (for syncing new clients)
     * @returns {Array} Array of visible actions
     */
    getHistory() {
        // Return only the visible history (up to historyIndex)
        return this.history.slice(0, this.historyIndex + 1);
    }

    /**
     * Get the full history including undone items
     * @returns {Object} Object with history and redo stack
     */
    getFullHistory() {
        return {
            history: this.history,
            redoStack: this.redoStack,
            historyIndex: this.historyIndex
        };
    }

    /**
     * Clear all history and redo stack
     */
    clear() {
        this.history = [];
        this.redoStack = [];
        this.historyIndex = -1;
        
        console.log('History cleared');
    }

    /**
     * Get the number of actions in history
     * @returns {number} Number of actions
     */
    getHistoryCount() {
        return this.historyIndex + 1;
    }

    /**
     * Check if undo is available
     * @returns {boolean} True if undo is available
     */
    canUndo() {
        return this.historyIndex >= 0;
    }

    /**
     * Check if redo is available
     * @returns {boolean} True if redo is available
     */
    canRedo() {
        return this.redoStack.length > 0;
    }

    /**
     * Get statistics about current state
     * @returns {Object} State statistics
     */
    getStats() {
        return {
            totalActions: this.history.length,
            visibleActions: this.historyIndex + 1,
            redoStackSize: this.redoStack.length,
            canUndo: this.canUndo(),
            canRedo: this.canRedo()
        };
    }
}

module.exports = DrawingState;