// Simple 2D spatial audio playground
// - 3 scenes
// - 3 draggable sources per scene
// - Web Audio stereo panning + distance attenuation
// NOTE: For a client demo, replace the placeholder URLs with your own stems.

const canvas = document.getElementById("stageCanvas");
const playPauseBtn = document.getElementById("playPauseBtn");
const playPauseLabel = document.getElementById("playPauseLabel");
const resetSceneBtn = document.getElementById("resetSceneBtn");
const sceneBtns = Array.from(document.querySelectorAll(".scene-btn"));
const sceneTitleEl = document.getElementById("sceneTitle");
const sceneDescriptionEl = document.getElementById("sceneDescription");

let gl; // 2D context alias
let width = 0;
let height = 0;
let dpr = window.devicePixelRatio || 1;

let audioContext = null;
let masterGain = null;
let isPlaying = false;

// Replace these with your real file URLs.
// Each scene has three sources; you can point them to mono or stereo files.
const audioSceneConfig = [
  {
    title: "Bell Scene",
    description:
      "Three different bell sounds orbiting around the listener. Drag each bell to hear its position and loudness change.",
    sources: [
      {
        color: "#00f6ff",
        label: "Stem A",
        url: "assets/audio/mixkit-bell-of-promise-930.wav",
        fallbackType: "tone",
        fallbackFreq: 220,
      },
      {
        color: "#ff2fbf",
        label: "Stem B",
        url: "assets/audio/mixkit-church-bell-loop-621.wav",
        fallbackType: "tone",
        fallbackFreq: 330,
      },
      {
        color: "#ffb627",
        label: "Stem C",
        url: "assets/audio/mixkit-happy-bells-notification-937.wav",
        fallbackType: "tone",
        fallbackFreq: 440,
      },
    ],
  },
  {
    title: "Voice & Foley",
    description:
      "Voice, foley and FX sources moving in space. This can emulate storytellers or dialog with supporting sounds.",
    sources: [
      {
        color: "#00f6ff",
        label: "Voice",
        url: "assets/audio/story_voice.wav",
        fallbackType: "tone",
        fallbackFreq: 260,
      },
      {
        color: "#ff2fbf",
        label: "Foley",
        url: "assets/audio/story_foley.wav",
        fallbackType: "tone",
        fallbackFreq: 185,
      },
      {
        color: "#ffb627",
        label: "FX",
        url: "assets/audio/story_fx.wav",
        fallbackType: "tone",
        fallbackFreq: 520,
      },
    ],
  },
  {
    title: "Bird Ambiences",
    description:
      "Three different bird and outdoor ambience sounds surrounding the listener. Drag them to explore the sound field.",
    sources: [
      {
        color: "#00f6ff",
        label: "City",
        url: "assets/audio/mixkit-flock-of-wild-geese-20.wav",
        fallbackType: "tone",
        fallbackFreq: 200,
      },
      {
        color: "#ff2fbf",
        label: "Park",
        url: "assets/audio/mixkit-little-birds-singing-in-the-trees-17.wav",
        fallbackType: "tone",
        fallbackFreq: 310,
      },
      {
        color: "#ffb627",
        label: "Room",
        url: "assets/audio/mixkit-little-bird-calling-chirp-23.wav",
        fallbackType: "tone",
        fallbackFreq: 155,
      },
    ],
  },
];

let currentSceneIndex = 0;

// Audio node graph per source
class AudioSource {
  constructor(config) {
    this.config = config;
    this.buffer = null; // used when a file is successfully loaded
    this.sourceNode = null; // BufferSource when using a file
    this.oscillatorNode = null; // Oscillator when using tone fallback
    this.gainNode = null;
    this.pannerNode = null;
    this.isLoaded = false;
    this.isStarted = false;
  }

  async ensureLoaded(context) {
    if (this.isLoaded || !this.config.url) return;
    try {
      const response = await fetch(this.config.url);
      const arrayBuffer = await response.arrayBuffer();
      this.buffer = await context.decodeAudioData(arrayBuffer);
      this.isLoaded = true;
    } catch (err) {
      console.warn("Failed to load audio file, will fall back:", this.config.url, err);
      // Mark loaded = true so we don't retry; actual fallback (tone/noise) handled in start()
      this.isLoaded = true;
    }
  }

