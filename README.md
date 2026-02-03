# Collaborative Canvas - Real-Time Drawing Application

A real-time collaborative drawing application where multiple users can draw simultaneously on a shared canvas with live synchronization.

## Features

✨ **Real-Time Collaboration**
- Multiple users can draw at the same time
- See other users' drawings as they happen
- Live cursor tracking shows where others are drawing

🎨 **Drawing Tools**
- Brush tool with customizable colors
- Eraser tool
- Adjustable stroke width (1-50px)
- 10+ preset colors plus custom color picker

↩️ **Global Undo/Redo**
- Any user can undo/redo anyone's drawings
- Synchronized across all connected clients
- Full history management

👥 **User Management**
- Automatic user identification with unique colors
- Online user list with real-time updates
- Shows user count and connection status

⚡ **Performance Features**
- Optimized canvas rendering with throttling
- Efficient path-based drawing (no pixel manipulation)
- Low latency WebSocket communication
- Client-side prediction for smooth drawing

## Installation

### Prerequisites
- Node.js (v14 or higher)
- npm (comes with Node.js)

### Setup

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Start the server**
   ```bash
   npm start
   ```

3. **Open in browser**
   - Navigate to `http://localhost:3000`
   - Open multiple tabs/windows to test collaboration

## Testing Multi-User Functionality

To test the collaborative features:

1. Start the server with `npm start`
2. Open `http://localhost:3000` in **multiple browser tabs** or windows
3. Draw in one tab and watch it appear in real-time in other tabs
4. Move your cursor in one tab to see it tracked in others
5. Try undo/redo from different tabs to see global history management
6. Each user will have a unique color indicator

You can also test on multiple devices on the same network using your local IP address.

## Usage

### Drawing Tools

- **Brush (B)**: Draw freehand strokes
- **Eraser (E)**: Erase parts of the canvas

### Keyboard Shortcuts

- `B` - Switch to Brush tool
- `E` - Switch to Eraser tool
- `Ctrl/Cmd + Z` - Undo last action (global)
- `Ctrl/Cmd + Y` or `Ctrl/Cmd + Shift + Z` - Redo (global)

### Color Selection

- Click any preset color button to select
- Click the gradient button to open custom color picker
- Selected color is highlighted with a green border

### Stroke Width

- Use the slider to adjust stroke width (1-50px)
- Preview circle shows current stroke size

### Actions

- **Undo**: Removes the last drawing action globally
- **Redo**: Restores the last undone action globally
- **Clear**: Clears the entire canvas (requires confirmation)

## Technical Stack

### Frontend
- **Vanilla JavaScript** - No frameworks, pure JS
- **HTML5 Canvas API** - Raw canvas manipulation (no libraries)
- **WebSocket API** - Native WebSocket for real-time communication

### Backend
- **Node.js** - JavaScript runtime
- **Express** - Web server framework
- **ws** - WebSocket library for Node.js

## Architecture Highlights

### Real-Time Synchronization
- Event-driven architecture using WebSockets
- Path-based drawing for efficient network transmission
- Throttled updates to prevent network flooding

### State Management
- Server maintains authoritative drawing history
- Clients sync state on connection
- Optimistic updates for smooth user experience

### Global Undo/Redo
- Server-side history management
- All clients maintain identical history
- Undo/redo operations broadcast to all users

See [ARCHITECTURE.md](ARCHITECTURE.md) for detailed technical documentation.

## Browser Compatibility

Tested and working on:
- ✅ Chrome/Edge (latest)
- ✅ Firefox (latest)
- ✅ Safari (latest)

Mobile touch support included for tablets and phones.

## Known Issues & Limitations

1. **No Persistence**: Drawings are lost when server restarts (in-memory only)
2. **Single Room**: All users share one canvas (no room separation)
3. **Network Latency**: Drawing may lag on slow connections (latency shown in UI)
4. **No Authentication**: Users are anonymous with auto-generated names
5. **Memory Usage**: Large drawing histories may consume significant memory

## Future Enhancements

- [ ] Save/load drawings to file system
- [ ] Multiple rooms/canvases
- [ ] More drawing tools (shapes, text, fill)
- [ ] Layer support
- [ ] Export to PNG/SVG
- [ ] User authentication
- [ ] Drawing permissions

## Project Structure

```
collaborative-canvas/
├── client/               # Frontend files
│   ├── index.html       # Main HTML structure
│   ├── style.css        # Styling
│   ├── canvas.js        # Canvas drawing logic
│   ├── websocket.js     # WebSocket client
│   └── main.js          # App initialization & UI
├── server/              # Backend files
│   ├── server.js        # Express + WebSocket server
│   └── drawing-state.js # History management
├── package.json         # Dependencies
├── README.md           # This file
└── ARCHITECTURE.md     # Technical documentation
```

## Development Time

**Total Time Spent**: ~8-10 hours

- Planning & architecture: 1 hour
- Frontend development: 3-4 hours
- Backend development: 2 hours
- Testing & debugging: 2-3 hours
- Documentation: 1 hour

## License

MIT License - Feel free to use and modify

## Feedback

This project was built as a technical assessment. For questions or feedback, please contact via the submission channel.
