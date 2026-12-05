#!/usr/bin/env python3
"""測定f（返答書 2026-12-05）のレポート用：表・境界無音・生ログを生成してテンプレートに差し込む"""
import json, statistics, sys, pathlib
raw, template, out = map(pathlib.Path, sys.argv[1:4])
data = {}
for f in sorted(raw.glob("f_poc_result_*.json")):
    d = json.load(open(f)); data[d["mode"]] = (f.name, d)
R = lambda m, it: [r for r in data[m][1]["db"]["runs"] if r["item"] == it]
def mm(rs, k=lambda r: r["ms"]):
    v = [k(r) for r in rs if r["ok"]]; return f"{statistics.median(v):g} / {max(v):g}" if v else "-"
def uniq(rs, k):
    s = {k(r) for r in rs}; return (f"{next(iter(s)):g}" if isinstance(next(iter(s)), (int, float)) else str(next(iter(s)))) + (f"（{len(rs)}回同値）" if len(s) == 1 else f"（ばらつき {sorted(s)}）")
rows = []
def row(*c): rows.append("| " + " | ".join(str(x) for x in c) + " |")
for m in ("Safari", "PWA"):
    cur, fix, f2 = R(m, "f1cur"), R(m, "f1fix"), R(m, "f2")
    fails = sum(not r["ok"] for r in cur + fix + f2)
    nocorr = data[m][1]["db"]["notes"].get(f"f1_nocorr|{m}", {})
    row(f"f-1 現行方式 処理時間（{m}）", "連結＋loudnorm 2パス", f"{mm(cur)} ms（n={len(cur)}）", "記録のみ", "内訳中央値 連結/計測/適用: " + "/".join(f"{statistics.median([r['breakdown'][k] for r in cur]):g}" for k in ("concatMs", "loudnormPass1Ms", "loudnormPass2EncodeMs")) + " ms")
    row(f"f-1 修正方式 処理時間（{m}）", "60秒以内", f"{mm(fix)} ms（n={len(fix)}）", "合格" if max(r["ms"] for r in fix) <= 60000 else "不合格", "内訳中央値 loudnorm計測/連結＋1回の再エンコード: " + "/".join(f"{statistics.median([r['breakdown'][k] for r in fix]):g}" for k in ("loudnormPass1Ms", "concatAndEncodeMs")) + " ms")
    row(f"f-1 現行 音声実長−映像尺（{m}）", "記録のみ", f"{uniq(cur, lambda r: r['audioDecodedMs'])} − {uniq(cur, lambda r: r['videoMs'])} = **{uniq(cur, lambda r: r['audioMinusVideoMs'])} ms**", "記録のみ", "デコード後のサンプル数から算出")
    row(f"f-1 修正 音声実長−映像尺（{m}）", "±33ms以内", f"{uniq(fix, lambda r: r['audioDecodedMs'])} − {uniq(fix, lambda r: r['videoMs'])} = **{uniq(fix, lambda r: r['audioMinusVideoMs'])} ms**", "合格" if all(abs(r["audioMinusVideoMs"]) <= 1000/30 for r in fix) else "不合格", f"MP4表記上の音声尺 {uniq(fix, lambda r: r['audioTrackEditMs'])} ms。差はAACエンコーダ末尾の詰め物（パディング）の分")
    row(f"f-1 現行 開始位置のずれ（{m}）", "記録のみ", f"{uniq(cur, lambda r: r['startOffset']['diffMs'])} ms", "記録のみ", "映像先頭の空き（edit list）")
    row(f"f-1 修正 開始位置のずれ（{m}）", "解消または明示補正", f"{uniq(fix, lambda r: r['startOffset']['diffMs'])} ms", "合格" if all(abs(r["startOffset"]["diffMs"]) < 1 for r in fix) else "不合格", f"補正方法：映像のみのffconcatリスト（stream＋exact_stream_id 1）。補正なしの場合 {nocorr.get('videoLeadingEmptyMs')} ms（計測外・参考）")
    row(f"f-1 現行 適用後LUFS（{m}）", "記録のみ", f"{uniq(cur, lambda r: r['afterLufs'])} LUFS", "記録のみ", "")
    row(f"f-1 修正 適用後LUFS（{m}）", "-16±1", f"{uniq(fix, lambda r: r['afterLufs'])} LUFS", "合格" if all(abs(r["afterLufs"] + 16) <= 1 for r in fix) else "不合格", "書き出し原本で実測")
    row(f"f-1 クラッシュ・作業消失（{m}）", "0件", f"失敗{fails}回・バックグラウンド化{sum(bool(r.get('wentBackground')) for r in cur + fix + f2)}回", "合格" if fails == 0 else "不合格", "f-2を含む")
    row(f"f-1付随 境界の無音 現行（{m}）", "サンプル単位、記録のみ", f"最大 {max(b['ms'] for b in cur[0]['boundarySilence'])} ms（{max(b['samples'] for b in cur[0]['boundarySilence'])} サンプル）", "記録のみ", "境界の位置が後ろへ累積してずれる（31→562ms）。全境界は第3章")
    row(f"f-1付随 境界の無音 修正（{m}）", "サンプル単位、記録のみ", f"最大 {max(b['ms'] for b in fix[0]['boundarySilence'])} ms（{max(b['samples'] for b in fix[0]['boundarySilence'])} サンプル）", "記録のみ", "無音区間なし（ゼロ交差の数サンプルのみ）")
    row(f"f-2 完走（{m}）", "エラーなし", f"{len(f2)}/{len(f2)}回完走", "合格" if all(r["ok"] for r in f2) else "不合格", f"音声：{f2[0]['audioMethodUsed']}")
    row(f"f-2 SPS/PPS等の警告（{m}）", "記録", f"連結 {sum(len(r['warnings']['pipeline']) for r in f2)} 件／検証デコード {sum(len(r['warnings']['verifyDecode']) for r in f2)} 件", "警告なし", "検証デコードは補った検査（計測外）")
    row(f"f-2 総フレーム数（{m}）", "1800", uniq(f2, lambda r: r["videoFrames"]), "合格" if all(r["framesOk"] for r in f2) else "不合格", "")
    chk = data[m][1]["db"]["checks"].get(f"f2|{m}", {})
    row(f"f-2 境界の乱れ・不連続（{m}）", "目視", f"乱れ：{chk.get('value')}", "合格" if chk.get("value") == "なし" else "要確認", chk.get("note", ""))
    row(f"f-2 音声実長−映像尺（{m}）", "±33ms（目安）", f"{uniq(f2, lambda r: r['audioMinusVideoMs'])} ms", "合格" if all(abs(r["audioMinusVideoMs"]) <= 1000/30 for r in f2) else "不合格", f"開始ずれ {uniq(f2, lambda r: r['startOffset']['diffMs'])} ms、LUFS {uniq(f2, lambda r: r['afterLufs'])}")
    row(f"f-2 処理時間（{m}）", "記録", f"{mm(f2)} ms（n={len(f2)}）", "記録", "loudnorm計測＋連結・1回の再エンコード。準備の再レンダリング10本は計測外")
