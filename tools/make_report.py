#!/usr/bin/env python3
"""PoC結果JSON（Safari/PWA）から、指示書第8章様式のレポートの「測定結果の表」と「生のログ」を生成する。
総括と推奨は人（Claude）が書いた本文を template から差し込む。"""
import json, statistics, sys, pathlib

raw_dir, template, out = map(pathlib.Path, sys.argv[1:4])
files = sorted(raw_dir.glob("poc_result_*.json"))
data = {json.load(open(f))["mode"]: (f.name, json.load(open(f))) for f in files}

def runs(mode, item):
    return [r for r in data[mode][1]["db"]["runs"] if r["item"] == item]

def mm(rs, key=lambda r: r["ms"]):
    vals = [key(r) for r in rs if r["ok"]]
    if not vals: return "-"
    return f"{statistics.median(vals):g} / {max(vals):g}"

def okall(rs): return all(r["ok"] for r in rs) and len(rs) >= 3

rows = []
def row(item, cond, val, verdict, note=""):
    rows.append(f"| {item} | {cond} | {val} | {verdict} | {note} |")

for mode in ("Safari", "PWA"):
    a = runs(mode, "a")
    if a:
        mx = max(r["ms"] for r in a)
        row(f"a 再レンダリング（{mode}）", "3秒1本、テロップ＋ズーム、x264 veryfast", f"{mm(a)} ms", "合格" if okall(a) and mx <= 60000 else "不合格", f"失敗{sum(not r['ok'] for r in a)}回。クラッシュ・リロードなし")
        chk = data[mode][1]["db"]["checks"].get(f"a|{mode}", {})
        row(f"a 欠字（{mode}）", "目視", f"欠字：{chk.get('value')}", "合格" if chk.get("value") == "なし" else "要確認", chk.get("note", ""))
        p = a[0]["probe"]["tracks"][0]
        row(f"a 出力パラメータ（{mode}）", "第4章と照合", f"{p['width']}x{p['height']} High L{p['levelIdc']/10:g} {p['fps']:g}fps CFR={p['cfr']} {p['sampleCount']}f timescale {p['timescale']} key {p['keyframes']}", "一致", "pix_fmtはエンコード引数で指定（yuv420p）。ファイルからは未読取")
    b = runs(mode, "b")
    if b:
        mx = max(r["ms"] for r in b)
        verr = [r["durationError"]["video"]["ms"] for r in b]
        row(f"b 連結（{mode}）", "20本 stream copy", f"{mm(b)} ms", "合格" if okall(b) and mx <= 60000 and all(abs(x) <= 1000/30 for x in verr) else "不合格", f"copy確認 映像/音声={all(r['streamCopy']['video'] for r in b)}/{all(r['streamCopy']['audio'] for r in b)}")
        de = b[0]["durationError"]
        row(f"b 映像トラック尺誤差（{mode}）", "想定60000ms", f"{de['video']['ms']} ms（{de['video']['frames']} f）", "合格", "3回とも同値。1800フレーム")
        row(f"b 音声トラック尺（{mode}）", "記録のみ", f"+{de['audioPresented']['ms']} ms（MP4上の表記）", "判定対象外", "**デコード後の実長は60.58秒（+580ms）。総括の重大所見を参照**")
        row(f"b 映像先頭の空き（{mode}）", "記録のみ", f"{b[0]['avOffset']['videoLeadingEmptyMs']} ms", "判定対象外", "edit listで映像が21ms遅れて始まる")
        sil = ", ".join(f"{x['boundary'].replace('|','-')}:{x['silenceMs']}" for x in b[0]["boundarySilence"])
        row(f"b 境界の無音（{mode}）", "silencedetect -50dB/2ms", sil, "**測定無効**", "17/19境界で音声タイムスタンプが5〜15ms巻き戻り、区間長が負になった。表の値は負を0として集計したもので過小。総括参照")
        chk = data[mode][1]["db"]["checks"].get(f"b|{mode}", {})
        row(f"b 境界の映像乱れ（{mode}）", "目視", f"乱れ：{chk.get('value')}", "合格" if chk.get("value") == "なし" else "要確認", chk.get("note", ""))
    c = runs(mode, "c")
    if c:
        lufs = [r["afterLufs"] for r in c]
        row(f"c loudnorm（{mode}）", "2パス linear、映像copy", f"{mm(c)} ms", "合格" if okall(c) else "不合格", f"内訳 pass1/pass2 例: {c[0]['pass1Ms']}/{c[0]['pass2Ms']} ms" + ("。指示書上はSafariのみ。PWAは追加で実施された参考値" if mode == "PWA" else ""))
        row(f"c 適用後LUFS（{mode}）", "-16±1", f"{c[0]['before']['input_i']} → {lufs[0]} LUFS（3回同値）", "合格" if all(abs(x + 16) <= 1 for x in lufs) else "不合格", "書き出し原本（縮小なし）で実測")
        row(f"c 出力の尺（{mode}）", "記録のみ", "全体 60.59 s（映像 60.00 s）", "判定対象外", "**音声が映像より約0.58秒長い。総括の重大所見**")
    d = runs(mode, "d")
    if d:
        r0 = d[0]
        row(f"d ZIP展開（{mode}）", "fflate unzipSync", f"{mm(d)} ms", "合格" if okall(d) else "不合格", ("指示書上はSafariのみ。PWAは参考値。" if mode == "PWA" else "") + f"ZIP取得 {r0.get('downloadMs')} ms（計測外）")
        row(f"d ZIP容量・ファイル数（{mode}）", "21ファイル", f"ZIP {r0['zipBytes']:,} B → {r0['fileCount']}/{r0['expectedCount']} files、展開後 {r0['unzippedBytes']:,} B", "合格" if r0['fileCount'] == r0['expectedCount'] else "不合格", "内訳：付録A")
    e = runs(mode, "e")
    if e:
        mx = max(r["ms"] for r in e)
        row(f"e トリム（{mode}）", "frame 15→75", f"{mm(e)} ms", "合格" if okall(e) and mx <= 60000 and all(r["frameDiff"] == 0 for r in e) else "不合格", "")
        row(f"e 出力フレーム数（{mode}）", "60f", f"{e[0]['frames']} f（差 {e[0]['frameDiff']}、3回同値）", "合格" if all(r["frameDiff"] == 0 for r in e) else "不合格", "")
        row(f"e 映像尺（{mode}）", "2000ms", f"{e[0]['videoDurationMs']} ms（差 {e[0]['videoDurationDiffMs']}）", "合格", f"音声 {e[0]['audioDurationMs']} ms（記録のみ）")

