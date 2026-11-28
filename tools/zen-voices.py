#!/usr/bin/env python3
"""Make the Zen Master's voice with ElevenLabs: one MP3 per line of js/zen-lines.js, into audio/zen/.

Your API key stays on your computer: the script reads it from the ELEVENLABS_API_KEY environment
variable and never writes it anywhere. Nothing else is needed (Python's standard library only).

    export ELEVENLABS_API_KEY=...         # from elevenlabs.io → Developers → API keys
    python3 tools/zen-voices.py --voice VOICE_ID --try zen-wrong-08   # one line, to hear a voice first
    python3 tools/zen-voices.py --voice VOICE_ID                      # every line not made yet
    python3 tools/zen-voices.py --voice VOICE_ID --only zen-won --force   # remake one line

Find a voice in ElevenLabs' Voice Library (deep, old, slow), add it to My Voices and copy its voice ID.
Lines that already have a file are skipped unless you pass --force. audio/zen/manifest.json lists the
files that exist; the Zen page plays those and uses the browser's voice for the rest.
"""

import argparse
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LINES_JS = ROOT / 'js' / 'zen-lines.js'
OUT = ROOT / 'audio' / 'zen'
API = 'https://api.elevenlabs.io/v1/text-to-speech/{voice}?output_format=mp3_44100_128'


def read_lines():
    src = LINES_JS.read_text(encoding='utf-8')
    m = re.search(r'export const LINES = (\[.*?\n\]);', src, re.S)
    if not m:
        sys.exit(f'Could not find LINES in {LINES_JS}')
    return json.loads(m.group(1))


def write_manifest():
    names = sorted(p.stem for p in OUT.glob('zen-*.mp3'))
    (OUT / 'manifest.json').write_text(json.dumps(names, indent=1) + '\n', encoding='utf-8')
    return names


def speak(key, voice, text, args):
    body = {
        'text': text,
        'model_id': args.model,
        'voice_settings': {
            'stability': args.stability,
            'similarity_boost': args.similarity,
            'style': args.style,
            'use_speaker_boost': True,
            'speed': args.speed,
        },
    }
    req = urllib.request.Request(API.format(voice=voice), data=json.dumps(body).encode('utf-8'), method='POST',
                                 headers={'xi-api-key': key, 'Content-Type': 'application/json', 'Accept': 'audio/mpeg'})
    with urllib.request.urlopen(req, timeout=120) as r:
        return r.read()


def explain(e, what):
    """ElevenLabs' own reason for an error, in plain words."""
    detail = e.read().decode('utf-8', 'replace')[:400]
    hint = ''
    if e.code == 401:
        if 'missing_permissions' in detail or 'permission' in detail.lower():
            hint = 'The key is missing a permission: in ElevenLabs → Developers → API Keys, edit it and allow Text to Speech (and Voices: read).'
        else:
            hint = 'ElevenLabs did not accept the key. Set it again (it starts with sk_), or make a new one.'
    elif e.code == 404 or 'voice_not_found' in detail:
        hint = 'That voice ID was not found. Copy it again from My Voices → ⋯ → Copy voice ID.'
    elif e.code in (402, 403) or 'quota' in detail.lower():
        hint = 'Not enough credits or the plan does not allow this. Check your plan and the key\'s credit limit.'
    return f'ElevenLabs said {e.code} for {what}: {detail}' + (f'\n→ {hint}' if hint else '')


def main():
    ap = argparse.ArgumentParser(description="Make the Zen Master's voice files with ElevenLabs.")
    ap.add_argument('--voice', default=os.environ.get('ELEVENLABS_VOICE_ID'), help='ElevenLabs voice ID (or set ELEVENLABS_VOICE_ID)')
    ap.add_argument('--only', nargs='*', help='only these lines, e.g. zen-won zen-wrong-03')
    ap.add_argument('--try', dest='trial', help='make one line as audio/zen/_try.mp3, to hear a voice before making them all')
    ap.add_argument('--force', action='store_true', help='remake lines that already have a file')
    ap.add_argument('--model', default='eleven_multilingual_v2')
    ap.add_argument('--stability', type=float, default=0.6, help='higher = calmer and steadier (0–1)')
    ap.add_argument('--similarity', type=float, default=0.8, help='how close to the original voice (0–1)')
    ap.add_argument('--style', type=float, default=0.15, help='more drama, a little slower to make (0–1)')
    ap.add_argument('--speed', type=float, default=0.85, help='below 1 is slower; the Master takes his time')
    args = ap.parse_args()

    key = os.environ.get('ELEVENLABS_API_KEY', '').strip()
    if not key:
        sys.exit('Set your key first, in this terminal only:  export ELEVENLABS_API_KEY=...')
    if not args.voice:
        sys.exit('Choose a voice:  --voice VOICE_ID  (from My Voices in ElevenLabs)')
    if not key.startswith('sk_'):
        print('Note: ElevenLabs keys usually start with sk_. If you pasted the voice ID as the key, set the key again:')
        print('  read -s -p "Paste the key, then press Enter: " ELEVENLABS_API_KEY && export ELEVENLABS_API_KEY && echo')
    if args.voice == key:
        sys.exit('The voice ID and the key are the same text: set the key again (see the line above).')

    lines = read_lines()
    # A line can have a third part: how to say it (emphasis, pauses), when that differs from the words on screen.
    spoken = {l[0]: (l[2] if len(l) > 2 and l[2] else l[1]) for l in lines}
    words = spoken
    OUT.mkdir(parents=True, exist_ok=True)

    if args.trial:
        if args.trial not in words:
            sys.exit(f'No line called {args.trial}. Lines: {", ".join(words)}')
        try:
            (OUT / '_try.mp3').write_bytes(speak(key, args.voice, words[args.trial], args))
        except urllib.error.HTTPError as e:
            sys.exit(explain(e, args.trial))
        except urllib.error.URLError as e:
            sys.exit(f'Could not reach ElevenLabs: {e.reason}')
        print(f'Made audio/zen/_try.mp3: "{words[args.trial]}". Listen, then run again without --try. (_try.mp3 is never published.)')
        return

    todo = [(l[0], spoken[l[0]]) for l in lines if (not args.only or l[0] in args.only)]
    unknown = set(args.only or []) - set(words)
    if unknown:
        sys.exit(f'No line called {", ".join(sorted(unknown))}.')
    made = 0
    for i, text in todo:
        f = OUT / f'{i}.mp3'
        if f.exists() and not args.force:
            print(f'  skip  {i} (already made; --force to remake)')
            continue
        for attempt in range(3):
            try:
                f.write_bytes(speak(key, args.voice, text, args))
                made += 1
                print(f'  made  {i}: {text}')
                break
            except urllib.error.HTTPError as e:
                if e.code == 429 and attempt < 2:
                    time.sleep(5 * (attempt + 1))
                    continue
                write_manifest()
                sys.exit(explain(e, i))
            except urllib.error.URLError as e:
                write_manifest()
                sys.exit(f'Could not reach ElevenLabs: {e.reason}')
    names = write_manifest()
    print(f'Done: {made} made, {len(names)} of {len(lines)} lines have a recording. Tell Claude to publish them.')


if __name__ == '__main__':
    main()
