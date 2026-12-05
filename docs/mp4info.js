// 最小のMP4メタデータ解析（ffprobeの代替。ffmpeg.wasm 0.12.10でffprobe呼び出し後にログが止まるため）
const CONTAINERS = new Set(["moov", "trak", "mdia", "minf", "stbl", "edts", "dinf"]);

function boxes(dv, start, end, cb) {
  let p = start;
  while (p + 8 <= end) {
    let size = dv.getUint32(p); const type = String.fromCharCode(dv.getUint8(p + 4), dv.getUint8(p + 5), dv.getUint8(p + 6), dv.getUint8(p + 7));
    let hdr = 8;
    if (size === 1) { size = Number(dv.getBigUint64(p + 8)); hdr = 16; } else if (size === 0) size = end - p;
    if (size < hdr) break;
    cb(type, p + hdr, p + size);
    p += size;
  }
}

export function mp4info(u8) {
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  const out = { movie: null, tracks: [] };
  let trak = null;
  const walk = (s, e) => boxes(dv, s, e, (type, b, end) => {
    const v = dv.getUint8(b);
    if (type === "mvhd") {
      const ts = v === 1 ? dv.getUint32(b + 20) : dv.getUint32(b + 12);
      const du = v === 1 ? Number(dv.getBigUint64(b + 24)) : dv.getUint32(b + 16);
      out.movie = { timescale: ts, duration: du, durationMs: du / ts * 1000 };
    } else if (type === "trak") {
      trak = { edits: [] }; out.tracks.push(trak); walk(b, end);
    } else if (type === "mdhd") {
      const ts = v === 1 ? dv.getUint32(b + 20) : dv.getUint32(b + 12);
      const du = v === 1 ? Number(dv.getBigUint64(b + 24)) : dv.getUint32(b + 16);
      Object.assign(trak, { timescale: ts, duration: du, durationMs: du / ts * 1000 });
    } else if (type === "hdlr") {
      trak.handler = String.fromCharCode(...u8.subarray(b + 8, b + 12));
    } else if (type === "elst") {
      const n = dv.getUint32(b + 4); let p = b + 8;
      for (let i = 0; i < n; i++) {
        if (v === 1) { trak.edits.push({ segDur: Number(dv.getBigUint64(p)), mediaTime: Number(dv.getBigInt64(p + 8)) }); p += 20; }
        else { trak.edits.push({ segDur: dv.getUint32(p), mediaTime: dv.getInt32(p + 4) }); p += 12; }
      }
    } else if (type === "stsd") {
      const ep = b + 8; const fmt = String.fromCharCode(...u8.subarray(ep + 4, ep + 8)); trak.codec = fmt;
      if (fmt === "avc1") {
        trak.width = dv.getUint16(ep + 8 + 24); trak.height = dv.getUint16(ep + 8 + 26);
        boxes(dv, ep + 8 + 78, ep + dv.getUint32(ep), (t2, b2) => {
          if (t2 === "avcC") { trak.profileIdc = dv.getUint8(b2 + 1); trak.levelIdc = dv.getUint8(b2 + 3); }
        });
      } else if (fmt === "mp4a") {
        trak.channels = dv.getUint16(ep + 8 + 16); trak.sampleRate = dv.getUint32(ep + 8 + 24) >>> 16;
      }
    } else if (type === "stts") {
      const n = dv.getUint32(b + 4); const deltas = {}; let count = 0;
      for (let i = 0; i < n; i++) { const c = dv.getUint32(b + 8 + i * 8), d = dv.getUint32(b + 12 + i * 8); deltas[d] = (deltas[d] || 0) + c; count += c; }
      trak.sttsDeltas = deltas; trak.sampleCount = count;
    } else if (type === "stss") {
      trak.keyframes = dv.getUint32(b + 4);
    } else if (CONTAINERS.has(type)) walk(b, end);
  });
  walk(0, u8.byteLength);
  for (const t of out.tracks) {
    t.type = t.handler === "vide" ? "video" : t.handler === "soun" ? "audio" : t.handler;
    if (t.type === "video" && t.sttsDeltas) {
      const ds = Object.keys(t.sttsDeltas).map(Number);
      t.cfr = ds.length === 1; t.fps = ds.length === 1 ? t.timescale / ds[0] : null;
    }
    // 編集リスト適用後の提示尺（movie timescale）
    if (out.movie && t.edits.length) t.editDurationMs = t.edits.filter(e => e.mediaTime !== -1).reduce((s, e) => s + e.segDur, 0) / out.movie.timescale * 1000;
  }
  return out;
}

export const profileName = (p) => ({ 66: "Baseline", 77: "Main", 100: "High" })[p] ?? String(p);
