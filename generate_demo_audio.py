import os
import math
import random
import wave
import struct


def generate_demo_audio():
    base_dir = os.path.dirname(os.path.abspath(__file__))
    out_dir = os.path.join(base_dir, "assets", "audio")
    os.makedirs(out_dir, exist_ok=True)

    sample_rate = 44100
    duration = 4.0  # seconds
    nframes = int(sample_rate * duration)

    tracks = {
        "music_stem_a.wav": ("tone", 220),
        "music_stem_b.wav": ("tone", 330),
        "music_stem_c.wav": ("tone", 440),
        "story_voice.wav": ("tone", 260),
        "story_foley.wav": ("noise", None),
        "story_fx.wav": ("tone", 520),
        "amb_city.wav": ("noise", None),
        "amb_park.wav": ("tone", 310),
        "amb_room.wav": ("tone", 155),
    }

    for name, (mode, freq) in tracks.items():
        path = os.path.join(out_dir, name)
        print(f"Writing {path} ({mode}, {freq or ''})")
        with wave.open(path, "w") as wf:
            wf.setnchannels(1)
            wf.setsampwidth(2)
            wf.setframerate(sample_rate)
            frames = []
            amp = 0.4
            for i in range(nframes):
                if mode == "tone":
                    t = i / sample_rate
                    value = amp * math.sin(2 * math.pi * freq * t)
                else:
                    value = amp * (random.random() * 2 - 1)
                frames.append(struct.pack("<h", int(value * 32767)))
            wf.writeframes(b"".join(frames))

    print("Demo audio generated in", out_dir)


if __name__ == "__main__":
    generate_demo_audio()


