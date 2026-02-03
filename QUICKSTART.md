# Quick Start Guide

## Getting Started in 3 Steps

### 1. Install Dependencies
```bash
cd collaborative-canvas
npm install
```

This will install:
- `express` - Web server
- `ws` - WebSocket library

### 2. Start the Server
```bash
npm start
```

You should see:
```
Server running on http://localhost:3000
Open multiple browser tabs to test collaborative drawing!
```

### 3. Test Collaboration
1. Open your browser to `http://localhost:3000`
2. Open the same URL in another tab/window
3. Start drawing in one tab
4. Watch it appear in real-time in the other tab!

## What to Test

### Real-Time Drawing
- Draw in one browser tab
- Watch it appear instantly in other tabs
- Move your mouse to see cursor tracking

### Global Undo/Redo
- Draw something in Tab 1
- Switch to Tab 2
- Click Undo - it removes the drawing from Tab 1!
- Click Redo - it comes back everywhere

### Multiple Users
- Open 3-5 browser tabs
- Each gets a unique color
- All can draw simultaneously
- See everyone's cursors moving

### Tools
- Try the Brush tool (B key)
- Try the Eraser tool (E key)
- Change colors
- Adjust stroke width
- Use keyboard shortcuts (Ctrl+Z, Ctrl+Y)

## Keyboard Shortcuts

- `B` - Brush tool
- `E` - Eraser tool
- `Ctrl/Cmd + Z` - Undo (works globally!)
- `Ctrl/Cmd + Y` - Redo (works globally!)

## Testing on Multiple Devices

To test on your phone/tablet:
1. Find your computer's local IP address
2. Start the server
3. Open `http://YOUR_IP:3000` on your phone
4. Draw on your phone and watch it appear on your computer!

## Troubleshooting

**Port already in use?**
```bash
# Kill process on port 3000
lsof -ti:3000 | xargs kill -9
```

**Can't connect?**
- Make sure server is running
- Check firewall settings
- Try `http://localhost:3000` exactly

**Drawing not syncing?**
- Check browser console for errors
- Verify WebSocket connection (green dot in header)
- Refresh all browser tabs

## Project Structure

```
collaborative-canvas/
├── client/               # Frontend (runs in browser)
│   ├── index.html       # UI structure
│   ├── style.css        # Styling (dark theme)
│   ├── canvas.js        # Canvas API drawing logic
│   ├── websocket.js     # WebSocket client
│   └── main.js          # UI event handlers
├── server/              # Backend (Node.js)
│   ├── server.js        # WebSocket server
│   └── drawing-state.js # History management
├── package.json
├── README.md           # Full documentation
└── ARCHITECTURE.md     # Technical details
```

## Next Steps

- Read [README.md](README.md) for full documentation
- Read [ARCHITECTURE.md](ARCHITECTURE.md) for technical details
- Explore the code and make modifications
- Add new features!

## Demo Video Suggestion

Record a video showing:
1. Opening multiple browser tabs
2. Drawing in one tab appearing in others
3. Using undo from different tabs
4. Multiple users drawing simultaneously
5. Cursor tracking between users

This demonstrates all the key features!

---

**Note**: This project uses vanilla JavaScript and the raw Canvas API (no libraries) as required by the assignment.
