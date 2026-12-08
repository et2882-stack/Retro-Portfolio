# Pixel Desktop

Emma Tian's portfolio site, built as a pixel-art computer desktop. Each section (Gallery, Works, About Me, Music) opens as a window you can drag, resize, minimize and close.

## How to run

Open this folder in VS Code and start `index.html` with the Live Server extension. The desktop uses `fetch()` to load each window's content and the playlist, so it has to run through a local web server rather than being opened directly with `file://`.

## Features

- Click Gallery, Works, About Me or Music to open its window.
- Open several windows at once; clicking an icon again brings back the existing window instead of making a duplicate.
- Drag a window by its title bar and resize it from any edge or corner.
- Click a window to bring it to the front.
- The minus button minimizes a window to the dock in the bottom-left corner; the X closes it.
- The Music window is a working MP3 player with play/pause, previous/next, a seek bar and a clickable playlist. It plays the next song automatically.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | The desktop shell (start here) |
| `desktop.js` | Window management and the music player |
| `style.css` | All styles |
| `gallery.html`, `works.html`, `about-me.html`, `music.html` | Content for each window; each also works as a standalone page |
| `music.csv` | Playlist: `title,artist,file` (one song per line) |
| `music/` | The MP3 files listed in `music.csv` |
| `assets/` | Pixel-art icons, background and images |

To add a song, put the MP3 in `music/` and add a line to `music.csv`. Wrap a value in quotes if it contains a comma.
