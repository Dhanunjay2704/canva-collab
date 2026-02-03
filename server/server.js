/**
 * WebSocket Server
 * Handles client connections, message broadcasting, and state synchronization
 */

const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const path = require('path');
const DrawingState = require('./drawing-state');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

// Serve static files
app.use(express.static(path.join(__dirname, '..', 'client')));

// Drawing state manager
const drawingState = new DrawingState();

// User color palette
const USER_COLORS = [
    '#FF3B30', '#FF9500', '#FFCC00', '#34C759', 
    '#007AFF', '#5856D6', '#AF52DE', '#FF2D92',
    '#00C7BE', '#FF6482'
];

let colorIndex = 0;

// Generate unique user name
function generateUserName() {
    const adjectives = ['Quick', 'Bright', 'Swift', 'Bold', 'Sharp', 'Clever', 'Eager', 'Calm'];
    const nouns = ['Fox', 'Owl', 'Wolf', 'Bear', 'Eagle', 'Lion', 'Tiger', 'Hawk'];
    
    const adj = adjectives[Math.floor(Math.random() * adjectives.length)];
    const noun = nouns[Math.floor(Math.random() * nouns.length)];
    const num = Math.floor(Math.random() * 100);
    
    return `${adj}${noun}${num}`;
}

// Broadcast message to all clients except sender
function broadcast(ws, message) {
    wss.clients.forEach(client => {
        if (client !== ws && client.readyState === WebSocket.OPEN) {
            client.send(JSON.stringify(message));
        }
    });
}

// Broadcast to all clients including sender
function broadcastAll(message) {
    wss.clients.forEach(client => {
        if (client.readyState === WebSocket.OPEN) {
            client.send(JSON.stringify(message));
        }
    });
}

// Get list of all connected users
function getUsersList() {
    const users = [];
    wss.clients.forEach(client => {
        if (client.readyState === WebSocket.OPEN && client.userId) {
            users.push({
                id: client.userId,
                name: client.userName,
                color: client.userColor
            });
        }
    });
    return users;
}

// WebSocket connection handler
wss.on('connection', (ws) => {
    // Assign user ID and properties
    ws.userId = Date.now().toString(36) + Math.random().toString(36).substr(2);
    ws.userName = generateUserName();
    ws.userColor = USER_COLORS[colorIndex % USER_COLORS.length];
    colorIndex++;
    
    console.log(`User connected: ${ws.userName} (${ws.userId})`);
    
    // Send initialization data to new user
    ws.send(JSON.stringify({
        type: 'init',
        userId: ws.userId,
        userName: ws.userName,
        userColor: ws.userColor,
        history: drawingState.getHistory(),
        users: getUsersList()
    }));
    
    // Notify others about new user
    broadcast(ws, {
        type: 'userJoined',
        userId: ws.userId,
        userName: ws.userName,
        userColor: ws.userColor,
        users: getUsersList()
    });
    
    // Handle messages from client
    ws.on('message', (data) => {
        try {
            const message = JSON.parse(data);
            handleMessage(ws, message);
        } catch (error) {
            console.error('Error parsing message:', error);
        }
    });
    
    // Handle client disconnect
    ws.on('close', () => {
        console.log(`User disconnected: ${ws.userName} (${ws.userId})`);
        
        // Notify others about user leaving
        broadcast(ws, {
            type: 'userLeft',
            userId: ws.userId,
            users: getUsersList()
        });
    });
    
    ws.on('error', (error) => {
        console.error('WebSocket error:', error);
    });
});

function handleMessage(ws, message) {
    switch (message.type) {
        case 'drawStart':
            // Broadcast draw start to all other clients
            broadcast(ws, {
                type: 'drawStart',
                userId: ws.userId,
                path: message.path
            });
            break;
        
        case 'drawMove':
            // Broadcast draw move to all other clients
            broadcast(ws, {
                type: 'drawMove',
                userId: ws.userId,
                point: message.point
            });
            break;
        
        case 'drawEnd':
            // Add to history
            drawingState.addAction(message.path);
            
            // Broadcast draw end to all other clients
            broadcast(ws, {
                type: 'drawEnd',
                userId: ws.userId,
                path: message.path
            });
            break;
        
        case 'cursorMove':
            // Broadcast cursor position
            broadcast(ws, {
                type: 'cursorMove',
                userId: ws.userId,
                userName: ws.userName,
                userColor: ws.userColor,
                position: message.position
            });
            break;
        
        case 'undo':
            // Perform undo in state
            const undone = drawingState.undo();
            
            if (undone) {
                // Broadcast undo to other clients only (sender already applied locally)
                broadcast(ws, {
                    type: 'undo',
                    userId: ws.userId
                });
            }
            break;
        
        case 'redo':
            // Perform redo in state
            const redone = drawingState.redo();
            
            if (redone) {
                // Broadcast redo to other clients only (sender already applied locally)
                broadcast(ws, {
                    type: 'redo',
                    userId: ws.userId
                });
            }
            break;
        
        case 'clear':
            // Clear drawing state
            drawingState.clear();
            
            // Broadcast clear to other clients only (sender already cleared locally)
            broadcast(ws, {
                type: 'clear',
                userId: ws.userId
            });
            break;
        
        case 'ping':
            // Respond with pong for latency measurement
            ws.send(JSON.stringify({ type: 'pong' }));
            break;
        
        default:
            console.warn('Unknown message type:', message.type);
    }
}

// Start server
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
    console.log('Open multiple browser tabs to test collaborative drawing!');
});

// Graceful shutdown
process.on('SIGTERM', () => {
    console.log('SIGTERM received, closing server...');
    server.close(() => {
        console.log('Server closed');
        process.exit(0);
    });
});