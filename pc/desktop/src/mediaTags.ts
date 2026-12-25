import { open, type FileHandle } from 'node:fs/promises';

export interface MediaFileTags {
  trackGain?:number; albumGain?:number;
  title: string | null;
  artist: string | null;
  album: string | null;
  durationSec: number;
  hasCover: boolean;
}

export interface EmbeddedCover {
  bytes: Buffer;
  mime: string;
}

const MAX_METADATA_CHUNK = 16 * 1024 * 1024;
const EMPTY_TAGS: MediaFileTags = { title: null, artist: null, album: null, durationSec: 0, hasCover: false };

async function readRange(handle: FileHandle, offset: number, length: number): Promise<Buffer> {
  const buf = Buffer.allocUnsafe(length);
  const { bytesRead } = await handle.read(buf, 0, length, offset);
  return buf.subarray(0, bytesRead);
}

// ── FLAC ──────────────────────────────────────────────────────────────────────

function parseVorbisComment(payload: Buffer): { trackGain?:number;albumGain?:number; title: string | null; artist: string | null; album: string | null } {
  let trackGain:number|undefined,albumGain:number|undefined;
  let title: string | null = null;
  let artist: string | null = null;
  let album: string | null = null;
  if (payload.byteLength < 8) return { title, artist, album };

  const vendorLen = payload.readUInt32LE(0);
  let pos = 4 + vendorLen;
  if (pos + 4 > payload.byteLength) return { title, artist, album };
  const count = payload.readUInt32LE(pos);
  pos += 4;

  for (let i = 0; i < count && pos + 4 <= payload.byteLength; i++) {
    const len = payload.readUInt32LE(pos);
    pos += 4;
    if (pos + len > payload.byteLength) break;
    const raw = payload.toString('utf8', pos, pos + len);
    pos += len;
    const eq = raw.indexOf('=');
    if (eq <= 0) continue;
    const key = raw.slice(0, eq).toUpperCase();
    const val = raw.slice(eq + 1).trim();
    if (!val) continue;
    if(key==='REPLAYGAIN_TRACK_GAIN'||key==='REPLAYGAIN_ALBUM_GAIN'){
      const gain=Number.parseFloat(val);
      if(Number.isFinite(gain)&&Math.abs(gain)<=60){
        if(key==='REPLAYGAIN_TRACK_GAIN')trackGain=gain;else albumGain=gain;
      }
    }
    if (key === 'TITLE' && !title) title = val;
    else if (key === 'ARTIST' && !artist) artist = val;
    else if (key === 'ALBUM' && !album) album = val;
  }
  return { title, artist, album,trackGain,albumGain };
}

function parseFlacPicture(payload: Buffer): EmbeddedCover | null {
  if (payload.byteLength < 32) return null;
  let pos = 4; // skip pictureType
  const mimeLen = payload.readUInt32BE(pos);
  pos += 4;
  if (pos + mimeLen + 20 > payload.byteLength) return null;
  const mime = payload.toString('ascii', pos, pos + mimeLen) || 'image/jpeg';
  pos += mimeLen;
  const descLen = payload.readUInt32BE(pos);
  pos += 4 + descLen + 16; // desc + width/height/depth/colors
  if (pos + 4 > payload.byteLength) return null;
  const dataLen = payload.readUInt32BE(pos);
  pos += 4;
  if (pos + dataLen > payload.byteLength || dataLen === 0) return null;
  return { bytes: payload.subarray(pos, pos + dataLen), mime };
}

async function readFlac(handle: FileHandle, wantCover: boolean): Promise<{ tags: MediaFileTags; cover: EmbeddedCover | null }> {
  const tags: MediaFileTags = { ...EMPTY_TAGS };
  let cover: EmbeddedCover | null = null;
  let pos = 4;

  for (;;) {
    const hdr = await readRange(handle, pos, 4);
    if (hdr.byteLength < 4) break;
    const last = (hdr[0]! & 0x80) !== 0;
    const type = hdr[0]! & 0x7f;
    const len = (hdr[1]! << 16) | (hdr[2]! << 8) | hdr[3]!;
    pos += 4;

    if (len > MAX_METADATA_CHUNK) break;
    if (type === 0 && len >= 18) {
      const si = await readRange(handle, pos, 18);
      if (si.byteLength >= 18) {
        const rate = (si[10]! << 12) | (si[11]! << 4) | (si[12]! >> 4);
        const totalHi = si[13]! & 0x0f;
        const totalLo = si.readUInt32BE(14);
        const totalSamples = totalHi * 0x1_0000_0000 + totalLo;
        if (rate > 0 && totalSamples > 0) tags.durationSec = Math.round(totalSamples / rate);
      }
    } else if (type === 4) {
      const vc = parseVorbisComment(await readRange(handle, pos, len));
      tags.trackGain=vc.trackGain; tags.albumGain=vc.albumGain;
      tags.title ??= vc.title;
      tags.artist ??= vc.artist;
      tags.album ??= vc.album;
    } else if (type === 6) {
      tags.hasCover = true;
      if (wantCover && !cover) {
        cover = parseFlacPicture(await readRange(handle, pos, len));
      }
    }

    pos += len;
    if (last) break;
  }

  return { tags, cover };
}

