"""Generate actual PNG icons without dependencies."""
import pathlib,struct,zlib
root=pathlib.Path(__file__).resolve().parents[1]/"icons"
def chunk(t,d): return struct.pack(">I",len(d))+t+d+struct.pack(">I",zlib.crc32(t+d)&0xffffffff)
def rounded(x,y,l,t,r,b,radius):
    if not (l<=x<=r and t<=y<=b): return False
    cx=max(l+radius,min(x,r-radius)); cy=max(t+radius,min(y,b-radius))
    return (x-cx)**2+(y-cy)**2<=radius**2
for n,name in [(180,"apple-touch-icon.png"),(192,"icon-192.png"),(512,"icon-512.png")]:
    rows=[]
    for y in range(n):
        row=bytearray([0])
        for x in range(n):
            xx=(x+.5)*100/n; yy=(y+.5)*100/n
            hit=any(rounded(xx,yy,*r,4) for r in [(21,34,36,66),(43,21,58,79),(65,39,80,61)])
            row.extend((212,179,255) if hit else (33,22,47))
        rows.append(row)
    png=b"\x89PNG\r\n\x1a\n"+chunk(b"IHDR",struct.pack(">IIBBBBB",n,n,8,2,0,0,0))+chunk(b"IDAT",zlib.compress(b"".join(rows),9))+chunk(b"IEND",b"")
    (root/name).write_bytes(png)
