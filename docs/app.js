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
    for (const b of ["btnA", "btnB", "btnC", "btnE"]) $(b).disabled = false;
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

// ---------- 目視チェック ----------
for (const [name, key, note] of [["glyph", "a", "glyphNote"], ["seam", "b", "seamNote"]]) {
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
  if (item === "d") return last.every(r => r.ok) ? "目安内" : "不合格（ファイル数）";
}
function renderSummary() {
  const rows = [];
  for (const item of ["a", "b", "c", "d", "e"]) for (const mode of ["Safari", "PWA"]) {
    const s = stats(item, mode); if (!s.n) continue;
    const chk = item === "a" ? db.checks[`a|${mode}`] : item === "b" ? db.checks[`b|${mode}`] : null;
    rows.push(`<tr><td>${item}</td><td>${mode}</td><td>${s.n}</td><td>${s.median ?? "-"}</td><td>${s.max ?? "-"}</td><td class="${/目安内/.test(judge(item, s)) ? "ok" : "ng"}">${judge(item, s)}</td><td>${chk ? (item === "a" ? "欠字:" : "境界乱れ:") + (chk.value ?? "未") : ""}</td></tr>`);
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
    versions: VERSIONS, instruction: "PoC指示書 2026-12-05 更新版（測定e追加・b判定は映像トラック）", font: FONT_NAME, timebase: TIMEBASE, telopText: TELOP, encodeVideo: ENC_V.join(" "), filterA: FILTER_A,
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
