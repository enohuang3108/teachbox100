"""用 OpenAI gpt-image-2 產封面（warm 版），以阿黃當風格參考圖。

從 gen-memory-cover.py 抽出來的通用版：風格規則共用，各單元只寫 SCENE。
API key 放 macOS 鑰匙圈：security add-generic-password -s openai-api-key-for-image -a openai -w <key>

用法：
    python3 scripts/gen-cover.py timer            # 產生 public/images/covers/warm/timer.webp
    python3 scripts/gen-cover.py timer /tmp/x.png # 跳過生成，只做後製
接著跑 python3 scripts/cutout-covers.py 產去背版。
"""

import base64
import json
import pathlib
import subprocess
import sys
import urllib.request

import numpy as np
from PIL import Image

BG = (247, 240, 229)
SIZE = (1024, 768)
MARGIN = 0.10
BG_TOL = 34  # 生成圖底色帶印刷顆粒，全部壓平成 BG，cutout 的 flood fill 才走得動
REF = pathlib.Path("public/images/mascot/barkley.webp")  # 姿勢中性；拿別張封面會把姿勢一起抄過來
OUT_DIR = pathlib.Path("public/images/covers/warm")

STYLE = """Draw this scene in EXACTLY the same illustration style as the attached reference image of the black dog mascot Barkley (same flat risograph-print look, same character, cream paper background). Do NOT copy his pose from the reference; pose him as described below.

THE ONE STYLE RULE: every object is ONE SOLID FLAT SHAPE with details KNOCKED OUT of it in cream. No outlines, no strokes, no gradients, no shadows, no 3D, no highlights. Chunky, slightly hand-drawn edges. Subtle print grain on every filled shape.

COLORS, flat, exactly these: cream #F8F0E3 (the paper only) · white #FFFFFF · black #0D0D0D · red #CB2108 · green #2C5427 · gold #F8B003 · blue #02569B.
Barkley's black is #0D0D0D. He is a pure black silhouette with two cream eyes (round black pupils dead centre), fully inside the frame, never cropped, with a clear gap of cream paper between his arms and his torso.

CANVAS: landscape, cream #F8F0E3 background edge to edge, generous empty paper around everything. NO TEXT, NO NUMBERS, NO LETTERS anywhere.

SCENE — """