// ── MP4 / M4A ─────────────────────────────────────────────────────────────────

interface BoxSpan {
  type: string;
  offset: number;
  content: number;
  end: number;
}

function scanChildBoxes(buf: Buffer, start: number, end: number): BoxSpan[] {
  const out: BoxSpan[] = [];
  let pos = start;
  while (pos + 8 <= end) {
    let size = buf.readUInt32BE(pos);
    const type = buf.toString('latin1', pos + 4, pos + 8);
    let header = 8;
    if (size === 1) {
      if (pos + 16 > end) break;
      const hi = buf.readUInt32BE(pos + 8);
      const lo = buf.readUInt32BE(pos + 12);
      size = hi * 0x1_0000_0000 + lo;
      header = 16;
    } else if (size === 0) {
      size = end - pos;
    }
    if (size < header || pos + size > end) break;
    out.push({ type, offset: pos, content: pos + header, end: pos + size });
    pos += size;
  }
  return out;
}

async function findTopLevelBox(handle: FileHandle, fileSize: number, targetType: string): Promise<BoxSpan | null> {
  let pos = 0;
  while (pos + 8 <= fileSize) {
    const hdr = await readRange(handle, pos, 16);
    if (hdr.byteLength < 8) break;
    let size = hdr.readUInt32BE(0);
    const type = hdr.toString('latin1', 4, 8);
    let header = 8;
    if (size === 1) {
      if (hdr.byteLength < 16) break;
      size = hdr.readUInt32BE(8) * 0x1_0000_0000 + hdr.readUInt32BE(12);
      header = 16;
    } else if (size === 0) {
      size = fileSize - pos;
    }
    if (size < header || pos + size > fileSize) break;
    if (type === targetType) {
      return { type, offset: pos, content: pos + header, end: pos + size };
    }
    pos += size;
  }
  return null;
}

function parseMvhdDuration(buf: Buffer, content: number, end: number): number {
  if (content + 20 > end) return 0;
  const version = buf[content]!;
  if (version === 1) {
    if (content + 32 > end) return 0;
    const timescale = buf.readUInt32BE(content + 20);
    const hi = buf.readUInt32BE(content + 24);
    const lo = buf.readUInt32BE(content + 28);
    const duration = hi * 0x1_0000_0000 + lo;
    return timescale > 0 && duration > 0 ? Math.round(duration / timescale) : 0;
  }
  const timescale = buf.readUInt32BE(content + 12);
  const duration = buf.readUInt32BE(content + 16);
  return timescale > 0 && duration > 0 ? Math.round(duration / timescale) : 0;
}

async function readMp4(
  handle: FileHandle,
  fileSize: number,
  wantCover: boolean,
): Promise<{ tags: MediaFileTags; cover: EmbeddedCover | null }> {
  const tags: MediaFileTags = { ...EMPTY_TAGS };
  let cover: EmbeddedCover | null = null;
  const moovSpan = await findTopLevelBox(handle, fileSize, 'moov');
  if (!moovSpan || moovSpan.end - moovSpan.offset > MAX_METADATA_CHUNK) return { tags, cover };

  const moovBuf = await readRange(handle, moovSpan.content, moovSpan.end - moovSpan.content);
  const children = scanChildBoxes(moovBuf, 0, moovBuf.byteLength);

  const mvhd = children.find((b) => b.type === 'mvhd');
  if (mvhd) tags.durationSec = parseMvhdDuration(moovBuf, mvhd.content, mvhd.end);

  const udta = children.find((b) => b.type === 'udta');
  if (!udta) return { tags, cover };
  const meta = scanChildBoxes(moovBuf, udta.content, udta.end).find((b) => b.type === 'meta');
  if (!meta || meta.content + 4 > meta.end) return { tags, cover };
  const ilst = scanChildBoxes(moovBuf, meta.content + 4, meta.end).find((b) => b.type === 'ilst');
  if (!ilst) return { tags, cover };

  for (const item of scanChildBoxes(moovBuf, ilst.content, ilst.end)) {
    const data = scanChildBoxes(moovBuf, item.content, item.end).find((b) => b.type === 'data');
    if (!data || data.content + 8 > data.end) continue;
    const typeFlag = moovBuf.readUInt32BE(data.content) & 0x00ffffff;
    const payload = moovBuf.subarray(data.content + 8, data.end);
    if (!payload.byteLength) continue;

    if (item.type === 'covr') {
      tags.hasCover = true;
      if (wantCover && !cover) {
        const mime = typeFlag === 14 ? 'image/png' : 'image/jpeg';
        cover = { bytes: Buffer.from(payload), mime };
      }
      continue;
    }

    if (typeFlag === 1 || typeFlag === 0) {
      const value = payload.toString('utf8').replace(/\0+$/, '').trim();
      if (!value) continue;
      if (item.type === '©nam' && !tags.title) tags.title = value;
      else if (item.type === '©ART' && !tags.artist) tags.artist = value;
      else if (item.type === '©alb' && !tags.album) tags.album = value;
    }
  }

  return { tags, cover };
}

