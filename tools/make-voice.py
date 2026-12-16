"""Records the demo narration with Kokoro (Apache-2.0, github.com/hexgrad/kokoro).

Run once after changing demo/scenes.js:
  pip install kokoro-onnx soundfile
  # model files from github.com/thewh1teagle/kokoro-onnx/releases (model-files-v1.0)
  python tools/make-voice.py path/to/kokoro-v1.0.int8.onnx path/to/voices-v1.0.bin
Writes demo/voice/<scene>-intro.mp3 and demo/voice/<scene>-<n>.mp3 (needs ffmpeg).
"""
import json, os, re, subprocess, sys, tempfile
import soundfile as sf
from kokoro_onnx import Kokoro

VOICE = 'af_heart'
root = os.path.join(os.path.dirname(__file__), '..')
src = open(os.path.join(root, 'demo', 'scenes.js')).read()
scenes = json.loads(src[src.index('['):src.rindex(']') + 1])
INTRO = {
    'router': "This is a practice photo of a router's settings page. Tap the yellow button, and I'll show you where to tap.",
    'tv': "This is a practice photo of a TV menu. Tap the yellow button, and I'll show you where to go.",
}
k = Kokoro(sys.argv[1], sys.argv[2])
out = os.path.join(root, 'demo', 'voice')
os.makedirs(out, exist_ok=True)

def say(text, name):
    text = text.replace('"', '')
    samples, rate = k.create(text, voice=VOICE, speed=1.0, lang='en-us')
    with tempfile.NamedTemporaryFile(suffix='.wav') as w:
        sf.write(w.name, samples, rate)
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', w.name, '-ac', '1', '-b:a', '48k',
                        os.path.join(out, name + '.mp3')], check=True)
    print(name, '|', text)

for s in scenes:
    say(INTRO[s['id']], f"{s['id']}-intro")
    for i, step in enumerate(s['steps']):
        say(step['answer']['instruction'], f"{s['id']}-{i + 1}")