SCENES = {
    "timer": """a classroom countdown timer.
A single BIG round timer dial fills most of the frame, standing upright on the paper: one solid blue #02569B ring (a thick donut) with the middle KNOCKED OUT to bare cream paper, and a chunky gold #F8B003 arc laid over roughly the last quarter of the ring to show time running out. A small solid black #0D0D0D twist knob sits on top of the dial. Inside the empty middle, ONE solid red #CB2108 pointer needle points up and to the right from the centre — a chunky wedge, not a thin line. NO numerals, NO tick marks, NO text on the dial.
Barkley STANDS UPRIGHT on his hind legs to the right of the dial, slightly smaller than it, one front paw resting flat on the dial's rim as if he just wound it, the other paw planted on his hip with the elbow bent out.""",
    "noise": """a classroom noise meter.
On the left, a row of FIVE upright bars of increasing height standing on the paper, like a volume meter: the two short ones solid green #2C5427, the middle one gold #F8B003, the two tall ones red #CB2108. Each bar is a chunky rounded rectangle, evenly spaced, no outlines.
Barkley SITS on the paper to the right of the bars, upright and alert, holding ONE front paw up flat beside his muzzle in a clear "shhh / quiet down" gesture — paw open, at cheek height, not above his head. His ears are perked. A single solid gold #F8B003 sound-wave arc (one chunky crescent) curves in the empty paper between the tallest red bar and Barkley, aimed at his ear.""",
    "multiplication": """a multiplication practice game.
Centre-left, ONE big multiplication sign — a chunky solid red #CB2108 diagonal cross (X shape), thick arms, hand-drawn edges — standing on the paper. To its right, a solid blue #02569B equals sign (two chunky horizontal bars). NO digits, NO numbers, NO text anywhere; the cross and the equals sign are the only symbols.
Behind and slightly below them, THREE flat rounded cards lie fanned on the paper, each a plain solid shape with nothing written on it: one white #FFFFFF, one gold #F8B003, one green #2C5427.
Barkley STANDS UPRIGHT on his hind legs at the right, roughly as tall as the cross, one front paw raised to point at the multiplication cross, the other paw planted on his hip with the elbow bent out.""",
    "scoreboard": """a classroom team scoreboard.
Centre, THREE flat upright rounded scoreboard panels standing side by side on the paper, evenly spaced, of slightly different heights like a podium: one blue #02569B, one green #2C5427, one gold #F8B003. Each panel is one solid flat shape with TWO cream KNOCKED-OUT rounded rectangles stacked inside it — a wide short one near the top and a big square one below — and absolutely NOTHING written in them: no digits, no letters, no marks.
Barkley STANDS UPRIGHT on his hind legs at the right of the panels, roughly as tall as the tallest panel, one front paw raised flat and pressed against the side of the nearest panel as if tallying up the score, the other paw planted on his hip with the elbow bent out.""",
    "quiz-territory": """a two-team territory quiz game.
Centre-left, a flat game board lying on the paper, seen straight from the front: a grid of FOUR columns by THREE rows of chunky rounded square tiles with small cream gaps between them. The top-left tiles are solid blue #02569B spreading outward like ink (about five tiles), the bottom-right tiles are solid red #CB2108 (about four tiles), and the few tiles left between the two colours are plain white #FFFFFF. One tile right on the border between blue and red is half blue, half red, as if it is being taken over. NO text, NO numbers, NO symbols on the tiles.
Barkley STANDS UPRIGHT on his hind legs at the right of the board, roughly as tall as the board, one front paw raised holding a small solid blue #02569B triangular flag on a short black stick, as if about to plant it on the board; the other paw planted on his hip with the elbow bent out.""",
    "quiz-morris": """a two-team noughts-and-crosses quiz game.
Centre-left, ONE large three-by-three game board seen straight from the front: four chunky black #0D0D0D divider bars form nine empty cream-paper cells. Inside the cells are exactly THREE red #CB2108 hollow circle pieces and exactly TWO blue #02569B chunky X pieces, arranged without making a completed line. The circles are thick solid rings with cream knocked out; the X pieces are solid diagonal crosses. NO letters, NO numbers, NO text, and no extra game pieces anywhere.
Barkley STANDS UPRIGHT on his hind legs at the right of the board, roughly as tall as the board. With both front paws he holds ONE blue #02569B X piece just beside an empty board cell, clearly about to place it. Keep a visible cream-paper gap between both arms and his torso.""",
    "ichiban-ticket-reveal":"""an Ichiban Kuji prize-ticket reveal. This must read as drawing and revealing one physical lottery ticket, not as a capsule machine, receipt printer, slot machine, or spinning-wheel game.
On the left, ONE thick deep-blue #02569B Ichiban Kuji ticket box stands on the paper. It is a simple upright box with a wide top opening and a small stack of plain gold #F8B003 ticket corners visibly tucked inside. The box has no crank, no wheel, no mechanical exit, no labels, and no text.
Barkley makes a compact, joyful little hop to the right of the box: one hind paw is lightly lifted from the paper, his head tilts toward the ticket, and his open posture reads as an immediate happy winning moment. Keep his canonical simple face with only the two cream eyes and centred black pupils; the joy comes from the silhouette and pose, not a mouth or extra expression marks. One front paw has just pulled ONE large gold #F8B003 ticket from the top opening. His other front paw holds the ticket's far edge at chest height so its face turns directly toward the viewer. The ticket is the unmistakable focal point: a broad, chunky horizontal paper shape with two simple semicircle notches cut from its side edges. In the exact centre of this ticket, ONE large chunky red #CB2108 five-point star is printed as the winner mark. The star is on the ticket, not floating in the air. Keep a clear cream-paper gap between both arms and Barkley's torso so the two-handed reveal reads at thumbnail size.""",
    "dice": """classroom dice for games and activities.
Centre-left, TWO BIG chunky rounded-cube dice sit on the paper, drawn in simple flat three-quarter view so each shows its top face and one front face as flat shapes: one solid red #CB2108 die and one solid blue #02569B die, slightly overlapping. The pips are round dots KNOCKED OUT in cream: the red die's front face shows five pips, its top face shows two; the blue die's front face shows three pips, its top face shows one. NO digits, NO letters, NO text.
Barkley STANDS UPRIGHT on his hind legs at the right, roughly as tall as the two dice stacked, one front paw raised high having just tossed a THIRD smaller solid gold #F8B003 die that tumbles in the air above the other dice (tilted, showing four cream pips), the other paw planted on his hip with the elbow bent out.""",
    "ladder": """a ladder-lottery (Amidakuji / ghost leg) drawing game.
Centre-left, FOUR tall evenly spaced vertical chunky black #0D0D0D lines stand on the paper. Between them are exactly THREE short horizontal black rungs, each joining two NEIGHBOURING lines, all at clearly different heights: rung A joins line 1 and line 2 near the top; rung B joins line 2 and line 3 in the middle; rung C joins line 3 and line 4 near the bottom. There are NO other rungs.
At the top end of each line sits a small solid round token, left to right: blue #02569B, gold #F8B003, green #2C5427, white #FFFFFF. At the bottom end of line 4 (the rightmost line) sits ONE solid gold #F8B003 star; the other bottom ends are bare.
ONE path is traced in thick solid red #CB2108 exactly over the black lines, following the ladder rule of turning at EVERY rung it meets: it starts under the blue token at the top of line 1, runs down to rung A, crosses rung A to line 2, runs down line 2 to rung B, crosses rung B to line 3, runs down line 3 to rung C, crosses rung C to line 4, then runs down line 4 into the gold star. NO letters, NO numbers, NO text.
Barkley STANDS UPRIGHT on his hind legs at the right of the diagram, roughly as tall as the lines, one front paw raised pointing at the red path, the other paw planted on his hip with the elbow bent out.""",
    # 阿黃的頭照參考圖原樣（鼻子朝左）才不會多長耳朵；所以整個場景左右反著畫，生完再水平翻轉
    # 2026-12-07 定稿：生出來的城牆跟紙同色，後製把兩座城牆塗成 #FFFFFF，去背版再清掉阿黃腿間、腋下被圍住的紙色
    # 浮島土層不用隊色：定稿是後製把紅、藍土層換成土色 #8A5A3B；重生時直接照下面 prompt 畫土色
    "quiz-cannon": """a two-team cannon duel between two little floating-island castles. EXTRA COLOUR for this scene only: soil brown #8A5A3B (the island earth only). (This picture will be mirrored afterwards, so draw it EXACTLY as described.)
On the far RIGHT, ONE small floating island: a flat green #2C5427 grass top with a chunky soil-brown #8A5A3B earth block hanging underneath that tapers to a point, and on it ONE small castle made of solid cream-white #FFFFFF stone shapes with a red #CB2108 pointed roof and a tiny red flag. Thin cream gaps knock out a few brick lines and one arched door.
On the far LEFT, ONE matching floating island with the same soil-brown #8A5A3B earth block underneath and a castle with a blue #02569B pointed roof and tiny blue flag. Leave wide empty cream paper between the two islands.
Between them, ONE solid black #0D0D0D cannonball flies in a high arc from RIGHT to LEFT, shown as a chain of exactly four small black dots getting larger toward the ball, heading at the blue castle.
Barkley STANDS UPRIGHT on his hind legs on the RIGHT (red) island, between the red castle and ONE chunky black #0D0D0D cannon on two gold #F8B003 wheels; the cannon is on his LEFT and its barrel points up-left toward the blue castle. He is roughly as tall as the castle, one front paw raised high pointing up-left at the flying ball, the other paw planted on his hip with the elbow bent out. Keep a clear cream-paper gap between both arms and his torso.
HIS HEAD: copy the reference head EXACTLY, same silhouette, same direction: snout pointing LEFT, the big floppy ear up and back on the right, the small folded ear on the left, eyes looking up-left. Exactly TWO ears. Do not mirror, redraw or add anything to the head.
NO text, NO numbers, NO letters, NO sparkles, NO motion lines, NO explosions, NO smoke.""",

    "quiz-quest": """a two-team quiz quest where every correct answer bonks a monster.
EXTRA COLOURS for this scene only, on top of the palette: aqua water-blue #6CC4EE (the slime only) and dark stone grey #6E6A64 (the archway only).
On the left, ONE big rounded stone archway stands on the paper like a dungeon door: a chunky arch built from solid stone-grey #9B968E blocks with thin cream gaps between the blocks, and the opening inside the arch is bare cream paper.
Standing in the doorway, slightly in front of it, is ONE cute slime monster drawn after the SECOND attached reference image (the blue slime): the same body shape, a soft rounded jelly that is slightly wider than tall, round shoulders, and a bottom edge that spreads out with two gentle little bumps as if it is oozing on the floor. Translate it into this flat print style: NO outline, ONE solid aqua water-blue #6CC4EE shape, with a cream knocked-out glossy highlight (a slanted oval and a small dot) near its upper left so it reads as shiny jelly, two small solid black #0D0D0D oval eyes set low and close together, each with a tiny cream glint, and a tiny black 'w'-shaped smile between them. It looks friendly and a little startled, not scary. Above the slime float exactly THREE identical small solid red #CB2108 hearts in ONE perfectly straight horizontal line: same size, same height, evenly spaced, all upright and not tilted.
Barkley STANDS UPRIGHT on his hind legs at the right, roughly as tall as the archway, facing the slime. With one front paw he holds ONE giant pencil raised like a hero's sword, pointed toward the slime: a chunky solid gold #F8B003 pencil body, a cream sharpened wood cone and a black tip, with a red #CB2108 eraser end in his paw. His other front paw is planted on his hip with the elbow bent out. Keep a clear cream-paper gap between both arms and his torso.
NO text, NO numbers, NO letters, NO sparkles, NO motion lines.""",
}


