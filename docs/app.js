// PoC指示書（2026-12-05）に基づく測定ページ
import { FFmpeg } from "./vendor/ffmpeg/index.js";
import { unzipSync } from "./vendor/fflate.js";
import { mp4info, profileName } from "./mp4info.js";

const VERSIONS = { ffmpegWasm: "@ffmpeg/ffmpeg 0.12.15", core: "@ffmpeg/core 0.12.10（シングルスレッド, ESM）", fflate: "fflate 0.8.2" };
const FONT_NAME = "IPA明朝（ipam.ttf, IPAフォントライセンスv1.0）";
const TIMEBASE = "1/15360（-video_track_timescale 15360）";
const TELOP = "蛸と鱈に檸檬を添えて\n𩸽と鮟鱇も焼き上げる";
const RUNS = 3;
const LIMIT = { a: 60000, b: 60000, e: 60000 };
const TRIM = { inFrame: 15, outFrame: 75, fps: 30 }; // 指示書6章e：フレーム番号で指定
const ENC_V = ["-c:v", "libx264", "-profile:v", "high", "-level:v", "4.2", "-pix_fmt", "yuv420p",
  "-preset", "veryfast", "-crf", "20", "-r", "30", "-g", "30", "-keyint_min", "30", "-sc_threshold", "0",
  "-video_track_timescale", "15360"];
// ズーム：中心(0.5,0.42)、1フレーム目1.00→90フレーム目1.06（毎秒約2%）
const ZOOM = "zoompan=z='1+0.06*on/89':x='min(max(iw*0.5-iw/zoom/2,0),iw-iw/zoom)':y='min(max(ih*0.42-ih/zoom/2,0),ih-ih/zoom)':d=1:s=1080x1920:fps=30";
const DRAW = "drawtext=fontfile=/ipam.ttf:textfile=/telop.txt:fontsize=72:fontcolor=white:borderw=5:bordercolor=black:line_spacing=24:x=64:y=h-th-320";
const FILTER_A = `[0:v]${ZOOM},${DRAW},format=yuv420p[v]`;

const $ = (id) => document.getElementById(id);
const MODE = (navigator.standalone || matchMedia("(display-mode: standalone)").matches) ? "PWA" : "Safari";
const KEY = "poc_results_v1", INFLIGHT = "poc_inflight_v1", META = "poc_meta_v1";
$("mode").textContent = MODE;
$("telopPreview").textContent = TELOP;

// ---------- 保存 ----------
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { console.error("保存失敗", e); return false; } },
};
let db = store.get(KEY, { runs: [], loads: [], checks: {} });
const saveDb = () => store.set(KEY, db);
const meta = store.get(META, {});
for (const id of ["iosVer", "net", "memo"]) {
  $(id).value = meta[id] ?? "";
  $(id).addEventListener("input", () => { meta[id] = $(id).value; store.set(META, meta); });
}

// 前回の実行中にクラッシュ／リロードした回を失敗として記録
const inflight = store.get(INFLIGHT, null);
if (inflight) {
  db.runs.push({ ...inflight, ok: false, crashed: true, endedAt: new Date().toISOString(),
    error: "実行中にページが再読み込み・クラッシュ・終了した（次回起動時に検出）", log: [] });
  localStorage.removeItem(INFLIGHT); saveDb();
}

// ---------- ffmpeg ----------
let ff = null, logBuf = [];
const segManifest = fetch("media/manifest.json").then(r => r.json());
const fetchBytes = async (url) => new Uint8Array(await (await fetch(url)).arrayBuffer());
const written = new Set();
async function ensureFile(name, url) {
  if (written.has(name)) return;
  await ff.writeFile(name, await fetchBytes(url));
  written.add(name);
}
async function run(args) {
  const code = await ff.exec(args);
  if (code !== 0) throw new Error(`ffmpeg exit code ${code}: ${args.join(" ")}`);
}
const del = async (f) => { try { await ff.deleteFile(f); } catch {} };

$("btnLoad").onclick = async () => {
  $("btnLoad").disabled = true;
  $("loadSt").textContent = "読み込み中…（約31MBのwasmを取得）";
  const t0 = performance.now();
  try {
    ff = new FFmpeg();
    ff.on("log", ({ message }) => logBuf.push(message));
    const base = new URL("./vendor/core/", location.href).href;
    await ff.load({ coreURL: base + "ffmpeg-core.js", wasmURL: base + "ffmpeg-core.wasm" });
    const ms = Math.round(performance.now() - t0);
    db.loads.push({ mode: MODE, ms, at: new Date().toISOString() }); saveDb();
    $("loadSt").textContent = `読み込み完了 ${ms} ms（取得＋初期化。参考値）`;
    for (const b of ["btnA", "btnB", "btnC", "btnE", "btnF1", "btnF2"]) $(b).disabled = false;
  } catch (e) {
    $("loadSt").textContent = "読み込み失敗：\n" + fmtErr(e);
    db.loads.push({ mode: MODE, ms: null, error: fmtErr(e), at: new Date().toISOString() }); saveDb();
    $("btnLoad").disabled = false;
  }
};

const fmtErr = (e) => (e && (e.stack || e.message)) ? `${e.message}\n${e.stack ?? ""}` : String(e);
let hiddenDuring = false;
document.addEventListener("visibilitychange", () => { if (document.hidden) hiddenDuring = true; });

