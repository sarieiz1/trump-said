"""Draws flat isometric layout guides that ImageGen follows, so rooms land where the game expects them."""
import sys, pathlib
from PIL import Image, ImageDraw
out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)

def make(name, W, H, A, a, b, b2, wall=130, walls=True):
    P = lambda u, v: (A[0]+u-v, A[1]+(u+v)*.5)
    im = Image.new("RGB", (W, H), (30, 36, 70)); d = ImageDraw.Draw(im); F = 3000
    def floor(u0,u1,v0,v1,c): d.polygon([P(u0,v0),P(u1,v0),P(u1,v1),P(u0,v1)], fill=c)
    def wl(p,q,h,c,t=22):           # wall standing on line p-q
        (x0,y0),(x1,y1)=p,q
        d.polygon([(x0,y0),(x1,y1),(x1,y1-h),(x0,y0-h)], fill=c)
        d.polygon([(x0,y0-h),(x1,y1-h),(x1,y1-h-t),(x0,y0-h-t)], fill=(235,235,240))
    floor(-F,0,-a,F,(226,190,140))      # left room
    floor(-b,F,-F,0,(240,220,150))      # right room
    floor(-b,0,-a,0,(233,205,145))      # hallway
    floor(-F,-b2,-F,-a,(150,170,225))   # back room 1
    floor(-b2,-b,-F,-a,(140,215,220))   # back room 2
    if walls:
        wl(P(-b2,-a),P(-b2,-F),95,(120,140,195))
        wl(P(-b,-a-140),P(-b,-F),70,(110,185,190))
        wl(P(-b2-140,-a),P(-F,-a),70,(185,150,105))
        wl(P(-b2,-a),P(-b-90,-a),70,(185,150,105))
    floor(0,F,0,F,(170,172,178))        # shelter
    wl(P(0,0),P(F,0),wall,(120,123,130),34); wl(P(0,0),P(0,F),wall,(138,141,148),34)
    dx=[P(0,150),P(0,290)]
    d.polygon([dx[0],dx[1],(dx[1][0],dx[1][1]-wall+18),(dx[0][0],dx[0][1]-wall+18)], fill=(70,74,84))
    im.save(out/f"{name}.png")
make("portrait",1024,1280,(500,790),200,200,470)
make("landscape",1536,1024,(900,580),210,210,520)
