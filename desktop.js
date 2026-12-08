// Desktop shell: opens each app page as a draggable, resizable window.
(() => {
  const desktop = document.getElementById('desktop');
  const layer = document.getElementById('window-layer');
  const dock = document.getElementById('minimized-dock');
  if (!desktop || !layer || !dock) return;

  const appFiles = {
    gallery: 'gallery.html',
    works: 'works.html',
    'about-me': 'about-me.html',
    music: 'music.html'
  };
  const openWindows = new Map();
  let topZ = 10;
  let cascade = 0;
  let pointerAction = null;

  const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

  // ---- Music player (reads the playlist from music.csv) ----
  function initMusicPlayer(content) {
    const audio = content.querySelector('.music-audio');
    const title = content.querySelector('.song-title');
    const artist = content.querySelector('.song-artist');
    const slider = content.querySelector('.music-slider');
    const currentTimeLabel = content.querySelector('.music-current-time');
    const durationLabel = content.querySelector('.music-duration');
    const toggleButton = content.querySelector('[data-action="toggle"]');
    const playlistElement = content.querySelector('.music-playlist');
    if (!audio || !title || !slider || !playlistElement) return;

    let tracks = [];
    let currentIndex = 0;

    const formatTime = seconds => {
      if (!Number.isFinite(seconds)) return '0:00';
      const minutes = Math.floor(seconds / 60);
      const remainder = Math.floor(seconds % 60).toString().padStart(2, '0');
      return `${minutes}:${remainder}`;
    };

    // Supports quoted CSV fields, including song titles containing commas.
    function parseCSV(text) {
      const rows = [];
      let row = [], field = '', quoted = false;
      for (let i = 0; i < text.length; i++) {
        const char = text[i];
        if (char === '"') {
          if (quoted && text[i + 1] === '"') { field += '"'; i++; }
          else quoted = !quoted;
        } else if (char === ',' && !quoted) {
          row.push(field); field = '';
        } else if ((char === '\n' || char === '\r') && !quoted) {
          if (char === '\r' && text[i + 1] === '\n') i++;
          row.push(field); field = '';
          if (row.some(value => value.trim() !== '')) rows.push(row);
          row = [];
        } else {
          field += char;
        }
      }
      row.push(field);
      if (row.some(value => value.trim() !== '')) rows.push(row);
      const headers = (rows.shift() || []).map(value => value.trim().toLowerCase());
      return rows.map(values => {
        const item = {};
        headers.forEach((header, index) => item[header] = (values[index] || '').trim());
        return item;
      }).filter(item => item.title && item.file);
    }

    function renderPlaylist() {
      playlistElement.replaceChildren();
      tracks.forEach((track, index) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'music-playlist-track';
        button.classList.toggle('is-current', index === currentIndex);
        button.setAttribute('aria-label', `Play ${track.title}`);
        const number = document.createElement('span');
        number.className = 'playlist-track-number';
        number.textContent = String(index + 1).padStart(2, '0');
        const details = document.createElement('span');
        details.className = 'playlist-track-details';
        const trackTitle = document.createElement('strong');
        trackTitle.textContent = track.title;
        const trackArtist = document.createElement('small');
        trackArtist.textContent = track.artist || ' ';
        details.append(trackTitle, trackArtist);
        button.append(number, details);
        button.addEventListener('click', () => playTrack(index));
        playlistElement.appendChild(button);
      });
    }

    function updatePlayButton() {
      const playing = !audio.paused;
      const image = toggleButton?.querySelector('img');
      if (image) {
        image.src = playing ? 'assets/pause.png' : 'assets/play.png';
        image.alt = '';
      }
      toggleButton?.setAttribute('aria-label', playing ? 'Pause' : 'Play');
    }

    function updateProgress() {
      const duration = audio.duration || 0;
      const current = audio.currentTime || 0;
      slider.value = duration ? String(Math.round(current / duration * 1000)) : '0';
      slider.style.setProperty('--progress', `${duration ? current / duration * 100 : 0}%`);
      currentTimeLabel.textContent = formatTime(current);
      durationLabel.textContent = formatTime(duration);
    }

    function playTrack(index) {
      if (!tracks.length) return;
      currentIndex = (index + tracks.length) % tracks.length;
      const track = tracks[currentIndex];
      audio.src = track.file;
      title.textContent = track.title;
      artist.textContent = track.artist;
      artist.hidden = !track.artist;
      slider.value = '0';
      slider.disabled = false;
      updateProgress();
      renderPlaylist();
      audio.play().then(updatePlayButton).catch(error => {
        console.warn('Audio playback was not started:', error);
        updatePlayButton();
      });
    }

    content.querySelector('[data-action="previous"]')?.addEventListener('click', () => {
      if (audio.currentTime > 3) {
        audio.currentTime = 0;
      } else {
        playTrack(currentIndex - 1);
      }
    });
    content.querySelector('[data-action="next"]')?.addEventListener('click', () => playTrack(currentIndex + 1));
    toggleButton?.addEventListener('click', () => {
      if (!tracks.length) return;
      if (!audio.src) {
        playTrack(currentIndex);
      } else if (audio.paused) {
        audio.play().then(updatePlayButton).catch(() => updatePlayButton());
      } else {
        audio.pause();
      }
    });
    slider.addEventListener('input', () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        audio.currentTime = Number(slider.value) / 1000 * audio.duration;
      }
      updateProgress();
    });
    audio.addEventListener('timeupdate', updateProgress);
    audio.addEventListener('loadedmetadata', updateProgress);
    audio.addEventListener('play', updatePlayButton);
    audio.addEventListener('pause', updatePlayButton);
    audio.addEventListener('ended', () => playTrack(currentIndex + 1));
    audio.addEventListener('error', () => {
      title.textContent = 'Unable to load this song';
      artist.textContent = tracks[currentIndex]?.title || '';
    });

    fetch('music.csv')
      .then(response => {
        if (!response.ok) throw new Error('Could not load music.csv');
        return response.text();
      })
      .then(text => {
        tracks = parseCSV(text);
        if (!tracks.length) throw new Error('No valid songs were found in music.csv');
        title.textContent = 'Choose a song';
        artist.textContent = `${tracks.length} songs in your playlist`;
        renderPlaylist();
        slider.disabled = true;
      })
      .catch(error => {
        console.error(error);
        title.textContent = 'Playlist could not be loaded';
        artist.textContent = 'Check music.csv and run with Live Server';
        playlistElement.textContent = 'Unable to load music.csv';
      });
  }

  // ---- Window management ----
  function focusWindow(win) {
    topZ += 1;
    win.style.zIndex = String(topZ);
    document.querySelectorAll('.app-window').forEach(item => item.classList.toggle('is-active', item === win));
  }

  function makeResizeHandles(win) {
    ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'].forEach(direction => {
      const handle = document.createElement('span');
      handle.className = `resize-handle resize-${direction}`;
      handle.dataset.resize = direction;
      handle.setAttribute('aria-hidden', 'true');
      win.appendChild(handle);
    });
  }

  function minimizeWindow(app, win, title) {
    win.hidden = true;
    const restore = document.createElement('button');
    restore.type = 'button';
    restore.className = 'dock-item';
    restore.dataset.app = app;
    restore.textContent = title;
    restore.addEventListener('click', () => {
      win.hidden = false;
      restore.remove();
      focusWindow(win);
      if (!dock.children.length) dock.classList.remove('has-items');
    });
    dock.appendChild(restore);
    dock.classList.add('has-items');
  }

  async function openApp(app) {
    if (!appFiles[app]) return;
    const existing = openWindows.get(app);
    if (existing) {
      existing.hidden = false;
      const dockButton = [...dock.children].find(button => button.dataset.app === app);
      if (dockButton) dockButton.remove();
      if (!dock.children.length) dock.classList.remove('has-items');
      focusWindow(existing);
      return;
    }

    try {
      const response = await fetch(appFiles[app]);
      if (!response.ok) throw new Error(`Could not load ${appFiles[app]}`);
      const html = await response.text();
      const parsed = new DOMParser().parseFromString(html, 'text/html');
      const sourceWindow = parsed.querySelector('.window');
      if (!sourceWindow) throw new Error(`No window content found in ${appFiles[app]}`);

      const title = sourceWindow.querySelector('.title-bar h1')?.textContent.trim() || app;
      const win = document.createElement('section');
      win.className = `window app-window ${app}-window`;
      win.setAttribute('aria-label', `${title} window`);
      win.dataset.app = app;

      const bar = document.createElement('header');
      bar.className = 'title-bar';
      const heading = document.createElement('h1');
      heading.textContent = title;
      const controls = document.createElement('div');
      controls.className = 'window-controls';

      const minimize = document.createElement('button');
      minimize.type = 'button';
      minimize.className = 'minimize-button';
      minimize.setAttribute('aria-label', `Minimize ${title}`);
      minimize.textContent = '−';
      minimize.addEventListener('click', event => {
        event.stopPropagation();
        minimizeWindow(app, win, title);
      });

      const close = document.createElement('button');
      close.type = 'button';
      close.className = 'close-button';
      close.setAttribute('aria-label', `Close ${title}`);
      const closeImage = document.createElement('img');
      closeImage.src = 'assets/close.png';
      closeImage.alt = '';
      close.appendChild(closeImage);
      close.addEventListener('click', event => {
        event.stopPropagation();
        if (app === 'music') win.querySelector('.music-audio')?.pause();
        win.remove();
        openWindows.delete(app);
        const dockButton = [...dock.children].find(button => button.dataset.app === app);
        if (dockButton) dockButton.remove();
        if (!dock.children.length) dock.classList.remove('has-items');
      });

      controls.append(minimize, close);
      bar.append(heading, controls);
      const content = document.createElement('div');
      content.className = 'window-content';
      const sourceContent = sourceWindow.querySelector('.window-content');
      if (sourceContent) content.innerHTML = sourceContent.innerHTML;
      if (app === 'music') initMusicPlayer(content);
      win.append(bar, content);
      makeResizeHandles(win);
      layer.appendChild(win);
      openWindows.set(app, win);

      // Give each newly opened window a slightly different starting position.
      const desktopRect = desktop.getBoundingClientRect();
      const offset = (cascade++ % 6) * 28;
      const presets = {
        gallery: { width: Math.min(800, desktopRect.width * 0.80), height: desktopRect.height * 0.78 },
        works: { width: Math.min(620, desktopRect.width * 0.62), height: desktopRect.height * 0.68 },
        'about-me': { width: Math.min(390, desktopRect.width * 0.42), height: desktopRect.height * 0.82 },
        music: { width: Math.min(370, desktopRect.width * 0.38), height: Math.min(540, desktopRect.height * 0.78) }
      };
      const size = presets[app];
      const width = Math.max(280, Math.min(size.width, desktopRect.width - 100));
      const height = Math.max(280, Math.min(size.height, desktopRect.height - 28));
      const left = clamp((desktopRect.width - width) / 2 + offset, 82, Math.max(82, desktopRect.width - width - 12));
      const top = clamp(28 + offset, 8, Math.max(8, desktopRect.height - height - 8));
      Object.assign(win.style, { width: `${width}px`, height: `${height}px`, left: `${left}px`, top: `${top}px` });
      focusWindow(win);
    } catch (error) {
      console.error(error);
      alert(`Sorry, ${app} could not be opened. Try running the folder with VS Code Live Server.`);
    }
  }

  // ---- Desktop icons, dragging and resizing ----
  desktop.querySelectorAll('[data-app]').forEach(icon => {
    icon.addEventListener('click', () => openApp(icon.dataset.app));
  });

  layer.addEventListener('pointerdown', event => {
    const win = event.target.closest('.app-window');
    if (!win) return;
    focusWindow(win);

    const resizeHandle = event.target.closest('[data-resize]');
    if (resizeHandle) {
      const rect = win.getBoundingClientRect();
      const desktopRect = desktop.getBoundingClientRect();
      pointerAction = {
        type: 'resize', direction: resizeHandle.dataset.resize, win,
        startX: event.clientX, startY: event.clientY,
        left: rect.left - desktopRect.left, top: rect.top - desktopRect.top,
        width: rect.width, height: rect.height
      };
      event.preventDefault();
      return;
    }

    if (event.target.closest('.title-bar') && !event.target.closest('button')) {
      const rect = win.getBoundingClientRect();
      const desktopRect = desktop.getBoundingClientRect();
      pointerAction = {
        type: 'drag', win,
        startX: event.clientX, startY: event.clientY,
        left: rect.left - desktopRect.left, top: rect.top - desktopRect.top
      };
      event.preventDefault();
    }
  });

  window.addEventListener('pointermove', event => {
    if (!pointerAction) return;
    const action = pointerAction;
    const desktopRect = desktop.getBoundingClientRect();
    const dx = event.clientX - action.startX;
    const dy = event.clientY - action.startY;

    if (action.type === 'drag') {
      const maxLeft = desktop.clientWidth - 100;
      const maxTop = desktop.clientHeight - 38;
      action.win.style.left = `${clamp(action.left + dx, 0, maxLeft)}px`;
      action.win.style.top = `${clamp(action.top + dy, 0, maxTop)}px`;
      return;
    }

    let { left, top, width, height } = action;
    const dir = action.direction;
    const minW = 260, minH = 190;
    if (dir.includes('e')) width = clamp(action.width + dx, minW, desktopRect.width - left);
    if (dir.includes('s')) height = clamp(action.height + dy, minH, desktopRect.height - top);
    if (dir.includes('w')) {
      width = clamp(action.width - dx, minW, action.left + action.width);
      left = action.left + action.width - width;
    }
    if (dir.includes('n')) {
      height = clamp(action.height - dy, minH, action.top + action.height);
      top = action.top + action.height - height;
    }
    Object.assign(action.win.style, { left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px` });
  });

  window.addEventListener('pointerup', () => { pointerAction = null; });
  window.addEventListener('pointercancel', () => { pointerAction = null; });
})();
