# Architecture Documentation

This document provides detailed technical information about the collaborative canvas application's architecture, design decisions, and implementation details.

## Table of Contents

1. [System Overview](#system-overview)
2. [Data Flow](#data-flow)
3. [WebSocket Protocol](#websocket-protocol)
4. [Drawing System](#drawing-system)
5. [Undo/Redo Strategy](#undoredo-strategy)
6. [Performance Optimizations](#performance-optimizations)
7. [Conflict Resolution](#conflict-resolution)

---

## System Overview

### High-Level Architecture

```
┌─────────────────┐         WebSocket          ┌─────────────────┐
│                 │◄──────────────────────────►│                 │
│  Client Browser │                            │   Node.js       │
│                 │                            │   Server        │
│  - Canvas API   │         Real-time          │                 │
│  - WebSocket    │         Messages           │  - Express      │
│  - Event Loop   │                            │  - ws Library   │
│                 │                            │  - State Mgmt   │
└─────────────────┘                            └─────────────────┘
        │                                               │
        │                                               │
        ▼                                               ▼
┌─────────────────┐                            ┌─────────────────┐
│  Canvas Manager │                            │ Drawing State   │
│  - Draw paths   │                            │ - History []    │
│  - Local state  │                            │ - Redo stack    │
│  - UI updates   │                            │ - Sync logic    │
└─────────────────┘                            └─────────────────┘
```

### Component Responsibilities

**Client Side:**
- **canvas.js**: Canvas rendering, drawing operations, local history
- **websocket.js**: WebSocket communication, message handling
- **main.js**: UI initialization, event handlers, keyboard shortcuts
- **index.html/style.css**: UI structure and styling

**Server Side:**
- **server.js**: WebSocket server, connection management, message routing
- **drawing-state.js**: Centralized history management for global undo/redo

---

## Data Flow

### Drawing Flow (User Draws → All Users See)

```
User Action (mousedown)
        ↓
┌───────────────────────────────────────────────┐
│ 1. Client: Start Drawing                      │
│    - Create path object {tool, color, width}  │
│    - Add first point                          │
└───────────────────────────────────────────────┘
        ↓
┌───────────────────────────────────────────────┐
│ 2. Send to Server                             │
│    WS → { type: 'drawStart', path: {...} }    │
└───────────────────────────────────────────────┘
        ↓
┌───────────────────────────────────────────────┐
│ 3. Server Broadcasts                          │
│    Broadcast to all other clients             │
└───────────────────────────────────────────────┘
        ↓
┌───────────────────────────────────────────────┐
│ 4. Other Clients Receive                      │
│    - Store temporary path                     │
│    - Wait for move events                     │
└───────────────────────────────────────────────┘
        ↓
User Action (mousemove) - Repeated
        ↓
┌───────────────────────────────────────────────┐
│ 5. Client: Drawing                            │
│    - Add point to path                        │
│    - Draw segment (immediate feedback)        │
│    - Send: { type: 'drawMove', point: {...} } │
└───────────────────────────────────────────────┘
        ↓
┌───────────────────────────────────────────────┐
│ 6. Other Clients Update                       │
│    - Add point to stored path                 │
│    - Draw segment in real-time               │
└───────────────────────────────────────────────┘
        ↓
User Action (mouseup)
        ↓
┌───────────────────────────────────────────────┐
│ 7. Client: End Drawing                        │
│    - Add to local history                     │
│    - Send: { type: 'drawEnd', path: {...} }   │
└───────────────────────────────────────────────┘
        ↓
┌───────────────────────────────────────────────┐
│ 8. Server: Store in History                   │
│    - Add to global history array              │
│    - Clear redo stack                         │
└───────────────────────────────────────────────┘
        ↓
┌───────────────────────────────────────────────┐
│ 9. Other Clients: Complete                    │
│    - Add to local history                     │
│    - Clean up temporary path                  │
└───────────────────────────────────────────────┘
```

### New User Connection Flow

```
New User Connects
        ↓
┌───────────────────────────────────────────────┐
│ 1. Server Assigns Identity                    │
│    - userId: unique timestamp + random        │
│    - userName: "QuickFox42" (random)          │
│    - userColor: from color palette            │
└───────────────────────────────────────────────┘
        ↓
┌───────────────────────────────────────────────┐
│ 2. Server Sends Init Message                  │
│    {                                          │
│      type: 'init',                            │
│      userId, userName, userColor,             │
│      history: [...],  // all past drawings    │
│      users: [...]     // current users        │
│    }                                          │
└───────────────────────────────────────────────┘
        ↓
┌───────────────────────────────────────────────┐
│ 3. Client Syncs State                         │
│    - Clear canvas                             │
│    - Replay all history actions               │
│    - Update user list                         │
└───────────────────────────────────────────────┘
        ↓
┌───────────────────────────────────────────────┐
│ 4. Server Notifies Others                     │
│    Broadcast: { type: 'userJoined', ... }     │
└───────────────────────────────────────────────┘
```

---

## WebSocket Protocol

### Message Types

#### Client → Server

**Drawing Messages:**
```javascript
// Start drawing
{
  type: 'drawStart',
  path: {
    tool: 'brush',
    color: '#000000',
    width: 3,
    points: [{ x: 100, y: 150 }]
  }
}

// Drawing in progress
{
  type: 'drawMove',
  point: { x: 102, y: 152 }
}

// Finish drawing
{
  type: 'drawEnd',
  path: {
    tool: 'brush',
    color: '#000000',
    width: 3,
    points: [{ x: 100, y: 150 }, { x: 102, y: 152 }, ...]
  }
}

// Cursor movement (not drawing)
{
  type: 'cursorMove',
  position: { x: 200, y: 300 }
}
```

**History Messages:**
```javascript
// Undo
{ type: 'undo' }

// Redo
{ type: 'redo' }

// Clear canvas
{ type: 'clear' }
```

**Connection Messages:**
```javascript
// Ping for latency measurement
{ type: 'ping' }
```

#### Server → Client

**Initialization:**
```javascript
{
  type: 'init',
  userId: '...',
  userName: 'QuickFox42',
  userColor: '#FF3B30',
  history: [...],  // Array of path objects
  users: [         // Array of connected users
    { id: '...', name: 'QuickFox42', color: '#FF3B30' },
    ...
  ]
}
```

**User Events:**
```javascript
// User joined
{
  type: 'userJoined',
  userId: '...',
  userName: 'BoldWolf23',
  userColor: '#007AFF',
  users: [...]
}

// User left
{
  type: 'userLeft',
  userId: '...',
  users: [...]
}
```

**Drawing Events:**
```javascript
// Remote user started drawing
{
  type: 'drawStart',
  userId: '...',
  path: {...}
}

// Remote user drawing
{
  type: 'drawMove',
  userId: '...',
  point: { x: 100, y: 150 }
}

// Remote user finished drawing
{
  type: 'drawEnd',
  userId: '...',
  path: {...}
}

// Remote cursor moved
{
  type: 'cursorMove',
  userId: '...',
  userName: 'QuickFox42',
  userColor: '#FF3B30',
  position: { x: 200, y: 300 }
}
```

**History Events:**
```javascript
// Someone undid
{ type: 'undo', userId: '...' }

// Someone redid
{ type: 'redo', userId: '...' }

// Someone cleared canvas
{ type: 'clear', userId: '...' }
```

**Performance:**
```javascript
// Pong response
{ type: 'pong' }
```

---

## Drawing System

### Path-Based Drawing

Instead of sending pixel data, we use a **path-based approach**:

```javascript
// A path is a complete stroke
path = {
  tool: 'brush' | 'eraser',
  color: '#RRGGBB',
  width: 1-50,
  points: [
    { x: 100, y: 150 },
    { x: 102, y: 152 },
    { x: 105, y: 155 },
    ...
  ]
}
```

**Advantages:**
1. **Efficient transmission**: Only coordinates, not pixels
2. **Scalable**: Works at any canvas resolution
3. **Smooth curves**: Browser optimizes path rendering
4. **History-friendly**: Easy to store and replay

### Canvas Rendering Strategy

**Real-Time Drawing (During Stroke):**
```javascript
// Draw only the new segment
drawPathSegment(path, startIndex) {
  ctx.beginPath();
  ctx.moveTo(path.points[startIndex].x, path.points[startIndex].y);
  ctx.lineTo(path.points[startIndex + 1].x, path.points[startIndex + 1].y);
  ctx.stroke();
}
```

**Complete Path Drawing:**
```javascript
// Draw entire path at once
drawPath(path) {
  ctx.beginPath();
  ctx.moveTo(path.points[0].x, path.points[0].y);
  for (let i = 1; i < path.points.length; i++) {
    ctx.lineTo(path.points[i].x, path.points[i].y);
  }
  ctx.stroke();
}
```

**Canvas State Management:**
- Context save/restore for each path
- Composite operations for eraser (destination-out)
- Round line caps for smooth strokes

### Throttling Strategy

To prevent overwhelming the network and canvas:

```javascript
const drawThrottle = 16; // ~60fps

handleMove(event) {
  const now = Date.now();
  if (now - lastDrawTime < drawThrottle) {
    return; // Skip this update
  }
  lastDrawTime = now;
  // ... process draw event
}
```

This ensures:
- Maximum 60 updates per second
- Reduced network traffic
- Smooth performance

---

## Undo/Redo Strategy

### Global History Management

The most challenging requirement is **global undo/redo** where any user can undo anyone's actions.

**Architecture:**

```
Server (Single Source of Truth)
├── history: [action1, action2, action3, action4]
├── redoStack: []
└── historyIndex: 3

All Clients (Synced)
├── history: [action1, action2, action3, action4]
├── redoStack: []
└── historyIndex: 3
```

### Undo Flow

```
User Clicks Undo
        ↓
┌───────────────────────────────────────────────┐
│ 1. Client: Perform Local Undo                 │
│    - Pop from history to redoStack            │
│    - Decrease historyIndex                    │
│    - Redraw canvas (skip undone action)       │
└───────────────────────────────────────────────┘
        ↓
┌───────────────────────────────────────────────┐
│ 2. Send Undo Event                            │
│    WS → { type: 'undo' }                      │
└───────────────────────────────────────────────┘
        ↓
┌───────────────────────────────────────────────┐
│ 3. Server: Update Global State                │
│    - Pop from history                         │
│    - Push to redoStack                        │
│    - Decrease historyIndex                    │
└───────────────────────────────────────────────┘
        ↓
┌───────────────────────────────────────────────┐
│ 4. Broadcast to All Clients                   │
│    Broadcast: { type: 'undo' }                │
└───────────────────────────────────────────────┘
        ↓
┌───────────────────────────────────────────────┐
│ 5. All Clients Sync                           │
│    - Apply undo to local state                │
│    - Redraw entire canvas                     │
└───────────────────────────────────────────────┘
```

### Redo Flow

Same as undo, but reversed:
1. Client pops from redoStack
2. Increases historyIndex
3. Redraws action
4. Server broadcasts redo
5. All clients sync

### History Consistency

**Challenge**: Keeping all clients in sync

**Solution**:
1. **Server is authoritative**: Server maintains the true state
2. **Optimistic updates**: Clients update immediately for responsiveness
3. **Broadcast confirmations**: Server broadcasts to sync all clients
4. **New user sync**: New connections receive full history

**Key Implementation Details:**

```javascript
// Server-side history
class DrawingState {
  history = [];       // All actions ever added
  redoStack = [];     // Undone actions
  historyIndex = -1;  // Points to current visible action
  
  // Only visible history sent to clients
  getHistory() {
    return this.history.slice(0, this.historyIndex + 1);
  }
}

// Client-side history (mirrors server)
class CanvasManager {
  history = [];
  redoStack = [];
  historyIndex = -1;
  
  // Redraw canvas from history
  redrawCanvas() {
    this.clearCanvas();
    for (let i = 0; i <= this.historyIndex; i++) {
      this.drawPath(this.history[i]);
    }
  }
}
```

### Edge Cases Handled

1. **Multiple rapid undos**: Server processes sequentially
2. **Undo then new drawing**: RedoStack cleared (standard behavior)
3. **Network delay**: Optimistic local update, server confirms
4. **Concurrent undo/redo**: Last-write-wins (WebSocket order)

---

## Performance Optimizations

### 1. Throttled Drawing Updates

**Problem**: Mouse move events fire 100+ times per second

**Solution**: Throttle to 60fps
```javascript
const throttle = 16; // 16ms = ~60fps
if (now - lastDraw < throttle) return;
```

### 2. Incremental Path Drawing

**Problem**: Redrawing entire path on each point is expensive

**Solution**: Draw only new segments
```javascript
// Only draw from last point to new point
drawPathSegment(path, lastIndex);
```

### 3. Canvas Context Optimization

**Setup**:
```javascript
ctx = canvas.getContext('2d', {
  willReadFrequently: false  // Optimize for writing
});
ctx.lineCap = 'round';       // Smooth line ends
ctx.lineJoin = 'round';      // Smooth corners
```

### 4. Efficient History Replay

**Problem**: Full canvas redraw on undo is slow

**Solution**: 
- Draw paths sequentially
- Use canvas native path rendering
- No pixel manipulation

```javascript
redrawCanvas() {
  clearCanvas();
  for (let i = 0; i <= historyIndex; i++) {
    drawPath(history[i]);
  }
}
```

### 5. Message Batching Consideration

Currently, each point sends a message. For further optimization:

**Potential improvement**:
```javascript
// Batch multiple points
{
  type: 'drawMove',
  points: [
    { x: 100, y: 150 },
    { x: 102, y: 152 },
    { x: 104, y: 154 }
  ]
}
```

This reduces messages by ~3x but increases complexity.

### 6. Memory Management

**Concern**: Large histories consume memory

**Current approach**: In-memory storage (acceptable for demonstration)

**Production approach**:
- Limit history size (e.g., last 1000 actions)
- Persist to database
- Implement pagination for history

---

## Conflict Resolution

### Simultaneous Drawing

**Scenario**: Two users draw at the same time in the same area

**Approach**: Last-write-wins with visual feedback

```
User A draws → Canvas shows immediately (local)
User B draws → Canvas shows immediately (local)
                    ↓
            Server receives both
                    ↓
        Processes in WebSocket arrival order
                    ↓
            Both appear on all canvases
```

**Result**: Both strokes appear, overlapping naturally

**Why this works**:
- Drawing is additive (not destructive)
- Canvas compositing handles overlaps
- Users see their own strokes immediately
- No locking needed

### Concurrent Undo/Redo

**Scenario**: Two users click undo simultaneously

**Approach**: Sequential processing

```
Server receives:
1. Undo from User A
2. Undo from User B

Server processes:
1. Undo action1 → broadcast
2. Undo action2 → broadcast

All clients sync to same state
```

**Order**: WebSocket message arrival order determines execution

### Race Conditions

**Potential issue**: User draws while another undoes

**Mitigation**:
1. Server processes events sequentially (Node.js event loop)
2. Each client maintains identical history
3. New drawings always append (don't interfere with undo/redo)

**Example timeline**:
```
t0: User A draws (action5)
t1: User B undoes (removes action4)
t2: Server processes: action4 removed, action5 added
Result: history = [1, 2, 3, 5]  // Correct!
```

### Network Partitions

**Issue**: User disconnects mid-drawing

**Handling**:
- Incomplete paths discarded
- Server cleans up on disconnect
- Other users continue normally

---

## Design Decisions

### Why Native WebSockets vs Socket.io?

**Chosen**: Native WebSockets (`ws` library)

**Reasoning**:
1. **Simplicity**: Less abstraction, easier to understand
2. **Performance**: Lower overhead
3. **Control**: Full control over protocol
4. **Learning**: Better for demonstrating understanding

**Tradeoff**: No automatic reconnection (we implemented manually)

### Why Path-Based Drawing?

**Alternatives considered**:
1. **Pixel streaming**: Send pixel changes
2. **Canvas snapshots**: Send entire canvas state
3. **Operational transforms**: CRDT-style operations

**Why paths won**:
- Compact representation
- Natural fit for drawing
- Easy to store and replay
- Scalable to any resolution

### Why Client-Side Prediction?

**Approach**: Draw locally immediately, then sync with server

**Benefits**:
- Zero perceived latency for drawing user
- Smooth user experience
- Network issues don't block drawing

**Risk**: Rare sync issues (mitigated by server authority)

### Why In-Memory Storage?

**Chosen**: Server stores history in memory

**Reasoning**:
- Simpler for demonstration
- Fast access
- Focus on real-time features

**Production alternative**: Database persistence

---

## Testing Strategy

### Manual Testing Checklist

- [ ] Drawing appears in real-time on all clients
- [ ] Undo removes last action globally
- [ ] Redo restores undone action globally
- [ ] Clear removes all content
- [ ] New users see existing drawings
- [ ] Cursor tracking works
- [ ] Multiple simultaneous strokes render correctly
- [ ] Eraser tool works
- [ ] Color changes work
- [ ] Stroke width changes work
- [ ] Keyboard shortcuts work
- [ ] Touch events work on mobile
- [ ] Network disconnection handled gracefully

### Performance Testing

- Test with 5+ simultaneous users
- Test with 100+ drawing actions
- Monitor network traffic
- Check memory usage over time

---

## Future Improvements

### Scalability
1. **Database persistence**: PostgreSQL with JSONB for paths
2. **Redis pub/sub**: Multi-server support
3. **Room sharding**: Separate canvas per room

### Features
1. **Shapes tool**: Rectangles, circles, lines
2. **Text tool**: Add text annotations
3. **Layers**: Separate drawing layers
4. **Export**: PNG/SVG export
5. **Import**: Load images to trace

### Performance
1. **Canvas layers**: Separate layer for each user
2. **WebGL**: GPU-accelerated rendering
3. **Compression**: Compress path data
4. **Differential sync**: Send only changes

### Collaboration
1. **Permissions**: Read-only users
2. **Version history**: Time-travel through states
3. **Branching**: Fork canvas states
4. **Comments**: Annotate drawings

---

## Conclusion

This architecture prioritizes:
1. **Real-time performance**: Sub-100ms latency
2. **Consistency**: All users see same state
3. **Simplicity**: Understandable codebase
4. **Scalability**: Foundation for future growth

The path-based drawing system with server-authoritative history management provides a robust foundation for collaborative drawing while maintaining excellent performance and user experience.
