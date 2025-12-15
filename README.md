## Spatial Audio Playground – Client Demo

This is a **small, custom Web Audio + 2D interface demo** you can show to your client as a proof of concept for the project.

It demonstrates:

- **Custom 2D interface** (no plugin) with a listener in the center and **3 draggable sound objects** per scene.
- **3 different scenes/tracks** (Music Stems, Sound Story, Ambiences), each with 3 sources.
- **Real-time spatial behavior**: moving the objects changes panning and distance (implemented with the Web Audio API).
- A **clean, modern visual style** that feels like a bespoke tool, ready to be embedded in WordPress / SC360.

### How to run

1. Serve the folder with any static web server (for example, in VS Code or using `npx serve`).
2. Open `index.html` in a modern browser (Chrome, Edge, Safari).
3. Plug in **headphones**.
4. Click **Play**, then drag the colored sources around the listener.

> Note: Browsers require a user gesture to start audio, so playback is triggered when you click **Play**.

### Adding your own audio

In `app.js`, there is a configuration block near the top:

```javascript
const audioSceneConfig = [
  {
    title: "Music Stems",
    description: "...",
    sources: [
      { color: "#00f6ff", label: "Stem A", url: "assets/audio/music_stem_a.ogg" },
      { color: "#ff2fbf", label: "Stem B", url: "assets/audio/music_stem_b.ogg" },
      { color: "#ffb627", label: "Stem C", url: "assets/audio/music_stem_c.ogg" },
    ],
  },
  // ...
];
```

- Put your audio files (stereo or mono) into `assets/audio/`.
- Update the `url` fields to point to the correct filenames.
- For a quick test, you can also leave them as-is; if files are missing, the script falls back to a subtle noise buffer so the demo still feels interactive.

### How to explain it to the client

- **Concept**: “This is a simplified browser version of an IEM-style spatial tool – listener in the center, sound objects around, all running with the Web Audio API and a custom interface (no third‑party plugin).”
- **Tech**: “Currently it uses stereo panning + distance, but the same architecture can be extended to decode your AmbiX (ACN/SN3D) files (via an ambisonics decoder + rotation matrices) and render binaural audio in real time.”
- **Integration**: “This module is designed to be embedded as a custom block/shortcode inside your WordPress / SC360 site.”


