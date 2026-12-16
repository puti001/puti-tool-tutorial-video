import json, subprocess, glob, os, shutil
base = 'whiteboard-pilot'
script = {s['id']: s for s in json.load(open(f'{base}/script-timed.json'))}
scenes = json.load(open(f'{base}/scenes.json'))
board_dur = scenes['boardDur']
TITLE, END = 6.0, 6.0
total = TITLE + board_dur + END
video = glob.glob(f'{base}/rec/*.webm')[0]

# --- detect magenta marker end (board t0) ---
os.makedirs(f'{base}/marker', exist_ok=True)
subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', video, '-t', '8', '-vf', 'fps=10,scale=160:90',
                f'{base}/marker/m%03d.png'], check=True)
from PIL import Image
marker_end = None
for i, f in enumerate(sorted(glob.glob(f'{base}/marker/m*.png'))):
    im = Image.open(f).convert('RGB')
    r, g, b = im.getpixel((80, 45))
    if r > 200 and g < 80 and b > 200:
        marker_end = (i + 1) / 10.0
print('marker_end', marker_end)
assert marker_end, 'marker not found'

# --- narration offsets + SRT ---
offsets = {'s01': 0.6, 's13': TITLE + board_dur + 0.6}
for sc in scenes['scenes']:
    offsets[sc['id']] = TITLE + sc['start'] + 0.35