  async start(context, destination) {
    await this.ensureLoaded(context);
    if (this.isStarted) return;

    this.gainNode = context.createGain();
    this.gainNode.gain.value = 0.7;

    this.pannerNode = context.createStereoPanner();
    this.pannerNode.pan.value = 0;

    // If we have a decoded buffer, use that; otherwise use a tone/noise fallback
    if (this.buffer) {
      this.sourceNode = context.createBufferSource();
      this.sourceNode.buffer = this.buffer;
      this.sourceNode.loop = true;
      this.sourceNode.connect(this.gainNode);
    } else {
      // For real external samples (like mixkit bells/birds), don't hide errors with synthetic fallback.
      // If those fail to decode, stay silent so it's obvious something is wrong.
      if (this.config.url && this.config.url.includes("mixkit-")) {
        console.error(
          "Audio buffer is empty for URL, not starting fallback so you notice the issue:",
          this.config.url
        );
        this.gainNode.disconnect();
        this.gainNode = null;
        this.pannerNode.disconnect();
        this.pannerNode = null;
        return;
      }

      const fallbackType = this.config.fallbackType || "tone";
      if (fallbackType === "noise") {
        const seconds = 2;
        const noiseBuffer = context.createBuffer(
          1,
          seconds * context.sampleRate,
          context.sampleRate
        );
        const data = noiseBuffer.getChannelData(0);
        for (let i = 0; i < data.length; i++) {
          data[i] = (Math.random() * 2 - 1) * 0.15;
        }
        this.sourceNode = context.createBufferSource();
        this.sourceNode.buffer = noiseBuffer;
        this.sourceNode.loop = true;
        this.sourceNode.connect(this.gainNode);
      } else {
        // Pure tone with per-dot frequency, so each dot sounds clearly different
        this.oscillatorNode = context.createOscillator();
        this.oscillatorNode.type = "sine";
        this.oscillatorNode.frequency.value = this.config.fallbackFreq || 220;
        this.oscillatorNode.connect(this.gainNode);
      }
    }

    this.gainNode.connect(this.pannerNode);
    this.pannerNode.connect(destination);

    if (this.sourceNode) {
      this.sourceNode.start();
    }
    if (this.oscillatorNode) {
      this.oscillatorNode.start();
    }

    this.isStarted = true;
  }

  stop() {
    if (this.sourceNode) {
      try {
        this.sourceNode.stop();
      } catch (e) {
        // ignore
      }
    }
    if (this.oscillatorNode) {
      try {
        this.oscillatorNode.stop();
      } catch (e) {
        // ignore
      }
    }
    this.sourceNode = null;
    this.oscillatorNode = null;
    this.gainNode = null;
    this.pannerNode = null;
    this.isStarted = false;
  }

  setSpatialParams(xNorm, yNorm) {
    // xNorm, yNorm in [-1, 1]
    if (this.pannerNode) {
      // Map x directly to stereo pan
      this.pannerNode.pan.value = xNorm;
    }
    if (this.gainNode) {
      // Distance = radius from center in [0, 1.4]
      const r = Math.sqrt(xNorm * xNorm + yNorm * yNorm);
      const maxR = 1.4;
      const clamped = Math.min(r, maxR) / maxR;
      // Simple distance law: closer is louder
      const gain = 1 - clamped * 0.7;
      this.gainNode.gain.value = gain;
    }
  }
}

// Visual representation of a source on the canvas
class VisualSource {
  constructor(opts) {
    this.id = opts.id;
    this.color = opts.color;
    this.label = opts.label;
    this.radius = 18;

    // Position in normalized [-1, 1] canvas space
    this.x = opts.x || 0;
    this.y = opts.y || 0;

    this.isDragging = false;
    this.dragOffsetX = 0;
    this.dragOffsetY = 0;
    this.audioSource = new AudioSource(opts.audioConfig);
  }

  canvasToNorm(px, py) {
    const cx = width / 2;
    const cy = height / 2;
    const half = Math.min(width, height) / 2 - 30;
    const xNorm = (px - cx) / half;
    const yNorm = (py - cy) / half;
    return { xNorm, yNorm };
  }

  normToCanvas(xNorm, yNorm) {
    const cx = width / 2;
    const cy = height / 2;
    const half = Math.min(width, height) / 2 - 30;
    const px = cx + xNorm * half;
    const py = cy + yNorm * half;
    return { px, py };
  }