def keychain_key() -> str:
    return subprocess.check_output(
        ["security", "find-generic-password", "-s", "openai-api-key-for-image", "-w"]
    ).decode().strip()


def generate(prompt: str, model: str = "gpt-image-2") -> Image.Image:
    boundary = "----teachbox-cover"
    ref_png = pathlib.Path("/tmp/cover-ref.png")
    Image.open(REF).convert("RGB").save(ref_png)
    fields = {"model": model, "prompt": prompt, "size": "1536x1024", "quality": "high", "n": "1"}
    body = b""
    for k, v in fields.items():
        body += f'--{boundary}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode()
    body += (
        f'--{boundary}\r\nContent-Disposition: form-data; name="image[]"; filename="ref.png"\r\n'
        "Content-Type: image/png\r\n\r\n"
    ).encode() + ref_png.read_bytes() + b"\r\n"
    body += f"--{boundary}--\r\n".encode()
    req = urllib.request.Request(
        "https://api.openai.com/v1/images/edits",
        data=body,
        method="POST",
        headers={
            "Authorization": f"Bearer {keychain_key()}",
            "Content-Type": f"multipart/form-data; boundary={boundary}",
        },
    )
    with urllib.request.urlopen(req, timeout=600) as r:
        res = json.load(r)
    raw = pathlib.Path("/tmp/cover-raw.png")
    raw.write_bytes(base64.b64decode(res["data"][0]["b64_json"]))
    print("raw ->", raw, res.get("usage"))
    return Image.open(raw).convert("RGB")