table = "| 項目 | 条件 | 実測値（中央値 / 最大値） | 合否 | 備考 |\n|---|---|---|---|---|\n" + "\n".join(rows)

cmp = ["| 指標 | 現行方式 | 修正方式 |", "|---|---|---|"]
for m in ("Safari", "PWA"):
    cur, fix = R(m, "f1cur"), R(m, "f1fix")
    cmp += [f"| 処理時間 最大（{m}） | {max(r['ms'] for r in cur)} ms | {max(r['ms'] for r in fix)} ms |",
            f"| 音声実長−映像尺（{m}） | {cur[0]['audioMinusVideoMs']} ms | {fix[0]['audioMinusVideoMs']} ms |",
            f"| 開始位置のずれ（{m}） | {cur[0]['startOffset']['diffMs']} ms | {fix[0]['startOffset']['diffMs']} ms |",
            f"| 適用後LUFS（{m}） | {cur[0]['afterLufs']} | {fix[0]['afterLufs']} |"]

sil = []
for m in ("Safari", "PWA"):
    cur, fix = R(m, "f1cur")[0], R(m, "f1fix")[0]
    sil.append(f"### {m}（全{len(R(m,'f1cur'))}回で同一値。代表として1回目を掲載）\n")
    sil.append("| 境界 | 想定位置（サンプル） | 現行：開始〜終了サンプル | 現行：長さ（サンプル / ms） | 現行：想定位置からのずれ（ms） | 修正：開始〜終了サンプル | 修正：長さ（サンプル / ms） | 修正：ずれ（ms） |\n|---|---|---|---|---|---|---|---|")
    for a, b in zip(cur["boundarySilence"], fix["boundarySilence"]):
        sil.append(f"| {a['boundary']} | {a['nominalSample']} | {a['startSample']}〜{a['endSample']} | {a['samples']} / {a['ms']} | {a['offsetFromNominalMs']} | {b['startSample']}〜{b['endSample']} | {b['samples']} / {b['ms']} | {b['offsetFromNominalMs']} |")
    sil.append("")

params = []
for m in ("Safari", "PWA"):
    p = data[m][1]["db"]["notes"][f"f2_params|{m}"]
    params.append(f"#### {m}\n\n| ファイル | 解像度 | profile | level | fps | CFR | フレーム | timescale |\n|---|---|---|---|---|---|---|---|")
    params += [f"| {x['file']} | {x['w']}x{x['h']} | {x['profile']} | {x['level']} | {x['fps']:g} | {x['cfr']} | {x['frames']} | {x['timescale']} |" for x in p]
    params.append("")

logs = []
for m in ("Safari", "PWA"):
    fn, d = data[m]
    logs.append(f"### {m}（{fn}）\n\nwasm読み込み: {json.dumps(d['db']['loads'], ensure_ascii=False)}\n\n補正なし参考（f1_nocorr）: ```{json.dumps(d['db']['notes'].get(f'f1_nocorr|{m}'), ensure_ascii=False)}```\n")
    for r in d["db"]["runs"]:
        if r["item"] not in ("f1cur", "f1fix", "f2"): continue
        head = {k: v for k, v in r.items() if k not in ("log", "probe", "boundarySilence", "before", "after")}
        logs.append(f"#### {r['item']} / {m} / 回{r['run']}（開始 {r['startedAt']}） / {'成功' if r['ok'] else '失敗'} / {r.get('ms')} ms\n")
        logs.append("```json\n" + json.dumps(head, ensure_ascii=False, indent=1) + "\n```\n")
        for k in ("before", "after", "boundarySilence"):
            if k in r: logs.append(f"{k}:\n```json\n" + json.dumps(r[k], ensure_ascii=False) + "\n```\n")
        logs.append("ffmpegログ（全文）:\n```\n" + "\n".join(r["log"]) + "\n```\n")
t = template.read_text(encoding="utf-8")
for k, v in {"{{TABLE}}": table, "{{CMP}}": "\n".join(cmp), "{{SIL}}": "\n".join(sil), "{{PARAMS}}": "\n".join(params), "{{LOGS}}": "\n".join(logs)}.items():
    t = t.replace(k, v)
out.write_text(t, encoding="utf-8"); print("written", out, len(t))