  draw(ctx) {
    const { px, py } = this.normToCanvas(this.x, this.y);

    // Connecting line to center for visual distance
    ctx.save();
    ctx.strokeStyle = "rgba(255,255,255,0.18)";
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(width / 2, height / 2);
    ctx.lineTo(px, py);
    ctx.stroke();
    ctx.restore();

    // Node glow
    ctx.save();
    const gradient = ctx.createRadialGradient(px, py, 0, px, py, this.radius * 1.8);
    gradient.addColorStop(0, this.color + "ee");
    gradient.addColorStop(1, "transparent");
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(px, py, this.radius * 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Main circle
    ctx.save();
    ctx.beginPath();
    ctx.arc(px, py, this.radius, 0, Math.PI * 2);
    ctx.fillStyle = this.color;
    ctx.shadowColor = this.color;
    ctx.shadowBlur = 15;
    ctx.fill();

    // Inner highlight
    ctx.beginPath();
    ctx.arc(px, py, this.radius * 0.7, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255,255,255,0.7)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();

    // Label
    ctx.save();
    ctx.font = "11px system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillStyle = "rgba(244,247,255,0.9)";
    ctx.fillText(this.label, px, py + this.radius + 6);
    ctx.restore();
  }

  hitTest(px, py) {
    const { px: cx, py: cy } = this.normToCanvas(this.x, this.y);
    const dx = px - cx;
    const dy = py - cy;
    return Math.sqrt(dx * dx + dy * dy) <= this.radius + 6;
  }

  setFromCanvasPosition(px, py) {
    const { xNorm, yNorm } = this.canvasToNorm(px, py);
    // Clamp slightly beyond circle for a playful feel
    this.x = Math.max(-1.3, Math.min(1.3, xNorm));
    this.y = Math.max(-1.3, Math.min(1.3, yNorm));
    // Update audio
    this.audioSource.setSpatialParams(this.x, this.y);
  }
}

let visualSources = [];
let dragTarget = null;

function resizeCanvas() {
  const rect = canvas.parentElement.getBoundingClientRect();
  width = rect.width;
  height = rect.height;
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  canvas.style.width = rect.width + "px";
  canvas.style.height = rect.height + "px";
  gl = canvas.getContext("2d");
  gl.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function drawBackground(ctx) {
  ctx.clearRect(0, 0, width, height);

  const cx = width / 2;
  const cy = height / 2;
  const maxR = Math.min(width, height) / 2 - 20;

  // Radial rings
  for (let i = 1; i <= 4; i++) {
    const r = (maxR * i) / 4;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255,255,255," + (0.02 + 0.02 * i) + ")";
    ctx.lineWidth = i === 4 ? 1.2 : 0.7;
    ctx.setLineDash(i === 4 ? [] : [6, 4]);
    ctx.stroke();
    ctx.restore();
  }

  // Axes
  ctx.save();
  ctx.strokeStyle = "rgba(255,255,255,0.09)";
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(cx - maxR, cy);
  ctx.lineTo(cx + maxR, cy);
  ctx.moveTo(cx, cy - maxR);
  ctx.lineTo(cx, cy + maxR);
  ctx.stroke();
  ctx.restore();

  // Listener in the center
  ctx.save();
  const listenerR = 10;

  const listenerGrad = ctx.createRadialGradient(
    cx,
    cy,
    0,
    cx,
    cy,
    listenerR * 3
  );
  listenerGrad.addColorStop(0, "rgba(255,255,255,0.9)");
  listenerGrad.addColorStop(1, "transparent");
  ctx.fillStyle = listenerGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, listenerR * 2.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy, listenerR, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff";
  ctx.shadowColor = "#ffffff";
  ctx.shadowBlur = 16;
  ctx.fill();

  ctx.restore();

  // Small angle labels
  ctx.save();
  ctx.font = "10px system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
  ctx.fillStyle = "rgba(233,236,255,0.6)";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  ctx.fillText("Front", cx, cy - maxR - 8);
  ctx.fillText("Back", cx, cy + maxR + 8);
  ctx.fillText("Left", cx - maxR - 16, cy);
  ctx.fillText("Right", cx + maxR + 16, cy);
  ctx.restore();
}

function render() {
  if (!gl) return;
  drawBackground(gl);
  visualSources.forEach((vs) => vs.draw(gl));
  requestAnimationFrame(render);
}

function initScene(index) {
  currentSceneIndex = index;
  const scene = audioSceneConfig[index];

  sceneTitleEl.textContent = scene.title;
  sceneDescriptionEl.textContent = scene.description;

  sceneBtns.forEach((btn) => {
    btn.classList.toggle(
      "active",
      Number(btn.dataset.scene) === currentSceneIndex
    );
  });

  // Stop previous nodes
  visualSources.forEach((vs) => vs.audioSource.stop());

  // Create fresh visual sources with default positions
  visualSources = [];
  const basePositions = [
    { x: -0.6, y: -0.2 },
    { x: 0.7, y: -0.1 },
    { x: 0.2, y: 0.7 },
  ];

  scene.sources.forEach((srcConfig, i) => {
    const visual = new VisualSource({
      id: i,
      color: srcConfig.color,
      label: srcConfig.label,
      x: basePositions[i].x,
      y: basePositions[i].y,
      audioConfig: srcConfig,
    });
    visualSources.push(visual);
  });

  // If audio is already running, re-start it for this scene
  if (audioContext && isPlaying) {
    visualSources.forEach((vs) =>
      vs.audioSource.start(audioContext, masterGain)
    );
  }
}

function resetCurrentScenePositions() {
  initScene(currentSceneIndex);
}

function getPointerPosition(evt) {
  const rect = canvas.getBoundingClientRect();
  const clientX = evt.touches ? evt.touches[0].clientX : evt.clientX;
  const clientY = evt.touches ? evt.touches[0].clientY : evt.clientY;
  const x = clientX - rect.left;
  const y = clientY - rect.top;
  return { x, y };
}

function handlePointerDown(evt) {
  evt.preventDefault();
  const { x, y } = getPointerPosition(evt);
  for (let i = visualSources.length - 1; i >= 0; i--) {
    const vs = visualSources[i];
    if (vs.hitTest(x, y)) {
      dragTarget = vs;
      dragTarget.isDragging = true;
      const { px, py } = vs.normToCanvas(vs.x, vs.y);
      dragTarget.dragOffsetX = x - px;
      dragTarget.dragOffsetY = y - py;
      break;
    }
  }
}

function handlePointerMove(evt) {
  if (!dragTarget) return;
  evt.preventDefault();
  const { x, y } = getPointerPosition(evt);
  const px = x - dragTarget.dragOffsetX;
  const py = y - dragTarget.dragOffsetY;
  dragTarget.setFromCanvasPosition(px, py);
}

function handlePointerUp(evt) {
  if (dragTarget) {
    dragTarget.isDragging = false;
    dragTarget = null;
  }
}

async function ensureAudioContext() {
  if (audioContext) return audioContext;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  audioContext = new Ctx();
  masterGain = audioContext.createGain();
  masterGain.gain.value = 0.85;
  masterGain.connect(audioContext.destination);
  return audioContext;
}

async function startPlayback() {
  const ctx = await ensureAudioContext();
  if (ctx.state === "suspended") {
    await ctx.resume();
  }
  if (!isPlaying) {
    isPlaying = true;
    playPauseLabel.textContent = "Pause";
    visualSources.forEach((vs) =>
      vs.audioSource.start(audioContext, masterGain)
    );
  }
}

function stopPlayback() {
  if (!isPlaying) return;
  isPlaying = false;
  playPauseLabel.textContent = "Play";
  visualSources.forEach((vs) => vs.audioSource.stop());
}

// Event wiring
playPauseBtn.addEventListener("click", () => {
  if (!isPlaying) {
    startPlayback();
  } else {
    stopPlayback();
  }
});

resetSceneBtn.addEventListener("click", () => {
  resetCurrentScenePositions();
});

sceneBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    const idx = Number(btn.dataset.scene);
    if (idx === currentSceneIndex) return;
    initScene(idx);
  });
});

canvas.addEventListener("mousedown", handlePointerDown);
window.addEventListener("mousemove", handlePointerMove);
window.addEventListener("mouseup", handlePointerUp);

canvas.addEventListener("touchstart", handlePointerDown, { passive: false });
window.addEventListener("touchmove", handlePointerMove, { passive: false });
window.addEventListener("touchend", handlePointerUp);
window.addEventListener("touchcancel", handlePointerUp);

window.addEventListener("resize", () => {
  resizeCanvas();
});

// Init
resizeCanvas();
initScene(0);
requestAnimationFrame(render);

// Helpful console message so you can talk about this with your client
console.log(
  "%cSpatial Audio Playground%c\nCustom Web Audio + 2D interface demo. Ready to be extended with AmbiX (ACN/SN3D) decoding.",
  "background: linear-gradient(120deg,#00f6ff,#5b5fff); color:#02030a; padding:4px 8px; border-radius:4px 4px 0 0; font-weight:600;",
  "background:#050611; color:#f5f7ff; padding:4px 8px; border-radius:0 0 4px 4px;"
);