async function inspectFile(
  filePath: string,
  wantCover: boolean,
): Promise<{ tags: MediaFileTags; cover: EmbeddedCover | null }> {
  const handle = await open(filePath, 'r');
  try {
    const stats = await handle.stat();
    const head = await readRange(handle, 0, 12);
    if (head.byteLength < 8) return { tags: { ...EMPTY_TAGS }, cover: null };
    if(head.toString('latin1',0,3)==='ID3')return await readId3(handle,head,wantCover);

    if (head.subarray(0, 4).toString('ascii') === 'fLaC') {
      return await readFlac(handle, wantCover);
    }
    if (head.subarray(4, 8).toString('ascii') === 'ftyp') {
      return await readMp4(handle, stats.size, wantCover);
    }
    return { tags: { ...EMPTY_TAGS }, cover: null };
  } catch {
    return { tags: { ...EMPTY_TAGS }, cover: null };
  } finally {
    await handle.close();
  }
}

/** Reads embedded metadata tags, duration, and cover presence directly from a downloaded file. */
export async function readMediaTags(filePath: string): Promise<MediaFileTags> {
  return (await inspectFile(filePath, false)).tags;
}

/** Extracts the embedded front-cover image from a downloaded FLAC or M4A file. */
export async function readEmbeddedCover(filePath: string): Promise<EmbeddedCover | null> {
  return (await inspectFile(filePath, true)).cover;
}

// ID3v2.3 / 2.4 text, ReplayGain and embedded JPEG / PNG cover frames.
function syncSafe(data:Buffer,offset:number){
  let n=0;
  for(let i=offset;i<offset+4;i++){
    const b=data[i];if(b===undefined||b>127)return -1;
    n=n*128+b;
  }
  return n;
}
async function readId3(handle:FileHandle,head:Buffer,wantCover:boolean){
  const tags={...EMPTY_TAGS};
  let cover:EmbeddedCover|null=null;
  const version=head[3],size=syncSafe(head,6);
  if((version!==3&&version!==4)||size<=0||size>MAX_METADATA_CHUNK||(head[5]!&0x80))return {tags,cover};
  const buf=await readRange(handle,10,size);
  let pos=0;
  if(head[5]!&0x40)pos=version===4?syncSafe(buf,0):buf.readUInt32BE(0)+4;
  while(pos>=0&&pos+10<=buf.length){
    const id=buf.toString('latin1',pos,pos+4);
    const length=version===4?syncSafe(buf,pos+4):buf.readUInt32BE(pos+4);
    const flags=buf[pos+9];
    pos+=10;
    if(!/^[A-Z0-9]{4}$/.test(id)||length<1||pos+length>buf.length)break;
    const raw=buf.subarray(pos,pos+length);pos+=length;
    if(flags||raw[0]!>3)continue;
    if(id==='APIC'){
      const index=raw.indexOf(0,1);
      if(index<2)continue;
      const mime=raw.toString('latin1',1,index).toLowerCase();
      if(mime!=='image/jpeg'&&mime!=='image/png')continue;
      const step=raw[0]===1||raw[0]===2?2:1;
      for(let i=index+2;i+step<raw.length;i+=step){
        if(raw[i]!==0||(step===2&&raw[i+1]!==0))continue;
        tags.hasCover=true;
        if(wantCover&&(!cover||raw[index+1]===3))cover={mime,bytes:raw.subarray(i+step)};
        break;
      }
      continue;
    }
    if(!id.startsWith('T')||length>65536)continue;
    const enc=raw[0]===0?'windows-1252':raw[0]===3?'utf-8':raw[0]===2||raw[1]===254?'utf-16be':'utf-16le';
    const [value,extra]=new TextDecoder(enc).decode(raw.subarray(1)).split('\0').map(s=>s.trim());
    if(!value)continue;
    if(id==='TIT2')tags.title=value;
    if(id==='TPE1')tags.artist=value;
    if(id==='TALB')tags.album=value;
    if(id==='TLEN'&&Number(value)>0&&Number.isFinite(Number(value)))tags.durationSec=Number(value)/1000;
    if(id==='TXXX'&&extra){
      const gain=Number.parseFloat(extra);
      if(!Number.isFinite(gain)||Math.abs(gain)>60)continue;
      if(value.toUpperCase()==='REPLAYGAIN_TRACK_GAIN')tags.trackGain=gain;
      if(value.toUpperCase()==='REPLAYGAIN_ALBUM_GAIN')tags.albumGain=gain;
    }
  }
  return {tags,cover};
}