def fit(im: Image.Image) -> Image.Image:
    """底色統一成 BG、裁到圖形 bbox、等比縮到留白 MARGIN、置中貼上米色底。"""
    a = np.asarray(im).astype(int)
    corner = np.median(
        np.concatenate([a[:8, :8].reshape(-1, 3), a[-8:, -8:].reshape(-1, 3)]), axis=0
    )
    d = np.abs(a - corner).sum(axis=2)
    a[d < BG_TOL] = BG
    ys, xs = np.where(d >= BG_TOL)
    art = Image.fromarray(a.astype(np.uint8)).crop(
        (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)
    )
    box = (int(SIZE[0] * (1 - 2 * MARGIN)), int(SIZE[1] * (1 - 2 * MARGIN)))
    sc = min(box[0] / art.width, box[1] / art.height)
    art = art.resize((int(art.width * sc), int(art.height * sc)), Image.LANCZOS)
    out = Image.new("RGB", SIZE, BG)
    out.paste(art, ((SIZE[0] - art.width) // 2, (SIZE[1] - art.height) // 2))
    return out


if __name__ == "__main__":
    key = sys.argv[1]
    if key not in SCENES:
        sys.exit(f"unknown key: {key}. known: {', '.join(SCENES)}")
    src = (
        Image.open(sys.argv[2]).convert("RGB")
        if len(sys.argv) > 2
        else generate(STYLE + SCENES[key])
    )
    out = OUT_DIR / f"{key}.webp"
    png = out.with_suffix(".png")
    fit(src).save(png)
    subprocess.run(["cwebp", "-quiet", "-q", "88", str(png), "-o", str(out)], check=True)
    png.unlink()
    print("done", out)