// 1回分の計測ラッパ。prepは計測外、bodyが計測対象（ms を返させる）
async function measured(item, n, st, body) {
  const rec = { item, mode: MODE, run: n, startedAt: new Date().toISOString() };
  store.set(INFLIGHT, rec);
  logBuf = []; hiddenDuring = false;
  try {
    const r = await body();
    Object.assign(rec, r, { ok: r.ok !== false });
  } catch (e) {
    Object.assign(rec, { ok: false, error: fmtErr(e) });
  }
  rec.endedAt = new Date().toISOString();
  rec.wentBackground = hiddenDuring;
  rec.log = logBuf; logBuf = [];
  localStorage.removeItem(INFLIGHT);
  db.runs.push(rec); saveDb();
  st.textContent += `\n#${n} ${rec.ok ? "成功" : "失敗"} ${rec.ms ?? "-"} ms ${rec.summary ?? ""}${rec.error ? "\nエラー: " + rec.error : ""}${hiddenDuring ? "\n※実行中にバックグラウンド化あり" : ""}`;
  renderSummary();
  return rec;
}
async function series(item, btn, st, prep, body) {
  btn.disabled = true; $("busy").textContent = `実行中：${item}`;
  st.textContent = `${MODE} で ${RUNS} 回実行（画面を閉じない・スリープさせない）`;
  try { await prep(); } catch (e) { st.textContent += "\n準備失敗: " + fmtErr(e); btn.disabled = false; $("busy").textContent = ""; return; }
  for (let n = 1; n <= RUNS; n++) {
    const r = await measured(item, n, st, () => body(n));
  }
  $("busy").textContent = ""; btn.disabled = false;
}

// ---------- a. 再レンダリング ----------
$("btnA").onclick = () => series("a", $("btnA"), $("stA"), async () => {
  await ensureFile("ipam.ttf", "fonts/ipam.ttf");
  await ensureFile("seg01.mp4", "media/seg01.mp4");
  await ff.writeFile("telop.txt", new TextEncoder().encode(TELOP));
}, async (n) => {
  await del("out_a.mp4");
  const args = ["-i", "seg01.mp4", "-filter_complex", FILTER_A, "-map", "[v]", "-map", "0:a",
    ...ENC_V, "-c:a", "copy", "-movflags", "+faststart", "out_a.mp4"];
  const t0 = performance.now();
  await run(args);
  const ms = Math.round(performance.now() - t0);
  const data = await ff.readFile("out_a.mp4");
  const p = mp4info(data);
  const v = p.tracks.find(t => t.type === "video");
  showVideo($("vA"), data); $("chkA").hidden = false; $("glyphNote").hidden = false;
  return { ms, args: args.join(" "), outBytes: data.length, probe: p,
    summary: `出力 ${v.width}x${v.height} ${profileName(v.profileIdc)} L${v.levelIdc} ${v.fps}fps CFR=${v.cfr} ${v.sampleCount}f timescale=${v.timescale} key=${v.keyframes}` };
});