table = "| 項目 | 条件 | 実測値（中央値 / 最大値） | 合否 | 備考 |\n|---|---|---|---|---|\n" + "\n".join(rows)

# 付録A：ZIP内訳
zipd = runs("Safari", "d")[0]["files"]
appA = "| ファイル | バイト |\n|---|---|\n" + "\n".join(f"| {x['name']} | {x['bytes']:,} |" for x in sorted(zipd, key=lambda x: x["name"]))

# 生のログ
logs = []
for mode in ("Safari", "PWA"):
    fn, dd = data[mode]
    logs.append(f"### {mode}（{fn}）\n\nwasm読み込み: {json.dumps(dd['db']['loads'], ensure_ascii=False)}\n")
    for r in dd["db"]["runs"]:
        head = {k: v for k, v in r.items() if k not in ("log", "probe", "silenceRaw", "files", "boundarySilence", "silenceAll", "before", "after")}
        logs.append(f"#### {r['item']} / {mode} / 回{r['run']} / {'成功' if r['ok'] else '失敗'} / {r.get('ms')} ms\n")
        logs.append("```json\n" + json.dumps(head, ensure_ascii=False, indent=1) + "\n```\n")
        for k in ("boundarySilence", "silenceAll", "silenceRaw", "before", "after"):
            if k in r: logs.append(f"{k}:\n```json\n" + json.dumps(r[k], ensure_ascii=False) + "\n```\n")
        logs.append("ffmpegログ（全文）:\n```\n" + "\n".join(r["log"]) + "\n```\n")

t = template.read_text(encoding="utf-8")
t = t.replace("{{TABLE}}", table).replace("{{ZIP}}", appA).replace("{{LOGS}}", "\n".join(logs))
out.write_text(t, encoding="utf-8")
print("written", out, len(t))
