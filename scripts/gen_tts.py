import json, subprocess, os, sys
base = 'whiteboard-pilot'
script = json.load(open(f'{base}/script.json'))
os.makedirs(f'{base}/audio', exist_ok=True)
VOICE = 'avocado_v2:vd3_vd2_brittle_fan'
for s in script:
    raw = f"{base}/audio/{s['id']}-raw.mp3"
    out = f"{base}/audio/{s['id']}.mp3"
    if not os.path.exists(raw):
        r = subprocess.run(['/opt/hatch/bin/tts', 'speak', '--voice', VOICE,
                            '--language', 'zh', '--speed', '105',
                            '--output', raw, '--text-stdin'],
                           input=s['speak'].encode(), capture_output=True)
        print(s['id'], r.stdout.decode()[-200:], r.stderr.decode()[-200:])
        if r.returncode != 0:
            sys.exit(f"TTS failed {s['id']}")
    # probe sample rate
    sr = subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'a:0',
                                  '-show_entries', 'stream=sample_rate', '-of', 'csv=p=0', raw]).decode().strip()
    # 小吉 voice recipe: pitch x1.10, duration preserved
    af = f'asetrate={sr}*1.10,aresample=44100,atempo=0.9091'
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', raw, '-af', af, out], check=True)
    dur = float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration',
                                         '-of', 'csv=p=0', out]).decode())
    s['dur'] = round(dur, 3)
    print(s['id'], 'sr', sr, 'dur', s['dur'])
json.dump(script, open(f'{base}/script-timed.json', 'w'), ensure_ascii=False, indent=1)
print('total narration', sum(s['dur'] for s in script))