// ---------- b. 連結 ----------
async function prepB() {
  const m = await segManifest;
  for (const s of m.segments) await ensureFile(s.file, "media/" + s.file);
  await ff.writeFile("list.txt", new TextEncoder().encode(m.segments.map(s => `file '${s.file}'`).join("\n") + "\n"));
}
const CONCAT_ARGS = ["-f", "concat", "-safe", "0", "-i", "list.txt", "-map", "0", "-c", "copy", "-movflags", "+faststart", "out_b.mp4"];
$("btnB").onclick = () => series("b", $("btnB"), $("stB"), prepB, async () => {
  const m = await segManifest;
  await del("out_b.mp4");
  const t0 = performance.now();
  await run(CONCAT_ARGS);
  const ms = Math.round(performance.now() - t0);
  const runLog = logBuf.slice();
  const copyV = runLog.some(l => /Stream #0:0 -> #0:0 \(copy\)/.test(l));
  const copyA = runLog.some(l => /Stream #0:1 -> #0:1 \(copy\)/.test(l));
  const data = await ff.readFile("out_b.mp4");
  const p = mp4info(data);
  const v = p.tracks.find(t => t.type === "video"), a = p.tracks.find(t => t.type === "audio");
  const exp = m.expectedTotalMs;
  const vFramesMs = v.sampleCount / 30 * 1000;
  const vMs = v.editDurationMs ?? v.durationMs, aMs = a.editDurationMs ?? a.durationMs, fMs = p.movie.durationMs;
  const emptyEdit = (t) => t.edits.filter(e => e.mediaTime === -1).reduce((s, e) => s + e.segDur, 0) / p.movie.timescale * 1000;
  const err = (x) => ({ ms: +(x - exp).toFixed(2), frames: +((x - exp) / (1000 / 30)).toFixed(3) });
  // 境界の無音（計測外）
  const sil = await silence("out_b.mp4");
  const bounds = []; let acc = 0;
  for (let i = 0; i < m.segments.length - 1; i++) { acc += m.segments[i].videoDurationMs; bounds.push(acc); }
  const perBoundary = bounds.map((b, i) => {
    const hits = sil.intervals.filter(s => s.endMs >= b - 100 && s.startMs <= b + 100);
    return { boundary: `${i + 1}|${i + 2}`, atMs: b, silenceMs: +hits.reduce((t, s) => t + Math.max(0, s.endMs - s.startMs), 0).toFixed(2), intervals: hits };
  });
  showVideo($("vB"), data); $("chkB").hidden = false; $("seamNote").hidden = false;
  const ok = copyV && copyA;
  return { ok, ms, args: CONCAT_ARGS.join(" "), streamCopy: { video: copyV, audio: copyA },
    expectedTotalMs: exp, segments: m.segments.length, outBytes: data.length,
    durationError: { video: err(v.durationMs), videoByFrames: err(vFramesMs), videoPresentedExclEmptyEdit: err(vMs), audioPresented: err(aMs), audioMediaRaw: err(a.durationMs), movie: err(fMs) },
    judgedOn: "映像トラック（mdhd尺＝フレーム数×フレーム間隔）。音声・movie尺は記録のみ（指示書更新版6章b）",
    avOffset: { videoLeadingEmptyMs: emptyEdit(v), audioLeadingEmptyMs: emptyEdit(a) }, videoCfr: v.cfr, videoFps: v.fps,
    boundarySilence: perBoundary, silenceAll: sil.intervals, silenceRaw: sil.raw, probe: p,
    error: ok ? undefined : "ストリームコピーを確認できない（再エンコードの可能性）→不合格",
    summary: `copy(v/a)=${copyV}/${copyA} 映像${v.sampleCount}f 映像尺誤差=${err(v.durationMs).ms}ms(${err(v.durationMs).frames}f) 音声尺誤差=${err(aMs).ms}ms 映像頭の空き=${emptyEdit(v)}ms 境界無音max=${Math.max(...perBoundary.map(x => x.silenceMs))}ms` };
});
async function silence(file) {
  const start = logBuf.length;
  await run(["-i", file, "-map", "0:a", "-af", "silencedetect=noise=-50dB:d=0.002", "-f", "null", "-"]);
  const raw = logBuf.slice(start).filter(l => /silence_(start|end)/.test(l));
  const intervals = []; let cur = null;
  for (const l of raw) {
    const s = l.match(/silence_start: (-?[\d.]+)/), e = l.match(/silence_end: (-?[\d.]+)/);
    if (s) cur = { startMs: +s[1] * 1000 };
    if (e) { intervals.push({ startMs: cur ? cur.startMs : null, endMs: +e[1] * 1000 }); cur = null; }
  }
  if (cur) intervals.push({ startMs: cur.startMs, endMs: null });
  return { intervals: intervals.map(x => ({ startMs: +(x.startMs ?? NaN).toFixed(2), endMs: +(x.endMs ?? NaN).toFixed(2) })), raw };
}

// ---------- c. loudnorm ----------
async function loudMeasure(file) {
  const start = logBuf.length;
  await run(["-i", file, "-map", "0:a", "-af", "loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"]);
  const lines = logBuf.slice(start);
  const i0 = lines.findIndex(l => l.trim() === "{");
  const i1 = lines.findIndex((l, i) => i > i0 && l.trim() === "}");
  if (i0 < 0 || i1 < 0) throw new Error("loudnorm JSONを取得できない");
  return JSON.parse(lines.slice(i0, i1 + 1).join("\n"));
}
$("btnC").onclick = () => series("c", $("btnC"), $("stC"), async () => {
  await prepB();
  let have = true; try { await ff.readFile("out_b.mp4"); } catch { have = false; }
  if (!have) { $("stC").textContent += "\n（準備）bの連結ファイルが無いため連結を実行（計測外）"; await run(CONCAT_ARGS); }
}, async () => {
  await del("out_c.mp4");
  const t0 = performance.now();
  const m1 = await loudMeasure("out_b.mp4");
  const t1 = performance.now();
  const af = `loudnorm=I=-16:TP=-1.5:LRA=11:measured_I=${m1.input_i}:measured_TP=${m1.input_tp}:measured_LRA=${m1.input_lra}:measured_thresh=${m1.input_thresh}:offset=${m1.target_offset}:linear=true:print_format=summary`;
  const args = ["-i", "out_b.mp4", "-map", "0:v", "-map", "0:a", "-c:v", "copy", "-af", af,
    "-c:a", "aac", "-b:a", "128k", "-ar", "48000", "-ac", "2", "-movflags", "+faststart", "out_c.mp4"];
  await run(args);
  const ms = Math.round(performance.now() - t0);
  const pass1 = Math.round(t1 - t0), pass2 = ms - pass1;
  const after = await loudMeasure("out_c.mp4");   // 計測外：書き出し原本で実測
  const lufs = Number(after.input_i);
  const copyV = logBuf.some(l => /Stream #0:0 -> #0:0 \(copy\)/.test(l));
  return { ms, pass1Ms: pass1, pass2Ms: pass2, before: m1, after, afterLufs: lufs, videoCopy: copyV, args: args.join(" "),
    ok: copyV, error: copyV ? undefined : "映像のストリームコピーを確認できない",
    summary: `前${m1.input_i} → 後${after.input_i} LUFS（2パス: ${pass1}+${pass2}ms）` };
});

// ---------- d. ZIP展開 ----------
let zipCache = null;
$("btnD").onclick = () => series("d", $("btnD"), $("stD"), async () => {
  if (zipCache?.src === "server") return;
  const t0 = performance.now();
  zipCache = { src: "server", bytes: await fetchBytes("media/handoff.zip") };
  zipCache.downloadMs = Math.round(performance.now() - t0);
  $("stD").textContent += `\n（準備）ZIP取得 ${zipCache.bytes.length} bytes / ${zipCache.downloadMs} ms（計測外）`;
}, () => unzipRun());
$("zipFile").onchange = async (ev) => {
  const f = ev.target.files[0]; if (!f) return;
  zipCache = { src: "file:" + f.name, bytes: new Uint8Array(await f.arrayBuffer()) };
  series("d", $("btnD"), $("stD"), async () => {}, () => unzipRun());
};
async function unzipRun() {
  const t0 = performance.now();
  const files = unzipSync(zipCache.bytes);
  const ms = Math.round(performance.now() - t0);
  const list = Object.entries(files).filter(([k]) => !k.endsWith("/")).map(([k, v]) => ({ name: k, bytes: v.length }));
  const expected = 21;
  const total = list.reduce((t, x) => t + x.bytes, 0);
  return { ms, ok: list.length === expected, source: zipCache.src, zipBytes: zipCache.bytes.length, downloadMs: zipCache.downloadMs ?? null,
    fileCount: list.length, expectedCount: expected, unzippedBytes: total, files: list,
    summary: `ZIP ${zipCache.bytes.length} bytes → ${list.length}/${expected} files, ${total} bytes` };
}

// ---------- e. トリム（フレーム境界への吸着） ----------
$("btnE").onclick = () => series("e", $("btnE"), $("stE"), async () => {
  await ensureFile("seg01.mp4", "media/seg01.mp4");
}, async () => {
  await del("out_e.mp4");
  const want = TRIM.outFrame - TRIM.inFrame;
  // 映像はフレーム番号で切る。音声は同じフレーム番号から秒を導出（ミリ秒指定は使わない）
  const aIn = TRIM.inFrame / TRIM.fps, aOut = TRIM.outFrame / TRIM.fps;
  const fc = `[0:v]trim=start_frame=${TRIM.inFrame}:end_frame=${TRIM.outFrame},setpts=PTS-STARTPTS,format=yuv420p[v];[0:a]atrim=start=${aIn}:end=${aOut},asetpts=PTS-STARTPTS[a]`;
  const args = ["-i", "seg01.mp4", "-filter_complex", fc, "-map", "[v]", "-map", "[a]", ...ENC_V,
    "-c:a", "aac", "-profile:a", "aac_low", "-b:a", "128k", "-ar", "48000", "-ac", "2", "-movflags", "+faststart", "out_e.mp4"];
  const t0 = performance.now();
  await run(args);
  const ms = Math.round(performance.now() - t0);
  const data = await ff.readFile("out_e.mp4");
  const p = mp4info(data);
  const v = p.tracks.find(t => t.type === "video"), a = p.tracks.find(t => t.type === "audio");
  const wantMs = want / TRIM.fps * 1000;
  return { ms, args: args.join(" "), trim: TRIM, outBytes: data.length, probe: p,
    frames: v.sampleCount, wantFrames: want, frameDiff: v.sampleCount - want,
    videoDurationMs: +v.durationMs.toFixed(3), videoDurationDiffMs: +(v.durationMs - wantMs).toFixed(3),
    audioDurationMs: +((a.editDurationMs ?? a.durationMs)).toFixed(3), videoCfr: v.cfr, videoFps: v.fps,
    summary: `出力${v.sampleCount}f（指定${want}f, 差${v.sampleCount - want}）映像尺${v.durationMs.toFixed(1)}ms（差${(v.durationMs - wantMs).toFixed(1)}ms） ${profileName(v.profileIdc)} L${v.levelIdc} CFR=${v.cfr}` };
});

// ---------- f. 音声連結方式（f-1）と混在連結（f-2）：返答書 2026-12-05 ----------
const SR = 48000;
const LN = "loudnorm=I=-16:TP=-1.5:LRA=11";
const SIL_THR = Math.round(32768 * Math.pow(10, -50 / 20)); // -50 dBFS
async function loudMeasureArgs(inputs, filter) {
  const start = logBuf.length;
  await run([...inputs, "-filter_complex", `${filter}${LN}:print_format=json[aout]`, "-map", "[aout]", "-f", "null", "-"]);
  const lines = logBuf.slice(start);
  const i0 = lines.findIndex(l => l.trim() === "{");
  const i1 = lines.findIndex((l, i) => i > i0 && l.trim() === "}");
  if (i0 < 0 || i1 < 0) throw new Error("loudnorm JSONを取得できない");
  return JSON.parse(lines.slice(i0, i1 + 1).join("\n"));
}
const lnApply = (m) => `${LN}:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true:print_format=summary`;
// 修正方式の音声グラフ：各セグメントをデコードし、edit list適用後の先頭から正確な尺（サンプル数）で切って連結
function fixedAudioGraph(files, durMs, firstIdx) {
  let g = "", cat = "";
  files.forEach((f, i) => {
    const n = Math.round(durMs[i] * SR / 1000);
    g += `[${firstIdx + i}:a]atrim=start_sample=0:end_sample=${n},asetpts=PTS-STARTPTS[s${i}];`;
    cat += `[s${i}]`;
  });
  return `${g}${cat}concat=n=${files.length}:v=0:a=1[acat];[acat]`;
}
// 現行方式：映像・音声とも stream copy で連結 → loudnorm（2パス）で音声のみ再エンコード
async function pipelineCurrent(listName, out) {
  const tmp = out + ".cat.mp4";
  await del(tmp); await del(out);
  const t0 = performance.now();
  await run(["-f", "concat", "-safe", "0", "-i", listName, "-map", "0", "-c", "copy", "-movflags", "+faststart", tmp]);
  const t1 = performance.now();
  const m1 = await loudMeasureArgs(["-i", tmp], "[0:a]");
  const t2 = performance.now();
  await run(["-i", tmp, "-map", "0:v", "-map", "0:a", "-c:v", "copy", "-af", lnApply(m1),
    "-c:a", "aac", "-b:a", "128k", "-ar", "48000", "-ac", "2", "-movflags", "+faststart", out]);
  const t3 = performance.now();
  await del(tmp);
  return { method: "現行方式（映像・音声stream copy連結 → loudnorm 2パス）", ms: Math.round(t3 - t0),
    breakdown: { concatMs: Math.round(t1 - t0), loudnormPass1Ms: Math.round(t2 - t1), loudnormPass2EncodeMs: Math.round(t3 - t2) }, before: m1 };
}
// 修正方式：映像はconcat demuxerでstream copy、音声は正確な尺に切って連結し、loudnormと同一の1回の再エンコード
// 開始ずれの補正：映像だけを取り出すffconcatリスト（stream＋exact_stream_id 1）を使う。
// 通常のリストでは音声のpriming（-21.33ms）がconcat入力の開始時刻になり、映像先頭に21msの空きができる。
// ※-copyts等のグローバルオプションはffmpeg.wasmでは次のexecに残留する（PC上で確認）ため使わない。
async function writeList(name, files, videoOnly) {
  const body = videoOnly ? ["ffconcat version 1.0", "stream", "exact_stream_id 1", ...files.map(f => `file '${f}'`)] : files.map(f => `file '${f}'`);
  await ff.writeFile(name, new TextEncoder().encode(body.join("\n") + "\n"));
}
async function pipelineFixed(listName, files, durMs, out, { corrected = true } = {}) {
  await writeList(listName, files, corrected);
  await del(out);
  const segIn = files.flatMap(f => ["-i", f]);
  const t0 = performance.now();
  const m1 = await loudMeasureArgs(segIn, fixedAudioGraph(files, durMs, 0));
  const t1 = performance.now();
  const args = ["-f", "concat", "-safe", "0", "-i", listName, ...segIn,
    "-filter_complex", `${fixedAudioGraph(files, durMs, 1)}${lnApply(m1)}[aout]`,
    "-map", "0:v", "-map", "[aout]", "-c:v", "copy", "-c:a", "aac", "-b:a", "128k", "-ar", "48000", "-ac", "2", "-movflags", "+faststart", out];
  await run(args);
  const t2 = performance.now();
  return { method: `修正方式（映像stream copy＋音声を各${durMs[0]}msに切って連結→loudnormと同一の1回の再エンコード）${corrected ? "／開始ずれ補正：映像のみのffconcatリスト（exact_stream_id 1）" : "／補正なし（通常のconcatリスト）"}`,
    ms: Math.round(t2 - t0), breakdown: { loudnormPass1Ms: Math.round(t1 - t0), concatAndEncodeMs: Math.round(t2 - t1) }, before: m1, args: args.join(" ") };
}
// 出力の検査（計測外）：デコード後の音声実長、映像尺、開始位置、LUFS、境界の無音（サンプル単位）
async function inspectOutput(out, nBoundaries, segMs) {
  const data = await ff.readFile(out);
  const p = mp4info(data);
  const v = p.tracks.find(t => t.type === "video"), a = p.tracks.find(t => t.type === "audio");
  const lead = (t) => t.edits.filter(e => e.mediaTime === -1).reduce((s, e) => s + e.segDur, 0) / p.movie.timescale * 1000;
  await del("pcm.raw");
  await run(["-i", out, "-map", "0:a", "-ac", "1", "-ar", String(SR), "-f", "s16le", "pcm.raw"]);
  const raw = await ff.readFile("pcm.raw"); await del("pcm.raw");
  const pcm = new Int16Array(raw.buffer, raw.byteOffset, Math.floor(raw.byteLength / 2));
  const audioDecodedMs = pcm.length / SR * 1000;
  const after = await loudMeasureArgs(["-i", out], "[0:a]");
  const boundaries = [];
  for (let k = 1; k <= nBoundaries; k++) {
    const nominal = Math.round(k * segMs * SR / 1000);
    // 現行方式ではデコード後の位置が境界ごとに後ろへずれるため、探索窓を後方に広げる（1境界あたり最大40ms）
    const lo = Math.max(0, nominal - 4800), hi = Math.min(pcm.length, nominal + 4800 + k * 1920);
    let best = 0, bestStart = -1, run0 = 0, st = 0;
    for (let i = lo; i < hi; i++) {
      if (Math.abs(pcm[i]) <= SIL_THR) { if (run0 === 0) st = i; run0++; if (run0 > best) { best = run0; bestStart = st; } }
      else run0 = 0;
    }
    boundaries.push({ boundary: `${k}-${k + 1}`, nominalSample: nominal, searchFrom: lo, searchTo: hi,
      startSample: best ? bestStart : null, endSample: best ? bestStart + best : null, samples: best, ms: +(best / SR * 1000).toFixed(3),
      offsetFromNominalMs: best ? +((bestStart - nominal) / SR * 1000).toFixed(2) : null });
  }
  return { outBytes: data.length, probe: p, videoMs: v.durationMs, videoFrames: v.sampleCount, audioDecodedMs: +audioDecodedMs.toFixed(3),
    audioMinusVideoMs: +(audioDecodedMs - v.durationMs).toFixed(3), audioTrackEditMs: a.editDurationMs ?? a.durationMs,
    startOffset: { videoLeadingEmptyMs: lead(v), audioLeadingEmptyMs: lead(a), diffMs: lead(v) - lead(a) },
    afterLufs: Number(after.input_i), after, silenceThresholdDbfs: -50, silenceThresholdAbs: SIL_THR, boundarySilence: boundaries, data };
}
const segFiles = async () => (await segManifest).segments.map(s => s.file);
const segDur = async () => (await segManifest).segments.map(s => s.videoDurationMs);
let f1FixedPassed = { Safari: null, PWA: null };

$("btnF1").onclick = async () => {
  const btn = $("btnF1"), st = $("stF1");
  btn.disabled = true; $("busy").textContent = "実行中：f-1";
  st.textContent = `${MODE} で現行方式と修正方式を交互に各${RUNS}回`;
  try {
    await prepB();
    // 補正なしの開始ずれを1回だけ記録（計測外・参考）
    const files = await segFiles(), dur = await segDur();
    const ref = await pipelineFixed("list_f1_nocorr.txt", files, dur, "out_f1_nocorr.mp4", { corrected: false });
    const refData = mp4info(await ff.readFile("out_f1_nocorr.mp4"));
    const rv = refData.tracks.find(t => t.type === "video");
    const refLead = rv.edits.filter(e => e.mediaTime === -1).reduce((s, e) => s + e.segDur, 0) / refData.movie.timescale * 1000;
    await del("out_f1_nocorr.mp4");
    db.notes = db.notes || {}; db.notes[`f1_nocorr|${MODE}`] = { videoLeadingEmptyMs: refLead, args: ref.args }; saveDb();
    st.textContent += `\n（参考・計測外）補正なしの修正方式：映像先頭の空き ${refLead} ms`;
  } catch (e) { st.textContent += "\n準備失敗: " + fmtErr(e); btn.disabled = false; $("busy").textContent = ""; return; }
  const files = await segFiles(), dur = await segDur();
  const fixedRecs = [];
  for (let n = 1; n <= RUNS; n++) {
    await measured("f1cur", n, st, async () => {
      const r = await pipelineCurrent("list.txt", "out_f1_cur.mp4");
      const ins = await inspectOutput("out_f1_cur.mp4", files.length - 1, dur[0]);
      delete ins.data; await del("out_f1_cur.mp4");
      return { ...r, ...ins, summary: `[現行] ${r.ms}ms 音声実長${ins.audioDecodedMs}ms−映像${ins.videoMs}ms=${ins.audioMinusVideoMs}ms 開始ずれ${ins.startOffset.diffMs}ms ${ins.afterLufs}LUFS` };
    });
    const rec = await measured("f1fix", n, st, async () => {
      const r = await pipelineFixed("list_f1_fix.txt", files, dur, "out_f1_fix.mp4");
      const ins = await inspectOutput("out_f1_fix.mp4", files.length - 1, dur[0]);
      delete ins.data; await del("out_f1_fix.mp4");
      const pass = Math.abs(ins.audioMinusVideoMs) <= 1000 / 30 && Math.abs(ins.startOffset.diffMs) < 1 && Math.abs(ins.afterLufs + 16) <= 1 && r.ms <= 60000;
      return { ...r, ...ins, criteriaPass: pass, summary: `[修正] ${r.ms}ms 音声実長${ins.audioDecodedMs}ms−映像${ins.videoMs}ms=${ins.audioMinusVideoMs}ms 開始ずれ${ins.startOffset.diffMs}ms ${ins.afterLufs}LUFS 基準${pass ? "内" : "外"}` };
    });
    fixedRecs.push(rec);
  }
  f1FixedPassed[MODE] = fixedRecs.every(r => r.ok && r.criteriaPass);
  st.textContent += `\n修正方式の基準判定（${MODE}）：${f1FixedPassed[MODE] ? "満たす" : "満たさない"}`;
  $("busy").textContent = ""; btn.disabled = false;
};

// f-2：ネイティブ生成（奇数カット）と wasm 再レンダリング（偶数カット、測定aと同じ方法）を交互に連結
let mixedReady = false;
$("btnF2").onclick = () => series("f2", $("btnF2"), $("stF2"), async () => {
  await prepB();
  await ensureFile("ipam.ttf", "fonts/ipam.ttf");
  await ff.writeFile("telop.txt", new TextEncoder().encode(TELOP));
  const m = await segManifest;
  if (!mixedReady) {
    for (let i = 2; i <= m.segments.length; i += 2) {
      const src = m.segments[i - 1].file, dst = `w${String(i).padStart(2, "0")}.mp4`;
      $("stF2").textContent += `\n（準備・計測外）${src} を測定aの方法で再レンダリング → ${dst}`;
      await run(["-i", src, "-filter_complex", FILTER_A, "-map", "[v]", "-map", "0:a", ...ENC_V, "-c:a", "copy", "-movflags", "+faststart", dst]);
    }
    mixedReady = true;
  }
  const mixed = m.segments.map((s, i) => (i % 2 === 1) ? `w${String(i + 1).padStart(2, "0")}.mp4` : s.file);
  // 各ファイルのパラメータを記録（計測外）
  db.notes = db.notes || {};
  const params = [];
  for (const f of mixed) { const t = mp4info(await ff.readFile(f)).tracks.find(x => x.type === "video"); params.push({ file: f, w: t.width, h: t.height, profile: t.profileIdc, level: t.levelIdc, fps: t.fps, cfr: t.cfr, frames: t.sampleCount, timescale: t.timescale }); }
  db.notes[`f2_params|${MODE}`] = params; saveDb();
}, async () => {
  const m = await segManifest;
  const mixed = m.segments.map((s, i) => (i % 2 === 1) ? `w${String(i + 1).padStart(2, "0")}.mp4` : s.file);
  const dur = m.segments.map(s => s.videoDurationMs);
  const fx = db.runs.filter(x => x.item === "f1fix" && x.mode === MODE).slice(-RUNS);
  const useFixed = fx.length < RUNS ? true : fx.every(x => x.ok && x.criteriaPass);
  const start = logBuf.length;
  let r;
  if (useFixed) r = await pipelineFixed("list_mixed_v.txt", mixed, dur, "out_f2.mp4");
  else { await writeList("list_mixed.txt", mixed, false); r = await pipelineCurrent("list_mixed.txt", "out_f2.mp4"); }
  const pipeLog = logBuf.slice(start);
  const ins = await inspectOutput("out_f2.mp4", mixed.length - 1, dur[0]);
  // 検証用デコード（計測外）：映像を全フレームデコードし、SPS/PPS不一致などのエラーがログに出るかを見る
  const ds = logBuf.length;
  await run(["-i", "out_f2.mp4", "-map", "0:v", "-f", "null", "-"]);
  const decLog = logBuf.slice(ds);
  const WARN = /(error|warn|invalid|corrupt|non[- ]?monoton|sps|pps|mismatch|conceal|decode_slice|missing|unsupported|discard|changed)/i;
  const warnings = { pipeline: pipeLog.filter(l => WARN.test(l)), verifyDecode: decLog.filter(l => WARN.test(l)) };
  showVideo($("vF2"), ins.data); delete ins.data; $("chkF2").hidden = false; $("mixNote").hidden = false;
  const framesOk = ins.videoFrames === 1800;
  return { ...r, ...ins, layout: mixed, audioMethodUsed: useFixed ? "修正方式" : "現行方式（f-1の修正方式が基準外のため）",
    framesOk, warnings, ok: framesOk,
    error: framesOk ? undefined : `総フレーム数が1800と不一致（${ins.videoFrames}）`,
    summary: `${r.ms}ms ${ins.videoFrames}f 音声−映像=${ins.audioMinusVideoMs}ms 開始ずれ${ins.startOffset.diffMs}ms 警告(連結/検証デコード)=${warnings.pipeline.length}/${warnings.verifyDecode.length}件` };
});

// ---------- 目視チェック ----------
for (const [name, key, note] of [["glyph", "a", "glyphNote"], ["seam", "b", "seamNote"], ["mix", "f2", "mixNote"]]) {
  const k = `${key}|${MODE}`;
  const saved = db.checks[k];
  if (saved) { const r = document.querySelector(`input[name=${name}][value="${saved.value}"]`); if (r) r.checked = true; $(note).value = saved.note ?? ""; }
  const upd = () => { const v = document.querySelector(`input[name=${name}]:checked`)?.value ?? null; db.checks[k] = { value: v, note: $(note).value }; saveDb(); renderSummary(); };
  document.querySelectorAll(`input[name=${name}]`).forEach(r => r.addEventListener("change", upd));
  $(note).addEventListener("input", upd);
}
function showVideo(el, data) {
  if (el.src) URL.revokeObjectURL(el.src);
  el.src = URL.createObjectURL(new Blob([data], { type: "video/mp4" }));
  el.hidden = false;
}

// ---------- 集計 ----------
const median = (a) => { const s = [...a].sort((x, y) => x - y); const n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
function stats(item, mode) {
  const rs = db.runs.filter(r => r.item === item && r.mode === mode);
  const ms = rs.filter(r => r.ok && r.ms != null).map(r => r.ms);
  const fails = rs.filter(r => !r.ok).length;
  return { n: rs.length, fails, median: median(ms), max: ms.length ? Math.max(...ms) : null, rs };
}
function judge(item, s) {
  if (s.n < RUNS) return `未完（${s.n}/${RUNS}回）`;
  if (s.fails) return `不合格（失敗${s.fails}回）`;
  const last = s.rs.slice(-RUNS);
  if (item === "a") return s.max <= LIMIT.a ? "目安内" : "目安超過";
  if (item === "b") {
    const errOk = last.every(r => Math.abs(r.durationError?.video?.ms ?? 1e9) <= 1000 / 30);
    return (s.max <= LIMIT.b && errOk) ? "目安内" : `目安超過（時間${s.max <= LIMIT.b ? "OK" : "NG"}／尺誤差${errOk ? "OK" : "NG"}）`;
  }
  if (item === "e") {
    const fr = last.every(r => r.frameDiff === 0);
    return (s.max <= LIMIT.e && fr) ? "目安内" : `目安超過（時間${s.max <= LIMIT.e ? "OK" : "NG"}／フレーム数${fr ? "OK" : "NG"}）`;
  }
  if (item === "c") return last.every(r => Math.abs(r.afterLufs + 16) <= 1) ? "目安内" : "目安超過（LUFS）";
  if (item === "f1cur") return "記録のみ（比較用）";
  if (item === "f1fix") {
    const bad = [];
    if (s.max > 60000) bad.push("時間");
    if (!last.every(r => Math.abs(r.audioMinusVideoMs) <= 1000 / 30)) bad.push("音声実長差");
    if (!last.every(r => Math.abs(r.startOffset?.diffMs ?? 1e9) < 1)) bad.push("開始ずれ");
    if (!last.every(r => Math.abs(r.afterLufs + 16) <= 1)) bad.push("LUFS");
    return bad.length ? `基準外（${bad.join("・")}）` : "目安内";
  }
  if (item === "f2") {
    const bad = [];
    if (!last.every(r => r.framesOk)) bad.push("フレーム数");
    if (!last.every(r => Math.abs(r.audioMinusVideoMs) <= 1000 / 30)) bad.push("音声実長差（目安）");
    const w = last.reduce((t, r) => t + r.warnings.pipeline.length + r.warnings.verifyDecode.length, 0);
    return (bad.length ? `基準外（${bad.join("・")}）` : "目安内") + (w ? `／警告${w}件あり` : "");
  }
  if (item === "d") return last.every(r => r.ok) ? "目安内" : "不合格（ファイル数）";
}
function renderSummary() {
  const rows = [];
  for (const item of ["a", "b", "c", "d", "e", "f1cur", "f1fix", "f2"]) for (const mode of ["Safari", "PWA"]) {
    const s = stats(item, mode); if (!s.n) continue;
    const chk = ["a", "b", "f2"].includes(item) ? db.checks[`${item}|${mode}`] : null;
    rows.push(`<tr><td>${item}</td><td>${mode}</td><td>${s.n}</td><td>${s.median ?? "-"}</td><td>${s.max ?? "-"}</td><td class="${/目安内/.test(judge(item, s)) ? "ok" : "ng"}">${judge(item, s)}</td><td>${chk ? (item === "a" ? "欠字:" : item === "b" ? "境界乱れ:" : "混在の乱れ:") + (chk.value ?? "未") : ""}</td></tr>`);
  }
  const loads = db.loads.map(l => `${l.mode}:${l.ms ?? "失敗"}ms`).join(" / ");
  $("summary").innerHTML = `<table><tr><th>項目</th><th>形態</th><th>回数</th><th>中央値ms</th><th>最大ms</th><th>目安判定</th><th>目視</th></tr>${rows.join("")}</table><div style="font-size:12px;margin-top:4px">wasm読み込み: ${loads || "-"}<br>※中央値・最大値は成功回のみ。失敗回がある項目は「不合格」と表示。判定は最大値で行う。SafariとPWAは保存領域が別のため、それぞれで結果JSONを保存してください。</div>`;
}
renderSummary();

// ---------- 書き出し ----------
function exportJson() {
  return JSON.stringify({ exportedAt: new Date().toISOString(), mode: MODE, userAgent: navigator.userAgent,
    hardwareConcurrency: navigator.hardwareConcurrency ?? null, deviceMemory: navigator.deviceMemory ?? null,
    pageUrl: location.href, manual: { iosVersion: $("iosVer").value, network: $("net").value, memo: $("memo").value },
    versions: VERSIONS, instruction: "PoC指示書 2026-12-05 更新版＋返答書 2026-12-05（測定f）", font: FONT_NAME, timebase: TIMEBASE, telopText: TELOP, encodeVideo: ENC_V.join(" "), filterA: FILTER_A,
    db }, null, 1);
}
const fname = () => `poc_result_${MODE}_${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.json`;
const exSt = (t) => { $("exportSt").hidden = false; $("exportSt").textContent = t; };
$("btnCopy").onclick = async () => {
  try { await navigator.clipboard.writeText(exportJson()); exSt("コピーしました（" + exportJson().length + "文字）"); }
  catch (e) { exSt("コピー失敗: " + e.message); }
};
$("btnShare").onclick = async () => {
  const file = new File([exportJson()], fname(), { type: "application/json" });
  try { await navigator.share({ files: [file], title: "PoC結果" }); exSt("共有シートを開きました"); }
  catch (e) { exSt("共有失敗: " + e.message + "（ダウンロードかコピーを使ってください）"); }
};
$("btnDl").onclick = () => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([exportJson()], { type: "application/json" }));
  a.download = fname(); document.body.appendChild(a); a.click(); a.remove();
  exSt("ダウンロードを開始しました: " + a.download);
};
$("btnClear").onclick = () => { db = { runs: [], loads: [], checks: {} }; saveDb(); renderSummary(); exSt("消去しました"); };
