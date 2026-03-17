const songTitle = document.getElementById("song-title");
const songArtist = document.getElementById("song-artist");
const songCover = document.getElementById("song-cover");
const songPH = document.getElementById("song-place-holder");
const progressBar = document.getElementById("progress-bar");
const progressFill = document.getElementById("progress-fill");
const timeNow = document.getElementById("time-now");
const timeTotal = document.getElementById("time-total");
const volSlider = document.getElementById("volume-slider");
const playBtn = document.getElementById("play-button");
const iconPlay = document.getElementById("icon-play");
const iconPause = document.getElementById("icon-pause");
const prevBtn = document.getElementById("play-back-button");
const nextBtn = document.getElementById("play-next-button");
const statusEl = document.getElementById("status");
const historyList = document.getElementById("history-list");
const historyCount = document.getElementById("history-count");
const noHistory = document.getElementById("no-history");
const inputRow = document.getElementById("input-row");

let player = null;
let ytReady = false;
let history = [];
let currentIdx = -1;
let isPlaying = false;
let timer = null;

function onYouTubeIframeAPIReady() {
  player = new YT.Player("youtube-player", {
    height: "1",
    width: "1",
    playerVars: {
      autoplay: 0,
      controls: 0,
      playsinline: 1,
    },
    events: {
      onReady: () => {
        ytReady = true;
        setStatus("Ready", "OK");
      },
      onStateChange: onStateChange,
      onError: () => {
        setStatus("This video cannot be embedded. Try another link...", "Err");
        setUI(false);
      },
    },
  });
}

function onStateChange(e) {
  const S = YT.PlayerState;

  if (e.data === S.PLAYING) {
    setUI(true);
    startTimer();
  }

  if (e.data === S.PAUSED) {
    setUI(false);
    stopTimer();
  }

  if (e.data === S.ENDED) {
    setUI(false);
    stopTimer();
    nextTrack();
  }
}

function getVideoId(url) {
  try {
    const u = new URL(url);
    if (u.searchParams.get("v")) return u.searchParams.get("v");
    if (u.hostname.includes("youtu.be"))
      return u.pathname.slice(1).split("?")[0];
  } catch (e) {}
  return null;
}

async function loadYoutube() {
  const val = inputRow.value.trim();

  if (!val) {
    setStatus("Paste a YouTube link first", "Err");
    return;
  }

  const vid = getVideoId(val);
  if (!vid) {
    setStatus("Could not find a video ID in that URL", "Err");
    return;
  }

  if (!ytReady) {
    setStatus("Player still loading, wait a moment...", "Err");
    return;
  }

  setStatus("Loading...", "");

  let title = "YouTube Track";
  let artist = "Unknown Artist";

  try {
    const res = await fetch(
      "https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=" +
        vid +
        "&format=json",
    );
    if (res.ok) {
      const data = await res.json();
      if (data.title) title = data.title;
      if (data.author_name) artist = data.author_name; // thêm dòng này
    }
  } catch (e) {}

  const thumb = "https://img.youtube.com/vi/" + vid + "/mqdefault.jpg";

  history.push({ title, artist, vid, thumb });
  currentIdx = history.length - 1;

  renderHistory();
  updateDisplay(history[currentIdx]);
  playVideo(vid);

  inputRow.value = "";
  setStatus("Now playing: " + title, "ok");
}

function playVideo(vid) {
  player.loadVideoById(vid);
  player.setVolume(parseInt(volSlider.value));
}

function updateDisplay(track) {
  songTitle.textContent = track.title;

  songArtist.textContent = track.artist;

  songCover.src = track.thumb;
  songCover.style.display = "block";
  songPH.style.display = "none";

  resetProgress();
}

function renderHistory() {
  historyList.innerHTML = "";

  if (!history.length) {
    historyList.appendChild(noHistory);
    historyCount.textContent = "0 played";
    return;
  }

  historyCount.textContent = history.length + " played";

  [...history].reverse().forEach((t, ri) => {
    const i = history.length - 1 - ri;

    const div = document.createElement("div");
    div.className = "h-item" + (i === currentIdx ? " active" : "");

    div.innerHTML =
      '<div class="h-num">' +
      '<span class="h-num-static">' +
      (ri + 1) +
      "</span>" +
      '<div class="eq"><span></span><span></span><span></span></div>' +
      "</div>" +
      '<div class="h-thumb"><img src="' +
      t.thumb +
      '" alt=""/></div>' +
      '<div class="h-info">' +
      '<div class="h-name">' +
      t.title +
      "</div>" +
      '<div class="h-time" id="htime-' +
      i +
      '">--:--</div>' +
      "</div>";

    div.addEventListener("click", () => jumpTo(i));
    historyList.appendChild(div);
  });
}

function jumpTo(i) {
  currentIdx = i;
  updateDisplay(history[i]);
  playVideo(history[i].vid);
  renderHistory();
  setStatus("Now playing: " + history[i].title, "ok");
}

prevBtn.addEventListener("click", () => {
  if (currentIdx > 0) jumpTo(currentIdx - 1);
});

nextBtn.addEventListener("click", () => {
  if (currentIdx < history.length - 1) jumpTo(currentIdx + 1);
});

function nextTrack() {
  if (currentIdx < history.length - 1) jumpTo(currentIdx + 1);
}

playBtn.addEventListener("click", () => {
  if (!ytReady || currentIdx < 0) return;

  const state = player.getPlayerState();
  if (state === YT.PlayerState.PLAYING) {
    player.pauseVideo();
  } else {
    player.playVideo();
  }
});

function startTimer() {
  stopTimer();
  timer = setInterval(() => {
    if (!ytReady) return;
    const cur = player.getCurrentTime() || 0;
    const dur = player.getDuration() || 0;
    if (dur > 0) {
      progressFill.style.width = (cur / dur) * 100 + "%";
      timeNow.textContent = fmt(cur);
      timeTotal.textContent = fmt(dur);
      const el = document.getElementById("htime-" + currentIdx);
      if (el) el.textContent = fmt(dur);
    }
  }, 500);
}

function stopTimer() {
  clearInterval(timer);
}

progressBar.addEventListener("click", (e) => {
  if (!ytReady || currentIdx < 0) return;
  const dur = player.getDuration();
  if (!dur) return;
  const ratio =
    (e.clientX - progressBar.getBoundingClientRect().left) /
    progressBar.offsetWidth;
  player.seekTo(ratio * dur, true);
});

function updateVolTrack() {
  const pct = volSlider.value + "%";
  volSlider.style.background =
    "linear-gradient(to right, #1e45fc 0%, #1e45fc " +
    pct +
    ", #ffffff " +
    pct +
    ", #ffffff 100%)";
}

updateVolTrack();

volSlider.addEventListener("input", () => {
  updateVolTrack();
  if (ytReady) player.setVolume(parseInt(volSlider.value));
});

inputRow.addEventListener("keydown", (e) => {
  if (e.key === "Enter") loadYoutube();
});

function setUI(playing) {
  isPlaying = playing;
  iconPlay.style.display = playing ? "none" : "block";
  iconPause.style.display = playing ? "block" : "none";
}

function setStatus(msg, cls) {
  statusEl.textContent = msg;
  statusEl.className = "status" + (cls ? " " + cls : "");
}

function resetProgress() {
  progressFill.style.width = "0%";
  timeNow.textContent = "0:00";
  timeTotal.textContent = "0:00";
}

function fmt(s) {
  return (
    Math.floor(s / 60) +
    ":" +
    Math.floor(s % 60)
      .toString()
      .padStart(2, "0")
  );
}