def srt_time(t):
    h = int(t // 3600); m = int(t % 3600 // 60); s = t % 60
    return f'{h:02d}:{m:02d}:{s:06.3f}'.replace('.', ',')

order = [f's{i:02d}' for i in range(1, 14)]
srt = ''
for i, sid in enumerate(order, 1):
    st = offsets[sid]; en = st + script[sid]['dur'] + 0.35
    srt += f"{i}\n{srt_time(st)} --> {srt_time(en)}\n{script[sid]['sub']}\n\n"
open(f'{base}/subs.srt', 'w').write(srt)

# --- ffmpeg assembly ---
inputs = ['-loop', '1', '-t', str(TITLE), '-i', f'{base}/title.png',
          '-i', video,
          '-loop', '1', '-t', str(END), '-i', f'{base}/end.png']
for sid in order:
    inputs += ['-i', f'{base}/audio/{sid}.mp3']
inputs += ['-i', f'{base}/click.wav']

style = ("FontName=Noto Sans CJK TC,Bold=1,FontSize=15,PrimaryColour=&HFFFFFF,"
         "BorderStyle=3,BackColour=&HAA000000,Outline=1,Shadow=0,MarginV=22,Alignment=2")
fc = []
fc.append(f"[0:v]scale=1920:1080,fps=30,format=yuv420p,setsar=1[title]")
# ZoomIt-style focus zoom from recorded focus events
events = json.load(open(f'{base}/events.json'))
focus = [e for e in events if e['type'] == 'focus']
clicks = [e['t'] for e in events if e['type'] == 'click']
# Director-style zoom policy v6: zoom only where it earns its place.
# - s03 continuous toolbar introduction: sustained zoom, pan across
# - s02 big open button / s11 small export buttons: brief mild zoom
# - everything else (drawing, results, home, isolated clicks): full view,
#   the ring + cursor + ripple already show where to look
scene_start = {s['id']: s['start'] for s in scenes['scenes']}
def scene_of(t):
    cur = 's02'
    for sid, st in sorted(scene_start.items(), key=lambda kv: kv[1]):
        if t >= st - 0.6: cur = sid
    return cur
def bump(e):
    sid = scene_of(e['t'])
    if 'hold' in e:
        return None
    nxt = [c for c in clicks if e['t'] - 0.1 <= c <= e['t'] + 3.2]
    if sid == 's03':
        t0, t3 = e['t'] - 0.1, e['t'] + 1.85
    elif sid in ('s02', 's11') and nxt:
        t0, t3 = nxt[0] - 0.95, nxt[0] + 0.4
    elif sid == 's11':
        t0, t3 = e['t'] + 0.2, e['t'] + 1.1
    else:
        return None
    return f"min(clip((t-{t0:.2f})/0.5,0,1),clip(({t3:.2f}-t)/0.55,0,1))"
focus = [e for e in focus if bump(e) is not None]
bumps = [bump(e) for e in focus]
zmax = [1.3 if scene_of(e['t']) == 's02' else 1.55 if scene_of(e['t']) == 's03' else 1.6 for e in focus]
bsum = '+'.join(bumps)
zoom_expr = '1+min(' + '+'.join(f'{z-1:.2f}*{b}' for z, b in zip(zmax, bumps)) + ',0.9)'
cx_expr = '800+(' + '+'.join(f'{e["cx"]-800:.0f}*{b}' for e, b in zip(focus, bumps)) + f')/max(1,{bsum})'
cy_expr = '450+(' + '+'.join(f'{e["cy"]-450:.0f}*{b}' for e, b in zip(focus, bumps)) + f')/max(1,{bsum})'
# clamp crop origin inside frame
# crop w/h expressions are evaluated once, not per frame: use per-frame
# scale (eval=frame) then a fixed-size crop whose x/y follow the focus
crop = (f"scale=w='trunc(1600*({zoom_expr})/2)*2':h='trunc(900*({zoom_expr})/2)*2':eval=frame,"
        f"crop=w=1600:h=900:"
        f"x='clip(({cx_expr})*({zoom_expr})-800,0,1600*({zoom_expr})-1600)':"
        f"y='clip(({cy_expr})*({zoom_expr})-450,0,900*({zoom_expr})-900)'")
fc.append(f"[1:v]trim=start={marker_end}:end={marker_end + board_dur},setpts=PTS-STARTPTS,fps=30,"
          f"{crop},scale=1920:1080:flags=lanczos,format=yuv420p,setsar=1[board]")
fc.append(f"[2:v]scale=1920:1080,fps=30,format=yuv420p,setsar=1[endc]")
fc.append(f"[title][board][endc]concat=n=3:v=1:a=0,"
          f"subtitles={base}/subs.srt:force_style='{style}',"
          f"fade=t=in:st=0:d=0.5,fade=t=out:st={total - 0.7}:d=0.7[vout]")
for i, sid in enumerate(order):
    ms = int(offsets[sid] * 1000)
    fc.append(f"[{3 + i}:a]aresample=44100,adelay={ms}:all=1[a{i}]")
click_idx = 3 + len(order)
if clicks:
    fc.append(f"[{click_idx}:a]asplit={len(clicks)}" + ''.join(f'[c{i}]' for i in range(len(clicks))))
    for i, ct in enumerate(clicks):
        ms = int((TITLE + ct) * 1000)
        fc.append(f"[c{i}]aresample=44100,volume=0.5,adelay={ms}:all=1[cd{i}]")
    fc.append(''.join(f'[a{i}]' for i in range(len(order))) +
              ''.join(f'[cd{i}]' for i in range(len(clicks))) +
              f"amix=inputs={len(order) + len(clicks)}:normalize=0,alimiter=limit=0.95[aout]")
else:
    fc.append(''.join(f'[a{i}]' for i in range(len(order))) +
              f"amix=inputs={len(order)}:normalize=0,alimiter=limit=0.95[aout]")

out = f'{base}/whiteboard-tutorial.mp4'
cmd = ['ffmpeg', '-y', '-v', 'error', *inputs, '-filter_complex', ';'.join(fc),
       '-map', '[vout]', '-map', '[aout]', '-t', str(total),
       '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p',
       '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', out]
subprocess.run(cmd, check=True)
dur = subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration',
                               '-of', 'csv=p=0', out]).decode().strip()
print('output', out, 'duration', dur, 'expected', total)
