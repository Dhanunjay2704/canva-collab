/**
 * WebSocket Manager
 * Handles all real-time communication with the server
 */

class WebSocketManager {
    constructor(canvasManager) {
        this.canvasManager = canvasManager;
        this.ws = null;
        this.userId = null;
        this.userName = null;
        this.userColor = null;
        this.reconnectAttempts = 0;
        this.maxReconnectAttempts = 5;
        this.reconnectDelay = 2000;
        this.pingInterval = null;
        this.lastPingTime = 0;
        
        this.connect();
    }

    connect() {
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const wsUrl = `${protocol}//${window.location.host}`;
        
        try {
            this.ws = new WebSocket(wsUrl);
            this.setupEventHandlers();
        } catch (error) {
            console.error('WebSocket connection error:', error);
            this.handleDisconnect();
        }
    }

    setupEventHandlers() {
        this.ws.onopen = () => {
            console.log('WebSocket connected');
            this.reconnectAttempts = 0;
            this.updateConnectionStatus('connected');
            this.startPing();
        };

        this.ws.onmessage = (event) => {
            try {
                const message = JSON.parse(event.data);
                this.handleMessage(message);
            } catch (error) {
                console.error('Error parsing message:', error);
            }
        };

        this.ws.onerror = (error) => {
            console.error('WebSocket error:', error);
        };

        this.ws.onclose = () => {
            console.log('WebSocket disconnected');
            this.handleDisconnect();
        };
    }

    handleMessage(message) {
        switch (message.type) {
            case 'init':
                // Server sends user ID and current state
                this.userId = message.userId;
                this.userName = message.userName;
                this.userColor = message.userColor;
                
                // Load existing history
                if (message.history && message.history.length > 0) {
                    this.canvasManager.clearCanvas();
                    message.history.forEach(action => {
                        this.canvasManager.drawPath(action);
                        this.canvasManager.history.push(action);
                    });
                    this.canvasManager.historyIndex = this.canvasManager.history.length - 1;
                    this.canvasManager.updateHistoryUI();
                }
                
                // Update users list
                this.updateUsersList(message.users);
                break;

            case 'userJoined':
                this.updateUsersList(message.users);
                break;

            case 'userLeft':
                this.updateUsersList(message.users);
                this.canvasManager.removeRemoteCursor(message.userId);
                break;

            case 'drawStart':
                if (message.userId !== this.userId) {
                    this.canvasManager.handleRemoteDrawStart(message.userId, message.path);
                }
                break;

            case 'drawMove':
                if (message.userId !== this.userId) {
                    this.canvasManager.handleRemoteDrawMove(message.userId, message.point);
                }
                break;

            case 'drawEnd':
                if (message.userId !== this.userId) {
                    this.canvasManager.handleRemoteDrawEnd(message.userId, message.path);
                }
                break;

            case 'cursorMove':
                if (message.userId !== this.userId) {
                    this.canvasManager.updateRemoteCursor(
                        message.userId,
                        message.position,
                        message.userColor,
                        message.userName
                    );
                }
                break;

            case 'undo':
                this.canvasManager.applyHistoryAction({ type: 'undo' });
                break;

            case 'redo':
                this.canvasManager.applyHistoryAction({ type: 'redo' });
                break;

            case 'clear':
                this.canvasManager.clearAll();
                break;

            case 'pong':
                // Calculate latency
                const latency = Date.now() - this.lastPingTime;
                this.updateLatency(latency);
                break;

            default:
                console.warn('Unknown message type:', message.type);
        }
    }

    send(message) {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify(message));
        }
    }

    sendDrawStart(path) {
        this.send({
            type: 'drawStart',
            path: path
        });
    }

    sendDrawMove(point) {
        this.send({
            type: 'drawMove',
            point: point
        });
    }

    sendDrawEnd(path) {
        this.send({
            type: 'drawEnd',
            path: path
        });
    }

    sendCursorMove(position) {
        this.send({
            type: 'cursorMove',
            position: position
        });
    }

    sendUndo() {
        this.send({
            type: 'undo'
        });
    }

    sendRedo() {
        this.send({
            type: 'redo'
        });
    }

    sendClear() {
        this.send({
            type: 'clear'
        });
    }

    startPing() {
        // Send ping every 5 seconds to measure latency
        this.pingInterval = setInterval(() => {
            if (this.ws && this.ws.readyState === WebSocket.OPEN) {
                this.lastPingTime = Date.now();
                this.send({ type: 'ping' });
            }
        }, 5000);
    }

    stopPing() {
        if (this.pingInterval) {
            clearInterval(this.pingInterval);
            this.pingInterval = null;
        }
    }

    handleDisconnect() {
        this.updateConnectionStatus('disconnected');
        this.stopPing();
        
        // Attempt to reconnect
        if (this.reconnectAttempts < this.maxReconnectAttempts) {
            this.reconnectAttempts++;
            console.log(`Reconnecting... Attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts}`);
            
            setTimeout(() => {
                this.connect();
            }, this.reconnectDelay);
        } else {
            console.error('Max reconnection attempts reached');
            this.updateConnectionStatus('failed');
        }
    }

    updateConnectionStatus(status) {
        const indicator = document.getElementById('statusIndicator');
        const statusText = document.getElementById('statusText');
        
        if (indicator && statusText) {
            indicator.className = 'status-indicator';
            
            switch (status) {
                case 'connected':
                    indicator.classList.add('connected');
                    statusText.textContent = 'Connected';
                    break;
                case 'disconnected':
                    indicator.classList.add('disconnected');
                    statusText.textContent = 'Disconnected';
                    break;
                case 'failed':
                    indicator.classList.add('disconnected');
                    statusText.textContent = 'Connection Failed';
                    break;
                default:
                    statusText.textContent = 'Connecting...';
            }
        }
    }

    updateUsersList(users) {
        const usersList = document.getElementById('usersList');
        const userCount = document.getElementById('userCount');
        
        if (!usersList || !users) return;
        
        // Update count
        if (userCount) {
            userCount.textContent = users.length;
        }
        
        // Clear and rebuild list
        usersList.innerHTML = '';
        
        users.forEach(user => {
            const userItem = document.createElement('div');
            userItem.className = 'user-item';
            
            const colorDot = document.createElement('div');
            colorDot.className = 'user-color';
            colorDot.style.backgroundColor = user.color;
            
            const userName = document.createElement('div');
            userName.className = 'user-name';
            userName.textContent = user.name + (user.id === this.userId ? ' (You)' : '');
            
            userItem.appendChild(colorDot);
            userItem.appendChild(userName);
            usersList.appendChild(userItem);
        });
    }

    updateLatency(latency) {
        const latencyElement = document.getElementById('latency');
        if (latencyElement) {
            latencyElement.textContent = `${latency} ms`;
        }
    }
}

// Export for use in other modules
window.WebSocketManager = WebSocketManager;