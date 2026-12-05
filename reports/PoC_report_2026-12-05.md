# PoC測定結果レポート：iPhone実機でのffmpeg.wasm検証

対象指示書：PoC指示書 2026-12-05 更新版（測定e追加・bの判定は映像トラックのみ）
作成：Claude（実装担当）／作成日 2026-12-05

## 1. 表紙情報

| 項目 | 値 |
|---|---|
| 実施日時 | 2026-12-05 23:11〜23:25（JST）／Safari 23:11〜23:22、PWA 23:23〜23:25 |
| 端末 | iPhone 17 Pro（本人の実機） |
| iOSバージョン | 26.6（本人の手入力。UA上の表記は凍結値「iPhone OS 18_7」、Safari Version/26.6） |
| 実行形態 | Safari と ホーム画面追加のPWA（standalone判定で自動識別） |
| 回線 | Wi-Fi（本人の手入力） |
| PoCページの配信方法 | GitHub Pages（無料）：https://48vw6g9kr6-create.github.io/reel-editor-poc/ ／リポジトリ 48vw6g9kr6-create/reel-editor-poc ブランチ claude/poc-page の /docs |
| ffmpeg.wasm | @ffmpeg/ffmpeg 0.12.15 ＋ @ffmpeg/core 0.12.10（シングルスレッド、FFmpeg 5.1.4、x264） |
| ZIP展開 | fflate 0.8.2（unzipSync） |
| 採用フォント | IPA明朝（ipam.ttf、IPAフォントライセンスv1.0） |
| timebase | 映像 1/15360（-video_track_timescale 15360）、音声 1/48000 |
| ダミー素材 | 3秒×20本（1080x1920、H.264 High@4.2、yuv420p、30fps CFR、GOP30、x264 veryfast crf20、平均約8.4Mbps）。AAC-LC 48kHz 128kbps ステレオ。トーン＋ピンクノイズ、連結全体 -18.97 LUFS |

### 指示書・仕様書v1との差異（備考）
- 音声ビットレートは指示書第4章の128kbps。仕様書v1のセグメント仕様（192kbps）とは異なる
- x264のpresetは指示書で固定されていないため veryfast に固定した（ネイティブ生成とwasm再エンコードで同一。ultrafastにするとCABACの有無が変わり、連結互換性が崩れるため）
- ffprobeは使っていない。ffmpeg.wasm 0.12.10 では ffprobe を1回呼ぶと内部で Aborted() が起き、以降のffmpegログが出なくなる（PC上で再現）。生ログ要件を守るため、フレーム数と尺はページ内のMP4解析（moov/stts/mdhd/elstの読取。PC上でffprobeと一致を確認済み）で実測した
- eの音声は、映像と同じフレーム番号から秒数を導出してatrimで切った（ミリ秒での指定はしていない。指示書にない部分の補完）
- cのloudnormは2パス（計測→linear適用）。処理時間は2パスの合計
- PWAでも c・d が実施された（指示書上はSafariのみで足りる）。参考値として記載した

### 実施条件で確認できていない点
- **バッテリー駆動の確認ができていない**。備考欄が空欄で、測定開始の約10分前（23:03）に本人が送ったスクリーンショットでは充電中の表示（38%⚡）だった。充電中に測った場合、指示書第2章の条件から外れる。処理時間には大きな余裕がある（第5章）ため、結論は変わらない見込みである（これは推測です）

## 2. 測定結果の表

| 項目 | 条件 | 実測値（中央値 / 最大値） | 合否 | 備考 |
|---|---|---|---|---|
| a 再レンダリング（Safari） | 3秒1本、テロップ＋ズーム、x264 veryfast | 9380 / 9417 ms | 合格 | 失敗0回。クラッシュ・リロードなし |
| a 欠字（Safari） | 目視 | 欠字：なし | 合格 |  |
| a 出力パラメータ（Safari） | 第4章と照合 | 1080x1920 High L4.2 30fps CFR=True 90f timescale 15360 key 3 | 一致 | pix_fmtはエンコード引数で指定（yuv420p）。ファイルからは未読取 |
| b 連結（Safari） | 20本 stream copy | 397 / 401 ms | 合格 | copy確認 映像/音声=True/True |
| b 映像トラック尺誤差（Safari） | 想定60000ms | 0 ms（0 f） | 合格 | 3回とも同値。1800フレーム |
| b 音声トラック尺（Safari） | 記録のみ | +22 ms（MP4上の表記） | 判定対象外 | **デコード後の実長は60.58秒（+580ms）。総括の重大所見を参照** |
| b 映像先頭の空き（Safari） | 記録のみ | 21 ms | 判定対象外 | edit listで映像が21ms遅れて始まる |
| b 境界の無音（Safari） | silencedetect -50dB/2ms | 1-2:0, 2-3:0, 3-4:0, 4-5:0, 5-6:0, 6-7:2.8, 7-8:0, 8-9:0, 9-10:0, 10-11:3.4, 11-12:0, 12-13:0, 13-14:0, 14-15:3.1, 15-16:4.7, 16-17:0, 17-18:0, 18-19:12, 19-20:0 | **測定無効** | 17/19境界で音声タイムスタンプが5〜15ms巻き戻り、区間長が負になった。表の値は負を0として集計したもので過小。総括参照 |
| b 境界の映像乱れ（Safari） | 目視 | 乱れ：なし | 合格 |  |
| c loudnorm（Safari） | 2パス linear、映像copy | 1909 / 1934 ms | 合格 | 内訳 pass1/pass2 例: 1163/729 ms |
| c 適用後LUFS（Safari） | -16±1 | -18.97 → -16.02 LUFS（3回同値） | 合格 | 書き出し原本（縮小なし）で実測 |
| c 出力の尺（Safari） | 記録のみ | 全体 60.59 s（映像 60.00 s） | 判定対象外 | **音声が映像より約0.58秒長い。総括の重大所見** |
| d ZIP展開（Safari） | fflate unzipSync | 164 / 181 ms | 合格 | ZIP取得 5968 ms（計測外） |
| d ZIP容量・ファイル数（Safari） | 21ファイル | ZIP 61,070,118 B → 21/21 files、展開後 61,121,689 B | 合格 | 内訳：付録A |
| e トリム（Safari） | frame 15→75 | 5651 / 5785 ms | 合格 |  |
| e 出力フレーム数（Safari） | 60f | 60 f（差 0、3回同値） | 合格 |  |
| e 映像尺（Safari） | 2000ms | 2000 ms（差 0） | 合格 | 音声 2000 ms（記録のみ） |
| a 再レンダリング（PWA） | 3秒1本、テロップ＋ズーム、x264 veryfast | 9100 / 9270 ms | 合格 | 失敗0回。クラッシュ・リロードなし |
| a 欠字（PWA） | 目視 | 欠字：なし | 合格 |  |
| a 出力パラメータ（PWA） | 第4章と照合 | 1080x1920 High L4.2 30fps CFR=True 90f timescale 15360 key 3 | 一致 | pix_fmtはエンコード引数で指定（yuv420p）。ファイルからは未読取 |
| b 連結（PWA） | 20本 stream copy | 417 / 474 ms | 合格 | copy確認 映像/音声=True/True |
| b 映像トラック尺誤差（PWA） | 想定60000ms | 0 ms（0 f） | 合格 | 3回とも同値。1800フレーム |
| b 音声トラック尺（PWA） | 記録のみ | +22 ms（MP4上の表記） | 判定対象外 | **デコード後の実長は60.58秒（+580ms）。総括の重大所見を参照** |
| b 映像先頭の空き（PWA） | 記録のみ | 21 ms | 判定対象外 | edit listで映像が21ms遅れて始まる |
| b 境界の無音（PWA） | silencedetect -50dB/2ms | 1-2:0, 2-3:0, 3-4:0, 4-5:0, 5-6:0, 6-7:2.8, 7-8:0, 8-9:0, 9-10:0, 10-11:3.4, 11-12:0, 12-13:0, 13-14:0, 14-15:3.1, 15-16:4.7, 16-17:0, 17-18:0, 18-19:12, 19-20:0 | **測定無効** | 17/19境界で音声タイムスタンプが5〜15ms巻き戻り、区間長が負になった。表の値は負を0として集計したもので過小。総括参照 |
| b 境界の映像乱れ（PWA） | 目視 | 乱れ：なし | 合格 |  |
| c loudnorm（PWA） | 2パス linear、映像copy | 1889 / 1905 ms | 合格 | 内訳 pass1/pass2 例: 1161/728 ms。指示書上はSafariのみ。PWAは追加で実施された参考値 |
| c 適用後LUFS（PWA） | -16±1 | -18.97 → -16.02 LUFS（3回同値） | 合格 | 書き出し原本（縮小なし）で実測 |
| c 出力の尺（PWA） | 記録のみ | 全体 60.59 s（映像 60.00 s） | 判定対象外 | **音声が映像より約0.58秒長い。総括の重大所見** |
| d ZIP展開（PWA） | fflate unzipSync | 168 / 180 ms | 合格 | 指示書上はSafariのみ。PWAは参考値。ZIP取得 4110 ms（計測外） |
| d ZIP容量・ファイル数（PWA） | 21ファイル | ZIP 61,070,118 B → 21/21 files、展開後 61,121,689 B | 合格 | 内訳：付録A |
| e トリム（PWA） | frame 15→75 | 5641 / 5738 ms | 合格 |  |
| e 出力フレーム数（PWA） | 60f | 60 f（差 0、3回同値） | 合格 |  |
| e 映像尺（PWA） | 2000ms | 2000 ms（差 0） | 合格 | 音声 2000 ms（記録のみ） |

全項目で、クラッシュ、リロード、バックグラウンド化は0回だった（各回の wentBackground=false、失敗回の記録なし）。

## 3. 欠字確認の結果

- テスト文（2行、いずれも常用漢字外を含む）：
  - 「蛸と鱈に檸檬を添えて」（蛸・鱈・檸・檬は常用漢字外）
  - 「𩸽と鮟鱇も焼き上げる」（𩸽はJIS第4水準・サロゲートペア、鮟・鱇は常用漢字外）
- 目視結果：Safari「欠字なし」、PWA「欠字なし」（本人による確認）
- 参考：同じ処理をPC上のChromiumで実行した出力でも、全字が明朝で描画されることをClaudeが確認した

## 4. 総括（第7章の判定基準に対して）

**結論：a〜eの全項目が第7章の目安を満たしました（SafariとPWAの両方）。ただし、判定基準の外に重大な所見が1件あります。連結した音声が映像より約0.58秒長くなっており、これを解消しない限り「本線で問題なし」とは言えません。**

### 判定基準に対する結果
| 項目 | 目安 | 実測（最大値、Safari／PWA） | 判定 |
|---|---|---|---|
| a 再レンダリング | 60秒以内 | 9.4秒／9.3秒 | 合格（約6倍の余裕） |
| b 連結 | 60秒以内・映像誤差1フレーム以内 | 0.40秒／0.47秒・誤差0フレーム | 合格 |
| c loudnorm | 完走・-16±1 LUFS | 1.9秒・-16.02 LUFS | 合格 |
| d ZIP展開 | 完走・ファイル数一致 | 0.18秒・21/21 | 合格 |
| e トリム | 60秒以内・誤差0フレーム | 5.8秒／5.7秒・60フレーム（差0） | 合格 |
| 共通 | クラッシュ・作業消失なし | 0件 | 合格 |

### 重大所見：連結後の音声が映像より約0.58秒長い
- **事実**：cでloudnormを適用した出力は、全体の尺が60.59秒で、映像は60.00秒だった。Safari・PWAの計6回すべてで同じ値である（生ログの「Duration: 00:01:00.59」「time=00:01:00.58」）
- **仕組み**：stream copyで連結したMP4では、各セグメント先頭のAAC遅延分（priming、約21ms）がタイムスタンプ上で潰され、表記上の音声尺は60.02秒（+22ms）になる。しかしパケットの中身はそのまま残っているため、デコードすると音声は60.58秒になる（1境界あたり約29ms）。音声を再エンコードするc（loudnorm）の段階で、このずれが実際の尺の差として固定される
- **影響**：仕様書v1の書き出しは「連結→loudnorm（音声のみ再エンコード）」なので、完成ファイルでは後半ほど音声が遅れ、終盤では約0.5秒ずれる見込みである。20カット・3秒の条件での値であり、カット数が増えるほどずれも大きくなる。仕様書v1の「映像と音声は常に同期している」という前提と食い違う
- **判定上の扱い**：更新版の指示書では、bの合否から音声を外している。そのため、この所見で合否は変わらない。ただし、実際の運用では致命的な欠陥である
- **参考（PCのネイティブFFmpeg 6.1）**：同じ連結とloudnormで音声は60.042秒（+42ms）だった。FFmpegの版でふるまいが違い、ネイティブ環境でもずれはゼロにならない。したがって、非常用経路（クラウドでのネイティブ処理）に移しても根本的には解決しない

### 境界の無音の測定は無効
- 19か所の境界のうち17か所で、silencedetectが報告した無音区間の終了時刻が開始時刻より前になった（例：開始3021.33ms → 終了3015.87ms）。上記の重複タイムスタンプが原因である
- ページの集計（最大12ms）は負の値を0として扱っているため、過小評価になっている。指示書第6章bの「境界ごとの無音の長さ」は、この方式では正しく測れなかった。生の区間データは第6章の生ログにそのまま残している

## 5. Claudeの推奨

**推奨：処理性能の面では本線（ブラウザ内処理）を維持し、非常用経路への格上げは不要と判断します。ただし、音声の連結方式を変えて再測定するまでは、本実装に入るべきではありません。**

### 理由
1. **性能の余裕が大きい**：最も重いaでも目安の約1/6（9.4秒）で、SafariとPWAの差もほぼない。仕様書v1の「数秒の再レンダリング」は、ダミー素材では概ね成立している
2. **問題は計算能力ではなく方式にある**：音声のずれは、AACをstream copyで連結するという方式に起因する。ネイティブFFmpeg 6.1でも+42msが残るため、クラウドへ逃がしても解決しない
3. **修正方針の候補がある（本人の判断が必要）**：映像はstream copyのまま、音声は各セグメントをデコードし、edit listどおりに3000msずつ切ってから連結し、loudnormと同じ1回の再エンコードで書き出す方式。仕様書v1でも音声は書き出し時に1回再エンコードしているため、処理量はほぼ増えない見込みである（これは推測です。追加の測定で確かめる必要があります）

### 反対側の論点（本線維持に不利な材料）
- **ダミー素材は実写より単純**：x264のエンコード時間は映像の複雑さで変わるため、実写のセグメントではaとeが今回より遅くなる可能性がある（これは推測です。ただ、6倍の余裕を食い潰すほどではないと見ています）
- **未検証の組み合わせがある**：ネイティブで生成したセグメントとwasmで再レンダリングしたセグメントを混ぜて連結するケースは、本PoCの範囲外で試していない。仕様書v1の設計（テロップ修正後のカットを他のカットと連結する）では必ず起きる状況であり、x264のビルド差でSPS/PPSが食い違うと、stream copyでの連結が崩れるおそれがある
- **短時間の測定にとどまる**：測定は約14分の短時間だけで、30分連続の編集（T-22）や発熱による速度低下は見ていない。zoompanによるズームの滑らかさ（ジッター）も検証の対象外である

### 本人に判断していただきたいこと
- 音声の連結方式の修正と、「ネイティブ生成とwasm生成のセグメントを混ぜた連結」の2点を、指示書に測定fとして追加して再測定するかどうか
- バッテリー駆動の条件を満たしていたか（満たしていなかった場合、a・eだけ取り直すか）

## 6. 生のログ

計測ログ、失敗回の記録、エラーメッセージを省略せずに掲載する（今回は失敗回もエラーも0件）。元のJSONは reports/raw/ に置いている。

### Safari（poc_result_Safari_2026-12-05-14-22-00.json）

wasm読み込み: [{"mode": "Safari", "ms": 2645, "at": "2026-12-05T14:11:34.525Z"}]

#### a / Safari / 回1 / 成功 / 9194 ms

```json
{
 "item": "a",
 "mode": "Safari",
 "run": 1,
 "startedAt": "2026-12-05T14:18:13.778Z",
 "ms": 9194,
 "args": "-i seg01.mp4 -filter_complex [0:v]zoompan=z='1+0.06*on/89':x='min(max(iw*0.5-iw/zoom/2,0),iw-iw/zoom)':y='min(max(ih*0.42-ih/zoom/2,0),ih-ih/zoom)':d=1:s=1080x1920:fps=30,drawtext=fontfile=/ipam.ttf:textfile=/telop.txt:fontsize=72:fontcolor=white:borderw=5:bordercolor=black:line_spacing=24:x=64:y=h-th-320,format=yuv420p[v] -map [v] -map 0:a -c:v libx264 -profile:v high -level:v 4.2 -pix_fmt yuv420p -preset veryfast -crf 20 -r 30 -g 30 -keyint_min 30 -sc_threshold 0 -video_track_timescale 15360 -c:a copy -movflags +faststart out_a.mp4",
 "outBytes": 1419656,
 "summary": "出力 1080x1920 High L42 30fps CFR=true 90f timescale=15360 key=3",
 "ok": true,
 "endedAt": "2026-12-05T14:18:23.986Z",
 "wentBackground": false
}
```

ffmpegログ（全文）:
```
ffmpeg version 5.1.4 Copyright (c) 2000-2023 the FFmpeg developers
  built with emcc (Emscripten gcc/clang-like replacement + linker emulating GNU ld) 3.1.40 (5c27e79dd0a9c4e27ef2326841698cdd4f6b5784)
  configuration: --target-os=none --arch=x86_32 --enable-cross-compile --disable-asm --disable-stripping --disable-programs --disable-doc --disable-debug --disable-runtime-cpudetect --disable-autodetect --nm=emnm --ar=emar --ranlib=emranlib --cc=emcc --cxx=em++ --objcc=emcc --dep-cc=emcc --extra-cflags='-I/opt/include -O3 -msimd128' --extra-cxxflags='-I/opt/include -O3 -msimd128' --disable-pthreads --disable-w32threads --disable-os2threads --enable-gpl --enable-libx264 --enable-libx265 --enable-libvpx --enable-libmp3lame --enable-libtheora --enable-libvorbis --enable-libopus --enable-zlib --enable-libwebp --enable-libfreetype --enable-libfribidi --enable-libass --enable-libzimg
  libavutil      57. 28.100 / 57. 28.100
  libavcodec     59. 37.100 / 59. 37.100
  libavformat    59. 27.100 / 59. 27.100
  libavdevice    59.  7.100 / 59.  7.100
  libavfilter     8. 44.100 /  8. 44.100
  libswscale      6.  7.100 /  6.  7.100
  libswresample   4.  7.100 /  4.  7.100
  libpostproc    56.  6.100 / 56.  6.100
Input #0, mov,mp4,m4a,3gp,3g2,mj2, from 'seg01.mp4':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf60.16.100
  Duration: 00:00:03.00, start: 0.000000, bitrate: 8433 kb/s
  Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], 8291 kb/s, 30 fps, 30 tbr, 15360 tbn (default)
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc60.31.102 libx264
  Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 128 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
Stream mapping:
  Stream #0:0 (h264) -> zoompan:default
  format:default -> Stream #0:0 (libx264)
  Stream #0:1 -> #0:1 (copy)
[libx264 @ 0xfe7030] using SAR=1/1
[libx264 @ 0xfe7030] using cpu capabilities: none!
[libx264 @ 0xfe7030] profile High, level 4.2, 4:2:0, 8-bit
[libx264 @ 0xfe7030] 264 - core 164 - H.264/MPEG-4 AVC codec - Copyleft 2003-2022 - http://www.videolan.org/x264.html - options: cabac=1 ref=1 deblock=1:0:0 analyse=0x3:0x113 me=hex subme=2 psy=1 psy_rd=1.00:0.00 mixed_ref=0 me_range=16 chroma_me=1 trellis=0 8x8dct=1 cqm=0 deadzone=21,11 fast_pskip=1 chroma_qp_offset=0 threads=1 lookahead_threads=1 sliced_threads=0 nr=0 decimate=1 interlaced=0 bluray_compat=0 constrained_intra=0 bframes=3 b_pyramid=2 b_adapt=1 b_bias=0 direct=1 weightb=1 open_gop=0 weightp=1 keyint=30 keyint_min=16 scenecut=0 intra_refresh=0 rc_lookahead=10 rc=crf mbtree=1 crf=20.0 qcomp=0.60 qpmin=0 qpmax=69 qpstep=4 ip_ratio=1.40 aq=1:1.00
Output #0, mp4, to 'out_a.mp4':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Stream #0:0: Video: h264 (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], q=2-31, 30 fps, 15360 tbn
    Metadata:
      encoder         : Lavc59.37.100 libx264
    Side data:
      cpb: bitrate max/min/avg: 0/0/0 buffer size: 0 vbv_delay: N/A
  Stream #0:1(und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 128 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
frame=    1 fps=0.0 q=0.0 size=       0kB time=00:00:00.00 bitrate=N/A speed=   0x    
frame=   12 fps=0.0 q=26.0 size=       0kB time=00:00:00.40 bitrate=   0.9kbits/s speed=0.619x    
frame=   17 fps= 14 q=26.0 size=       0kB time=00:00:00.55 bitrate=   0.7kbits/s speed=0.441x    
frame=   23 fps= 13 q=26.0 size=       0kB time=00:00:00.76 bitrate=   0.5kbits/s speed=0.435x    
frame=   29 fps= 12 q=26.0 size=     256kB time=00:00:00.96 bitrate=2184.9kbits/s speed=0.405x    
frame=   35 fps= 12 q=26.0 size=     256kB time=00:00:01.17 bitrate=1787.7kbits/s speed=0.408x    
frame=   41 fps= 12 q=26.0 size=     256kB time=00:00:01.36 bitrate=1536.3kbits/s speed=0.397x    
frame=   45 fps= 11 q=26.0 size=     512kB time=00:00:01.49 bitrate=2808.9kbits/s speed=0.374x    
frame=   51 fps= 11 q=26.0 size=     512kB time=00:00:01.70 bitrate=2457.8kbits/s speed=0.367x    
frame=   57 fps= 11 q=26.0 size=     512kB time=00:00:01.89 bitrate=2209.3kbits/s speed=0.368x    
frame=   63 fps= 11 q=26.0 size=     768kB time=00:00:02.09 bitrate=3009.5kbits/s speed=0.358x    
frame=   69 fps= 11 q=26.0 size=     768kB time=00:00:02.30 bitrate=2730.8kbits/s speed=0.362x    
frame=   73 fps= 10 q=26.0 size=    1024kB time=00:00:02.43 bitrate=3449.4kbits/s speed=0.347x    
frame=   79 fps= 10 q=26.0 size=    1024kB time=00:00:02.62 bitrate=3197.0kbits/s speed=0.348x    
frame=   85 fps= 10 q=26.0 size=    1024kB time=00:00:02.83 bitrate=2956.6kbits/s speed=0.347x    
[mp4 @ 0xfe7b00] Starting second pass: moving the moov atom to the beginning of the file
frame=   90 fps=9.9 q=26.0 Lsize=    1386kB time=00:00:03.00 bitrate=3775.7kbits/s speed=0.33x    
video:1334kB audio:47kB subtitle:0kB other streams:0kB global headers:0kB muxing overhead: 0.334009%
[libx264 @ 0xfe7030] frame I:3     Avg QP:18.67  size:162416
[libx264 @ 0xfe7030] frame P:24    Avg QP:19.01  size: 20336
[libx264 @ 0xfe7030] frame B:63    Avg QP:19.21  size:  6198
[libx264 @ 0xfe7030] consecutive B-frames:  6.7%  0.0%  0.0% 93.3%
[libx264 @ 0xfe7030] mb I  I16..4: 72.2% 19.9%  7.9%
[libx264 @ 0xfe7030] mb P  I16..4: 30.8%  2.7%  0.2%  P16..4: 18.8%  0.8%  0.3%  0.0%  0.0%    skip:46.3%
[libx264 @ 0xfe7030] mb B  I16..4:  4.4%  0.5%  0.0%  B16..8:  6.6%  0.7%  0.1%  direct:15.7%  skip:72.1%  L0:36.8% L1:56.3% BI: 6.8%
[libx264 @ 0xfe7030] 8x8 transform intra:10.8% inter:16.2%
[libx264 @ 0xfe7030] coded y,uvDC,uvAC intra: 34.0% 85.5% 67.6% inter: 0.9% 21.2% 1.7%
[libx264 @ 0xfe7030] i16 v,h,dc,p: 65% 15% 19%  1%
[libx264 @ 0xfe7030] i8 v,h,dc,ddl,ddr,vr,hd,vl,hu:  5%  9% 80%  1%  1%  1%  1%  1%  1%
[libx264 @ 0xfe7030] i4 v,h,dc,ddl,ddr,vr,hd,vl,hu: 30% 20% 18%  3%  8%  5%  4%  6%  6%
[libx264 @ 0xfe7030] i8c dc,h,v,p: 63% 17% 18%  3%
[libx264 @ 0xfe7030] Weighted P-Frames: Y:0.0% UV:0.0%
[libx264 @ 0xfe7030] kb/s:3642.11
Aborted()
```

#### a / Safari / 回2 / 成功 / 9380 ms

```json
{
 "item": "a",
 "mode": "Safari",
 "run": 2,
 "startedAt": "2026-12-05T14:18:23.987Z",
 "ms": 9380,
 "args": "-i seg01.mp4 -filter_complex [0:v]zoompan=z='1+0.06*on/89':x='min(max(iw*0.5-iw/zoom/2,0),iw-iw/zoom)':y='min(max(ih*0.42-ih/zoom/2,0),ih-ih/zoom)':d=1:s=1080x1920:fps=30,drawtext=fontfile=/ipam.ttf:textfile=/telop.txt:fontsize=72:fontcolor=white:borderw=5:bordercolor=black:line_spacing=24:x=64:y=h-th-320,format=yuv420p[v] -map [v] -map 0:a -c:v libx264 -profile:v high -level:v 4.2 -pix_fmt yuv420p -preset veryfast -crf 20 -r 30 -g 30 -keyint_min 30 -sc_threshold 0 -video_track_timescale 15360 -c:a copy -movflags +faststart out_a.mp4",
 "outBytes": 1419656,
 "summary": "出力 1080x1920 High L42 30fps CFR=true 90f timescale=15360 key=3",
 "ok": true,
 "endedAt": "2026-12-05T14:18:33.405Z",
 "wentBackground": false
}
```

ffmpegログ（全文）:
```
ffmpeg version 5.1.4 Copyright (c) 2000-2023 the FFmpeg developers
  built with emcc (Emscripten gcc/clang-like replacement + linker emulating GNU ld) 3.1.40 (5c27e79dd0a9c4e27ef2326841698cdd4f6b5784)
  configuration: --target-os=none --arch=x86_32 --enable-cross-compile --disable-asm --disable-stripping --disable-programs --disable-doc --disable-debug --disable-runtime-cpudetect --disable-autodetect --nm=emnm --ar=emar --ranlib=emranlib --cc=emcc --cxx=em++ --objcc=emcc --dep-cc=emcc --extra-cflags='-I/opt/include -O3 -msimd128' --extra-cxxflags='-I/opt/include -O3 -msimd128' --disable-pthreads --disable-w32threads --disable-os2threads --enable-gpl --enable-libx264 --enable-libx265 --enable-libvpx --enable-libmp3lame --enable-libtheora --enable-libvorbis --enable-libopus --enable-zlib --enable-libwebp --enable-libfreetype --enable-libfribidi --enable-libass --enable-libzimg
  libavutil      57. 28.100 / 57. 28.100
  libavcodec     59. 37.100 / 59. 37.100
  libavformat    59. 27.100 / 59. 27.100
  libavdevice    59.  7.100 / 59.  7.100
  libavfilter     8. 44.100 /  8. 44.100
  libswscale      6.  7.100 /  6.  7.100
  libswresample   4.  7.100 /  4.  7.100
  libpostproc    56.  6.100 / 56.  6.100
Input #0, mov,mp4,m4a,3gp,3g2,mj2, from 'seg01.mp4':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf60.16.100
  Duration: 00:00:03.00, start: 0.000000, bitrate: 8433 kb/s
  Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], 8291 kb/s, 30 fps, 30 tbr, 15360 tbn (default)
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc60.31.102 libx264
  Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 128 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
Stream mapping:
  Stream #0:0 (h264) -> zoompan:default
  format:default -> Stream #0:0 (libx264)
  Stream #0:1 -> #0:1 (copy)
frame=    0 fps=0.0 q=0.0 size=       0kB time=-577014:32:22.77 bitrate=  -0.0kbits/s speed=N/A    
[libx264 @ 0xfe7720] using SAR=1/1
[libx264 @ 0xfe7720] using cpu capabilities: none!
[libx264 @ 0xfe7720] profile High, level 4.2, 4:2:0, 8-bit
[libx264 @ 0xfe7720] 264 - core 164 - H.264/MPEG-4 AVC codec - Copyleft 2003-2022 - http://www.videolan.org/x264.html - options: cabac=1 ref=1 deblock=1:0:0 analyse=0x3:0x113 me=hex subme=2 psy=1 psy_rd=1.00:0.00 mixed_ref=0 me_range=16 chroma_me=1 trellis=0 8x8dct=1 cqm=0 deadzone=21,11 fast_pskip=1 chroma_qp_offset=0 threads=1 lookahead_threads=1 sliced_threads=0 nr=0 decimate=1 interlaced=0 bluray_compat=0 constrained_intra=0 bframes=3 b_pyramid=2 b_adapt=1 b_bias=0 direct=1 weightb=1 open_gop=0 weightp=1 keyint=30 keyint_min=16 scenecut=0 intra_refresh=0 rc_lookahead=10 rc=crf mbtree=1 crf=20.0 qcomp=0.60 qpmin=0 qpmax=69 qpstep=4 ip_ratio=1.40 aq=1:1.00
Output #0, mp4, to 'out_a.mp4':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Stream #0:0: Video: h264 (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], q=2-31, 30 fps, 15360 tbn
    Metadata:
      encoder         : Lavc59.37.100 libx264
    Side data:
      cpb: bitrate max/min/avg: 0/0/0 buffer size: 0 vbv_delay: N/A
  Stream #0:1(und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 128 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
frame=   12 fps=0.0 q=26.0 size=       0kB time=00:00:00.40 bitrate=   0.9kbits/s speed=0.702x    
frame=   17 fps= 16 q=26.0 size=       0kB time=00:00:00.55 bitrate=   0.7kbits/s speed=0.509x    
frame=   23 fps= 14 q=26.0 size=       0kB time=00:00:00.76 bitrate=   0.5kbits/s speed=0.479x    
frame=   29 fps= 13 q=26.0 size=     256kB time=00:00:00.96 bitrate=2184.9kbits/s speed=0.431x    
frame=   35 fps= 13 q=26.0 size=     256kB time=00:00:01.17 bitrate=1787.7kbits/s speed=0.425x    
frame=   41 fps= 12 q=26.0 size=     256kB time=00:00:01.36 bitrate=1536.3kbits/s speed=0.405x    
frame=   44 fps= 11 q=26.0 size=     512kB time=00:00:01.47 bitrate=2849.7kbits/s speed=0.38x    
frame=   50 fps= 11 q=26.0 size=     512kB time=00:00:01.66 bitrate=2520.8kbits/s speed=0.377x    
frame=   55 fps= 11 q=26.0 size=     512kB time=00:00:01.83 bitrate=2286.3kbits/s speed=0.367x    
frame=   60 fps= 11 q=26.0 size=     768kB time=00:00:02.00 bitrate=3137.6kbits/s speed=0.365x    
frame=   66 fps= 11 q=26.0 size=     768kB time=00:00:02.19 bitrate=2863.4kbits/s speed=0.364x    
frame=   71 fps= 11 q=26.0 size=     768kB time=00:00:02.36 bitrate=2657.0kbits/s speed=0.359x    
frame=   73 fps= 10 q=26.0 size=    1024kB time=00:00:02.43 bitrate=3449.4kbits/s speed=0.34x    
frame=   79 fps= 10 q=26.0 size=    1024kB time=00:00:02.62 bitrate=3197.0kbits/s speed=0.341x    
frame=   85 fps= 10 q=26.0 size=    1024kB time=00:00:02.83 bitrate=2956.6kbits/s speed=0.34x    
[mp4 @ 0xfe8210] Starting second pass: moving the moov atom to the beginning of the file
frame=   90 fps=9.6 q=26.0 Lsize=    1386kB time=00:00:03.00 bitrate=3775.7kbits/s speed=0.322x    
video:1334kB audio:47kB subtitle:0kB other streams:0kB global headers:0kB muxing overhead: 0.334009%
[libx264 @ 0xfe7720] frame I:3     Avg QP:18.67  size:162416
[libx264 @ 0xfe7720] frame P:24    Avg QP:19.01  size: 20336
[libx264 @ 0xfe7720] frame B:63    Avg QP:19.21  size:  6198
[libx264 @ 0xfe7720] consecutive B-frames:  6.7%  0.0%  0.0% 93.3%
[libx264 @ 0xfe7720] mb I  I16..4: 72.2% 19.9%  7.9%
[libx264 @ 0xfe7720] mb P  I16..4: 30.8%  2.7%  0.2%  P16..4: 18.8%  0.8%  0.3%  0.0%  0.0%    skip:46.3%
[libx264 @ 0xfe7720] mb B  I16..4:  4.4%  0.5%  0.0%  B16..8:  6.6%  0.7%  0.1%  direct:15.7%  skip:72.1%  L0:36.8% L1:56.3% BI: 6.8%
[libx264 @ 0xfe7720] 8x8 transform intra:10.8% inter:16.2%
[libx264 @ 0xfe7720] coded y,uvDC,uvAC intra: 34.0% 85.5% 67.6% inter: 0.9% 21.2% 1.7%
[libx264 @ 0xfe7720] i16 v,h,dc,p: 65% 15% 19%  1%
[libx264 @ 0xfe7720] i8 v,h,dc,ddl,ddr,vr,hd,vl,hu:  5%  9% 80%  1%  1%  1%  1%  1%  1%
[libx264 @ 0xfe7720] i4 v,h,dc,ddl,ddr,vr,hd,vl,hu: 30% 20% 18%  3%  8%  5%  4%  6%  6%
[libx264 @ 0xfe7720] i8c dc,h,v,p: 63% 17% 18%  3%
[libx264 @ 0xfe7720] Weighted P-Frames: Y:0.0% UV:0.0%
[libx264 @ 0xfe7720] kb/s:3642.11
Aborted()
```

#### a / Safari / 回3 / 成功 / 9417 ms

```json
{
 "item": "a",
 "mode": "Safari",
 "run": 3,
 "startedAt": "2026-12-05T14:18:33.406Z",
 "ms": 9417,
 "args": "-i seg01.mp4 -filter_complex [0:v]zoompan=z='1+0.06*on/89':x='min(max(iw*0.5-iw/zoom/2,0),iw-iw/zoom)':y='min(max(ih*0.42-ih/zoom/2,0),ih-ih/zoom)':d=1:s=1080x1920:fps=30,drawtext=fontfile=/ipam.ttf:textfile=/telop.txt:fontsize=72:fontcolor=white:borderw=5:bordercolor=black:line_spacing=24:x=64:y=h-th-320,format=yuv420p[v] -map [v] -map 0:a -c:v libx264 -profile:v high -level:v 4.2 -pix_fmt yuv420p -preset veryfast -crf 20 -r 30 -g 30 -keyint_min 30 -sc_threshold 0 -video_track_timescale 15360 -c:a copy -movflags +faststart out_a.mp4",
 "outBytes": 1419656,
 "summary": "出力 1080x1920 High L42 30fps CFR=true 90f timescale=15360 key=3",
 "ok": true,
 "endedAt": "2026-12-05T14:18:42.828Z",
 "wentBackground": false
}
```

ffmpegログ（全文）:
```
ffmpeg version 5.1.4 Copyright (c) 2000-2023 the FFmpeg developers
  built with emcc (Emscripten gcc/clang-like replacement + linker emulating GNU ld) 3.1.40 (5c27e79dd0a9c4e27ef2326841698cdd4f6b5784)
  configuration: --target-os=none --arch=x86_32 --enable-cross-compile --disable-asm --disable-stripping --disable-programs --disable-doc --disable-debug --disable-runtime-cpudetect --disable-autodetect --nm=emnm --ar=emar --ranlib=emranlib --cc=emcc --cxx=em++ --objcc=emcc --dep-cc=emcc --extra-cflags='-I/opt/include -O3 -msimd128' --extra-cxxflags='-I/opt/include -O3 -msimd128' --disable-pthreads --disable-w32threads --disable-os2threads --enable-gpl --enable-libx264 --enable-libx265 --enable-libvpx --enable-libmp3lame --enable-libtheora --enable-libvorbis --enable-libopus --enable-zlib --enable-libwebp --enable-libfreetype --enable-libfribidi --enable-libass --enable-libzimg
  libavutil      57. 28.100 / 57. 28.100
  libavcodec     59. 37.100 / 59. 37.100
  libavformat    59. 27.100 / 59. 27.100
  libavdevice    59.  7.100 / 59.  7.100
  libavfilter     8. 44.100 /  8. 44.100
  libswscale      6.  7.100 /  6.  7.100
  libswresample   4.  7.100 /  4.  7.100
  libpostproc    56.  6.100 / 56.  6.100
Input #0, mov,mp4,m4a,3gp,3g2,mj2, from 'seg01.mp4':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf60.16.100
  Duration: 00:00:03.00, start: 0.000000, bitrate: 8433 kb/s
  Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], 8291 kb/s, 30 fps, 30 tbr, 15360 tbn (default)
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc60.31.102 libx264
  Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 128 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
Stream mapping:
  Stream #0:0 (h264) -> zoompan:default
  format:default -> Stream #0:0 (libx264)
  Stream #0:1 -> #0:1 (copy)
frame=    0 fps=0.0 q=0.0 size=       0kB time=-577014:32:22.77 bitrate=  -0.0kbits/s speed=N/A    
[libx264 @ 0xebf900] using SAR=1/1
[libx264 @ 0xebf900] using cpu capabilities: none!
[libx264 @ 0xebf900] profile High, level 4.2, 4:2:0, 8-bit
[libx264 @ 0xebf900] 264 - core 164 - H.264/MPEG-4 AVC codec - Copyleft 2003-2022 - http://www.videolan.org/x264.html - options: cabac=1 ref=1 deblock=1:0:0 analyse=0x3:0x113 me=hex subme=2 psy=1 psy_rd=1.00:0.00 mixed_ref=0 me_range=16 chroma_me=1 trellis=0 8x8dct=1 cqm=0 deadzone=21,11 fast_pskip=1 chroma_qp_offset=0 threads=1 lookahead_threads=1 sliced_threads=0 nr=0 decimate=1 interlaced=0 bluray_compat=0 constrained_intra=0 bframes=3 b_pyramid=2 b_adapt=1 b_bias=0 direct=1 weightb=1 open_gop=0 weightp=1 keyint=30 keyint_min=16 scenecut=0 intra_refresh=0 rc_lookahead=10 rc=crf mbtree=1 crf=20.0 qcomp=0.60 qpmin=0 qpmax=69 qpstep=4 ip_ratio=1.40 aq=1:1.00
Output #0, mp4, to 'out_a.mp4':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Stream #0:0: Video: h264 (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], q=2-31, 30 fps, 15360 tbn
    Metadata:
      encoder         : Lavc59.37.100 libx264
    Side data:
      cpb: bitrate max/min/avg: 0/0/0 buffer size: 0 vbv_delay: N/A
  Stream #0:1(und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 128 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
frame=   12 fps=0.0 q=26.0 size=       0kB time=00:00:00.40 bitrate=   0.9kbits/s speed=0.636x    
frame=   17 fps= 14 q=26.0 size=       0kB time=00:00:00.55 bitrate=   0.7kbits/s speed=0.473x    
frame=   23 fps= 14 q=26.0 size=       0kB time=00:00:00.76 bitrate=   0.5kbits/s speed=0.452x    
frame=   29 fps= 12 q=26.0 size=     256kB time=00:00:00.96 bitrate=2184.9kbits/s speed=0.41x    
frame=   35 fps= 12 q=26.0 size=     256kB time=00:00:01.17 bitrate=1787.7kbits/s speed=0.407x    
frame=   41 fps= 12 q=26.0 size=     256kB time=00:00:01.36 bitrate=1536.3kbits/s speed=0.391x    
frame=   44 fps= 11 q=26.0 size=     512kB time=00:00:01.47 bitrate=2849.7kbits/s speed=0.367x    
frame=   50 fps= 11 q=26.0 size=     512kB time=00:00:01.66 bitrate=2520.8kbits/s speed=0.365x    
frame=   55 fps= 11 q=26.0 size=     512kB time=00:00:01.83 bitrate=2286.3kbits/s speed=0.356x    
frame=   60 fps= 11 q=26.0 size=     768kB time=00:00:02.00 bitrate=3137.6kbits/s speed=0.353x    
frame=   66 fps= 11 q=26.0 size=     768kB time=00:00:02.19 bitrate=2863.4kbits/s speed=0.353x    
frame=   71 fps= 10 q=26.0 size=     768kB time=00:00:02.36 bitrate=2657.0kbits/s speed=0.348x    
frame=   74 fps= 10 q=26.0 size=    1024kB time=00:00:02.47 bitrate=3389.9kbits/s speed=0.339x    
frame=   80 fps= 10 q=26.0 size=    1024kB time=00:00:02.66 bitrate=3145.9kbits/s speed=0.341x    
frame=   85 fps= 10 q=26.0 size=    1024kB time=00:00:02.83 bitrate=2956.6kbits/s speed=0.337x    
[mp4 @ 0xebf110] Starting second pass: moving the moov atom to the beginning of the file
frame=   90 fps=9.6 q=26.0 Lsize=    1386kB time=00:00:03.00 bitrate=3775.7kbits/s speed=0.32x    
video:1334kB audio:47kB subtitle:0kB other streams:0kB global headers:0kB muxing overhead: 0.334009%
[libx264 @ 0xebf900] frame I:3     Avg QP:18.67  size:162416
[libx264 @ 0xebf900] frame P:24    Avg QP:19.01  size: 20336
[libx264 @ 0xebf900] frame B:63    Avg QP:19.21  size:  6198
[libx264 @ 0xebf900] consecutive B-frames:  6.7%  0.0%  0.0% 93.3%
[libx264 @ 0xebf900] mb I  I16..4: 72.2% 19.9%  7.9%
[libx264 @ 0xebf900] mb P  I16..4: 30.8%  2.7%  0.2%  P16..4: 18.8%  0.8%  0.3%  0.0%  0.0%    skip:46.3%
[libx264 @ 0xebf900] mb B  I16..4:  4.4%  0.5%  0.0%  B16..8:  6.6%  0.7%  0.1%  direct:15.7%  skip:72.1%  L0:36.8% L1:56.3% BI: 6.8%
[libx264 @ 0xebf900] 8x8 transform intra:10.8% inter:16.2%
[libx264 @ 0xebf900] coded y,uvDC,uvAC intra: 34.0% 85.5% 67.6% inter: 0.9% 21.2% 1.7%
[libx264 @ 0xebf900] i16 v,h,dc,p: 65% 15% 19%  1%
[libx264 @ 0xebf900] i8 v,h,dc,ddl,ddr,vr,hd,vl,hu:  5%  9% 80%  1%  1%  1%  1%  1%  1%
[libx264 @ 0xebf900] i4 v,h,dc,ddl,ddr,vr,hd,vl,hu: 30% 20% 18%  3%  8%  5%  4%  6%  6%
[libx264 @ 0xebf900] i8c dc,h,v,p: 63% 17% 18%  3%
[libx264 @ 0xebf900] Weighted P-Frames: Y:0.0% UV:0.0%
[libx264 @ 0xebf900] kb/s:3642.11
Aborted()
```

#### b / Safari / 回1 / 成功 / 401 ms

```json
{
 "item": "b",
 "mode": "Safari",
 "run": 1,
 "startedAt": "2026-12-05T14:19:18.069Z",
 "ok": true,
 "ms": 401,
 "args": "-f concat -safe 0 -i list.txt -map 0 -c copy -movflags +faststart out_b.mp4",
 "streamCopy": {
  "video": true,
  "audio": true
 },
 "expectedTotalMs": 60000,
 "segments": 20,
 "outBytes": 61086735,
 "durationError": {
  "video": {
   "ms": 0,
   "frames": 0
  },
  "videoByFrames": {
   "ms": 0,
   "frames": 0
  },
  "videoPresentedExclEmptyEdit": {
   "ms": 0,
   "frames": 0
  },
  "audioPresented": {
   "ms": 22,
   "frames": 0.66
  },
  "audioMediaRaw": {
   "ms": 21.33,
   "frames": 0.64
  },
  "movie": {
   "ms": 22,
   "frames": 0.66
  }
 },
 "judgedOn": "映像トラック（mdhd尺＝フレーム数×フレーム間隔）。音声・movie尺は記録のみ（指示書更新版6章b）",
 "avOffset": {
  "videoLeadingEmptyMs": 21,
  "audioLeadingEmptyMs": 0
 },
 "videoCfr": true,
 "videoFps": 30,
 "summary": "copy(v/a)=true/true 映像1800f 映像尺誤差=0ms(0f) 音声尺誤差=22ms 映像頭の空き=21ms 境界無音max=12ms",
 "endedAt": "2026-12-05T14:19:18.590Z",
 "wentBackground": false
}
```

boundarySilence:
```json
[{"boundary": "1|2", "atMs": 3000, "silenceMs": 0, "intervals": [{"startMs": 3021.33, "endMs": 3015.87}]}, {"boundary": "2|3", "atMs": 6000, "silenceMs": 0, "intervals": [{"startMs": 6024.1, "endMs": 6013.35}]}, {"boundary": "3|4", "atMs": 9000, "silenceMs": 0, "intervals": []}, {"boundary": "4|5", "atMs": 12000, "silenceMs": 0, "intervals": [{"startMs": 12021.4, "endMs": 12014.5}]}, {"boundary": "5|6", "atMs": 15000, "silenceMs": 0, "intervals": [{"startMs": 15022, "endMs": 15014.6}]}, {"boundary": "6|7", "atMs": 18000, "silenceMs": 2.8, "intervals": [{"startMs": 18024.4, "endMs": 18009}, {"startMs": 18012.1, "endMs": 18014.9}]}, {"boundary": "7|8", "atMs": 21000, "silenceMs": 0, "intervals": []}, {"boundary": "8|9", "atMs": 24000, "silenceMs": 0, "intervals": [{"startMs": 24021.3, "endMs": 24017.4}]}, {"boundary": "9|10", "atMs": 27000, "silenceMs": 0, "intervals": [{"startMs": 27022.2, "endMs": 27016.1}]}, {"boundary": "10|11", "atMs": 30000, "silenceMs": 3.4, "intervals": [{"startMs": 30006.5, "endMs": 30009.9}]}, {"boundary": "11|12", "atMs": 33000, "silenceMs": 0, "intervals": []}, {"boundary": "12|13", "atMs": 36000, "silenceMs": 0, "intervals": [{"startMs": 36021.3, "endMs": 36017.2}]}, {"boundary": "13|14", "atMs": 39000, "silenceMs": 0, "intervals": [{"startMs": 39021.3, "endMs": 39014.2}]}, {"boundary": "14|15", "atMs": 42000, "silenceMs": 3.1, "intervals": [{"startMs": 42023.7, "endMs": 42026.8}, {"startMs": 42027.3, "endMs": 42012.1}]}, {"boundary": "15|16", "atMs": 45000, "silenceMs": 4.7, "intervals": [{"startMs": 45010.5, "endMs": 45012.9}, {"startMs": 45013.2, "endMs": 45015.5}]}, {"boundary": "16|17", "atMs": 48000, "silenceMs": 0, "intervals": [{"startMs": 48021.4, "endMs": 48015.9}]}, {"boundary": "17|18", "atMs": 51000, "silenceMs": 0, "intervals": [{"startMs": 51022.9, "endMs": 51014.5}]}, {"boundary": "18|19", "atMs": 54000, "silenceMs": 12, "intervals": [{"startMs": 54022.7, "endMs": 54025.3}, {"startMs": 54026, "endMs": 54028.6}, {"startMs": 54007.3, "endMs": 54014.1}]}, {"boundary": "19|20", "atMs": 57000, "silenceMs": 0, "intervals": []}]
```

silenceAll:
```json
[{"startMs": 0, "endMs": 6.96}, {"startMs": 3021.33, "endMs": 3015.87}, {"startMs": 6024.1, "endMs": 6013.35}, {"startMs": 12021.4, "endMs": 12014.5}, {"startMs": 15022, "endMs": 15014.6}, {"startMs": 18024.4, "endMs": 18009}, {"startMs": 18012.1, "endMs": 18014.9}, {"startMs": 24021.3, "endMs": 24017.4}, {"startMs": 27022.2, "endMs": 27016.1}, {"startMs": 30006.5, "endMs": 30009.9}, {"startMs": 36021.3, "endMs": 36017.2}, {"startMs": 39021.3, "endMs": 39014.2}, {"startMs": 42023.7, "endMs": 42026.8}, {"startMs": 42027.3, "endMs": 42012.1}, {"startMs": 45010.5, "endMs": 45012.9}, {"startMs": 45013.2, "endMs": 45015.5}, {"startMs": 48021.4, "endMs": 48015.9}, {"startMs": 51022.9, "endMs": 51014.5}, {"startMs": 54022.7, "endMs": 54025.3}, {"startMs": 54026, "endMs": 54028.6}, {"startMs": 54007.3, "endMs": 54014.1}, {"startMs": 60021.3, "endMs": 60029.3}]
```

silenceRaw:
```json
["[silencedetect @ 0x14cf2a0] silence_start: 0", "[silencedetect @ 0x14cf2a0] silence_end: 0.00695833 | silence_duration: 0.00695833", "[silencedetect @ 0x14cf2a0] silence_start: 3.02133", "[silencedetect @ 0x14cf2a0] silence_end: 3.01587 | silence_duration: -0.00545833", "[silencedetect @ 0x14cf2a0] silence_start: 6.0241", "[silencedetect @ 0x14cf2a0] silence_end: 6.01335 | silence_duration: -0.01075", "[silencedetect @ 0x14cf2a0] silence_start: 12.0214", "[silencedetect @ 0x14cf2a0] silence_end: 12.0145 | silence_duration: -0.006875", "[silencedetect @ 0x14cf2a0] silence_start: 15.022", "[silencedetect @ 0x14cf2a0] silence_end: 15.0146 | silence_duration: -0.00733333", "[silencedetect @ 0x14cf2a0] silence_start: 18.0244", "[silencedetect @ 0x14cf2a0] silence_end: 18.009 | silence_duration: -0.0154583", "[silencedetect @ 0x14cf2a0] silence_start: 18.0121", "[silencedetect @ 0x14cf2a0] silence_end: 18.0149 | silence_duration: 0.00279167", "[silencedetect @ 0x14cf2a0] silence_start: 24.0213", "[silencedetect @ 0x14cf2a0] silence_end: 24.0174 | silence_duration: -0.0039375", "[silencedetect @ 0x14cf2a0] silence_start: 27.0222", "[silencedetect @ 0x14cf2a0] silence_end: 27.0161 | silence_duration: -0.00602083", "[silencedetect @ 0x14cf2a0] silence_start: 30.0065", "[silencedetect @ 0x14cf2a0] silence_end: 30.0099 | silence_duration: 0.0033125", "[silencedetect @ 0x14cf2a0] silence_start: 36.0213", "[silencedetect @ 0x14cf2a0] silence_end: 36.0172 | silence_duration: -0.00408333", "[silencedetect @ 0x14cf2a0] silence_start: 39.0213", "[silencedetect @ 0x14cf2a0] silence_end: 39.0142 | silence_duration: -0.00710417", "[silencedetect @ 0x14cf2a0] silence_start: 42.0237", "[silencedetect @ 0x14cf2a0] silence_end: 42.0268 | silence_duration: 0.0030625", "[silencedetect @ 0x14cf2a0] silence_start: 42.0273", "[silencedetect @ 0x14cf2a0] silence_end: 42.0121 | silence_duration: -0.0151875", "[silencedetect @ 0x14cf2a0] silence_start: 45.0105", "[silencedetect @ 0x14cf2a0] silence_end: 45.0129 | silence_duration: 0.00239583", "[silencedetect @ 0x14cf2a0] silence_start: 45.0132", "[silencedetect @ 0x14cf2a0] silence_end: 45.0155 | silence_duration: 0.00229167", "[silencedetect @ 0x14cf2a0] silence_start: 48.0214", "[silencedetect @ 0x14cf2a0] silence_end: 48.0159 | silence_duration: -0.0055", "[silencedetect @ 0x14cf2a0] silence_start: 51.0229", "[silencedetect @ 0x14cf2a0] silence_end: 51.0145 | silence_duration: -0.00841667", "[silencedetect @ 0x14cf2a0] silence_start: 54.0227", "[silencedetect @ 0x14cf2a0] silence_end: 54.0253 | silence_duration: 0.00254167", "[silencedetect @ 0x14cf2a0] silence_start: 54.026", "[silencedetect @ 0x14cf2a0] silence_end: 54.0286 | silence_duration: 0.002625", "[silencedetect @ 0x14cf2a0] silence_start: 54.0073", "[silencedetect @ 0x14cf2a0] silence_end: 54.0141 | silence_duration: 0.0068125", "[silencedetect @ 0x14cf2a0] silence_start: 60.0213", "[silencedetect @ 0x14cf2a0] silence_end: 60.0293 | silence_duration: 0.008"]
```

ffmpegログ（全文）:
```
ffmpeg version 5.1.4 Copyright (c) 2000-2023 the FFmpeg developers
  built with emcc (Emscripten gcc/clang-like replacement + linker emulating GNU ld) 3.1.40 (5c27e79dd0a9c4e27ef2326841698cdd4f6b5784)
  configuration: --target-os=none --arch=x86_32 --enable-cross-compile --disable-asm --disable-stripping --disable-programs --disable-doc --disable-debug --disable-runtime-cpudetect --disable-autodetect --nm=emnm --ar=emar --ranlib=emranlib --cc=emcc --cxx=em++ --objcc=emcc --dep-cc=emcc --extra-cflags='-I/opt/include -O3 -msimd128' --extra-cxxflags='-I/opt/include -O3 -msimd128' --disable-pthreads --disable-w32threads --disable-os2threads --enable-gpl --enable-libx264 --enable-libx265 --enable-libvpx --enable-libmp3lame --enable-libtheora --enable-libvorbis --enable-libopus --enable-zlib --enable-libwebp --enable-libfreetype --enable-libfribidi --enable-libass --enable-libzimg
  libavutil      57. 28.100 / 57. 28.100
  libavcodec     59. 37.100 / 59. 37.100
  libavformat    59. 27.100 / 59. 27.100
  libavdevice    59.  7.100 / 59.  7.100
  libavfilter     8. 44.100 /  8. 44.100
  libswscale      6.  7.100 /  6.  7.100
  libswresample   4.  7.100 /  4.  7.100
  libpostproc    56.  6.100 / 56.  6.100
[mov,mp4,m4a,3gp,3g2,mj2 @ 0xebf6f0] Auto-inserting h264_mp4toannexb bitstream filter
Input #0, concat, from 'list.txt':
  Duration: N/A, start: -0.021333, bitrate: 8420 kb/s
  Stream #0:0(und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], 8291 kb/s, 30 fps, 30 tbr, 15360 tbn
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc60.31.102 libx264
  Stream #0:1(und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 128 kb/s
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
Output #0, mp4, to 'out_b.mp4':
  Metadata:
    encoder         : Lavf59.27.100
  Stream #0:0(und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], q=2-31, 8291 kb/s, 30 fps, 30 tbr, 15360 tbn
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc60.31.102 libx264
  Stream #0:1(und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 128 kb/s
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
Stream mapping:
  Stream #0:0 -> #0:0 (copy)
  Stream #0:1 -> #0:1 (copy)
frame=    1 fps=0.0 q=-1.0 size=       0kB time=00:00:00.00 bitrate=N/A speed=N/A    
[mov,mp4,m4a,3gp,3g2,mj2 @ 0xedfc00] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0xebf410] Non-monotonous DTS in output stream 0:1; previous: 144384, current: 144000; changing to 144385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x14ff1a0] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0xebf410] Non-monotonous DTS in output stream 0:1; previous: 288384, current: 288000; changing to 288385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x14ff1a0] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0xebf410] Non-monotonous DTS in output stream 0:1; previous: 432384, current: 432000; changing to 432385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x14ff1a0] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0xebf410] Non-monotonous DTS in output stream 0:1; previous: 576384, current: 576000; changing to 576385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x14ff1a0] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0xebf410] Non-monotonous DTS in output stream 0:1; previous: 720384, current: 720000; changing to 720385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1520180] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0xebf410] Non-monotonous DTS in output stream 0:1; previous: 864384, current: 864000; changing to 864385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1520180] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0xebf410] Non-monotonous DTS in output stream 0:1; previous: 1008384, current: 1008000; changing to 1008385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1520180] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0xebf410] Non-monotonous DTS in output stream 0:1; previous: 1152384, current: 1152000; changing to 1152385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1520180] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0xebf410] Non-monotonous DTS in output stream 0:1; previous: 1296384, current: 1296000; changing to 1296385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1520180] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0xebf410] Non-monotonous DTS in output stream 0:1; previous: 1440384, current: 1440000; changing to 1440385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1520180] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0xebf410] Non-monotonous DTS in output stream 0:1; previous: 1584384, current: 1584000; changing to 1584385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1520180] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0xebf410] Non-monotonous DTS in output stream 0:1; previous: 1728384, current: 1728000; changing to 1728385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1520180] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0xebf410] Non-monotonous DTS in output stream 0:1; previous: 1872384, current: 1872000; changing to 1872385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1520180] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0xebf410] Non-monotonous DTS in output stream 0:1; previous: 2016384, current: 2016000; changing to 2016385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1520180] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0xebf410] Non-monotonous DTS in output stream 0:1; previous: 2160384, current: 2160000; changing to 2160385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1520180] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0xebf410] Non-monotonous DTS in output stream 0:1; previous: 2304384, current: 2304000; changing to 2304385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1520180] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0xebf410] Non-monotonous DTS in output stream 0:1; previous: 2448384, current: 2448000; changing to 2448385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1520180] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0xebf410] Non-monotonous DTS in output stream 0:1; previous: 2592384, current: 2592000; changing to 2592385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1520180] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0xebf410] Non-monotonous DTS in output stream 0:1; previous: 2736384, current: 2736000; changing to 2736385. This may result in incorrect timestamps in the output file.
[mp4 @ 0xebf410] Starting second pass: moving the moov atom to the beginning of the file
frame= 1800 fps=0.0 q=-1.0 Lsize=   59655kB time=00:01:00.02 bitrate=8140.9kbits/s speed= 162x    
video:58642kB audio:946kB subtitle:0kB other streams:0kB global headers:0kB muxing overhead: 0.111508%
Aborted()
ffmpeg version 5.1.4 Copyright (c) 2000-2023 the FFmpeg developers
  built with emcc (Emscripten gcc/clang-like replacement + linker emulating GNU ld) 3.1.40 (5c27e79dd0a9c4e27ef2326841698cdd4f6b5784)
  configuration: --target-os=none --arch=x86_32 --enable-cross-compile --disable-asm --disable-stripping --disable-programs --disable-doc --disable-debug --disable-runtime-cpudetect --disable-autodetect --nm=emnm --ar=emar --ranlib=emranlib --cc=emcc --cxx=em++ --objcc=emcc --dep-cc=emcc --extra-cflags='-I/opt/include -O3 -msimd128' --extra-cxxflags='-I/opt/include -O3 -msimd128' --disable-pthreads --disable-w32threads --disable-os2threads --enable-gpl --enable-libx264 --enable-libx265 --enable-libvpx --enable-libmp3lame --enable-libtheora --enable-libvorbis --enable-libopus --enable-zlib --enable-libwebp --enable-libfreetype --enable-libfribidi --enable-libass --enable-libzimg
  libavutil      57. 28.100 / 57. 28.100
  libavcodec     59. 37.100 / 59. 37.100
  libavformat    59. 27.100 / 59. 27.100
  libavdevice    59.  7.100 / 59.  7.100
  libavfilter     8. 44.100 /  8. 44.100
  libswscale      6.  7.100 /  6.  7.100
  libswresample   4.  7.100 /  4.  7.100
  libpostproc    56.  6.100 / 56.  6.100
Input #0, mov,mp4,m4a,3gp,3g2,mj2, from 'out_b.mp4':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Duration: 00:01:00.02, start: 0.000000, bitrate: 8141 kb/s
  Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], 8006 kb/s, 30 fps, 30 tbr, 15360 tbn (default)
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc60.31.102 libx264
  Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 129 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
Stream mapping:
  Stream #0:1 -> #0:0 (aac (native) -> pcm_s16le (native))
[silencedetect @ 0x14cf2a0] silence_start: 0
[silencedetect @ 0x14cf2a0] silence_end: 0.00695833 | silence_duration: 0.00695833
Output #0, null, to 'pipe:':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Stream #0:0(und): Audio: pcm_s16le, 48000 Hz, stereo, s16, 1536 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc59.37.100 pcm_s16le
[silencedetect @ 0x14cf2a0] silence_start: 3.02133
[silencedetect @ 0x14cf2a0] silence_end: 3.01587 | silence_duration: -0.00545833
[silencedetect @ 0x14cf2a0] silence_start: 6.0241
[silencedetect @ 0x14cf2a0] silence_end: 6.01335 | silence_duration: -0.01075
[silencedetect @ 0x14cf2a0] silence_start: 12.0214
[silencedetect @ 0x14cf2a0] silence_end: 12.0145 | silence_duration: -0.006875
[silencedetect @ 0x14cf2a0] silence_start: 15.022
[silencedetect @ 0x14cf2a0] silence_end: 15.0146 | silence_duration: -0.00733333
[silencedetect @ 0x14cf2a0] silence_start: 18.0244
[silencedetect @ 0x14cf2a0] silence_end: 18.009 | silence_duration: -0.0154583
[silencedetect @ 0x14cf2a0] silence_start: 18.0121
[silencedetect @ 0x14cf2a0] silence_end: 18.0149 | silence_duration: 0.00279167
[silencedetect @ 0x14cf2a0] silence_start: 24.0213
[silencedetect @ 0x14cf2a0] silence_end: 24.0174 | silence_duration: -0.0039375
[silencedetect @ 0x14cf2a0] silence_start: 27.0222
[silencedetect @ 0x14cf2a0] silence_end: 27.0161 | silence_duration: -0.00602083
[silencedetect @ 0x14cf2a0] silence_start: 30.0065
[silencedetect @ 0x14cf2a0] silence_end: 30.0099 | silence_duration: 0.0033125
[silencedetect @ 0x14cf2a0] silence_start: 36.0213
[silencedetect @ 0x14cf2a0] silence_end: 36.0172 | silence_duration: -0.00408333
[silencedetect @ 0x14cf2a0] silence_start: 39.0213
[silencedetect @ 0x14cf2a0] silence_end: 39.0142 | silence_duration: -0.00710417
[silencedetect @ 0x14cf2a0] silence_start: 42.0237
[silencedetect @ 0x14cf2a0] silence_end: 42.0268 | silence_duration: 0.0030625
[silencedetect @ 0x14cf2a0] silence_start: 42.0273
[silencedetect @ 0x14cf2a0] silence_end: 42.0121 | silence_duration: -0.0151875
[silencedetect @ 0x14cf2a0] silence_start: 45.0105
[silencedetect @ 0x14cf2a0] silence_end: 45.0129 | silence_duration: 0.00239583
[silencedetect @ 0x14cf2a0] silence_start: 45.0132
[silencedetect @ 0x14cf2a0] silence_end: 45.0155 | silence_duration: 0.00229167
[silencedetect @ 0x14cf2a0] silence_start: 48.0214
[silencedetect @ 0x14cf2a0] silence_end: 48.0159 | silence_duration: -0.0055
[silencedetect @ 0x14cf2a0] silence_start: 51.0229
[silencedetect @ 0x14cf2a0] silence_end: 51.0145 | silence_duration: -0.00841667
[silencedetect @ 0x14cf2a0] silence_start: 54.0227
[silencedetect @ 0x14cf2a0] silence_end: 54.0253 | silence_duration: 0.00254167
[silencedetect @ 0x14cf2a0] silence_start: 54.026
[silencedetect @ 0x14cf2a0] silence_end: 54.0286 | silence_duration: 0.002625
[silencedetect @ 0x14cf2a0] silence_start: 54.0073
[silencedetect @ 0x14cf2a0] silence_end: 54.0141 | silence_duration: 0.0068125
[silencedetect @ 0x14cf2a0] silence_start: 60.0213
size=N/A time=00:01:00.02 bitrate=N/A speed= 741x    
video:0kB audio:11360kB subtitle:0kB other streams:0kB global headers:0kB muxing overhead: unknown
[silencedetect @ 0x14cf2a0] silence_end: 60.0293 | silence_duration: 0.008
Aborted()
```

#### b / Safari / 回2 / 成功 / 397 ms

```json
{
 "item": "b",
 "mode": "Safari",
 "run": 2,
 "startedAt": "2026-12-05T14:19:18.591Z",
 "ok": true,
 "ms": 397,
 "args": "-f concat -safe 0 -i list.txt -map 0 -c copy -movflags +faststart out_b.mp4",
 "streamCopy": {
  "video": true,
  "audio": true
 },
 "expectedTotalMs": 60000,
 "segments": 20,
 "outBytes": 61086735,
 "durationError": {
  "video": {
   "ms": 0,
   "frames": 0
  },
  "videoByFrames": {
   "ms": 0,
   "frames": 0
  },
  "videoPresentedExclEmptyEdit": {
   "ms": 0,
   "frames": 0
  },
  "audioPresented": {
   "ms": 22,
   "frames": 0.66
  },
  "audioMediaRaw": {
   "ms": 21.33,
   "frames": 0.64
  },
  "movie": {
   "ms": 22,
   "frames": 0.66
  }
 },
 "judgedOn": "映像トラック（mdhd尺＝フレーム数×フレーム間隔）。音声・movie尺は記録のみ（指示書更新版6章b）",
 "avOffset": {
  "videoLeadingEmptyMs": 21,
  "audioLeadingEmptyMs": 0
 },
 "videoCfr": true,
 "videoFps": 30,
 "summary": "copy(v/a)=true/true 映像1800f 映像尺誤差=0ms(0f) 音声尺誤差=22ms 映像頭の空き=21ms 境界無音max=12ms",
 "endedAt": "2026-12-05T14:19:19.076Z",
 "wentBackground": false
}
```

boundarySilence:
```json
[{"boundary": "1|2", "atMs": 3000, "silenceMs": 0, "intervals": [{"startMs": 3021.33, "endMs": 3015.87}]}, {"boundary": "2|3", "atMs": 6000, "silenceMs": 0, "intervals": [{"startMs": 6024.1, "endMs": 6013.35}]}, {"boundary": "3|4", "atMs": 9000, "silenceMs": 0, "intervals": []}, {"boundary": "4|5", "atMs": 12000, "silenceMs": 0, "intervals": [{"startMs": 12021.4, "endMs": 12014.5}]}, {"boundary": "5|6", "atMs": 15000, "silenceMs": 0, "intervals": [{"startMs": 15022, "endMs": 15014.6}]}, {"boundary": "6|7", "atMs": 18000, "silenceMs": 2.8, "intervals": [{"startMs": 18024.4, "endMs": 18009}, {"startMs": 18012.1, "endMs": 18014.9}]}, {"boundary": "7|8", "atMs": 21000, "silenceMs": 0, "intervals": []}, {"boundary": "8|9", "atMs": 24000, "silenceMs": 0, "intervals": [{"startMs": 24021.3, "endMs": 24017.4}]}, {"boundary": "9|10", "atMs": 27000, "silenceMs": 0, "intervals": [{"startMs": 27022.2, "endMs": 27016.1}]}, {"boundary": "10|11", "atMs": 30000, "silenceMs": 3.4, "intervals": [{"startMs": 30006.5, "endMs": 30009.9}]}, {"boundary": "11|12", "atMs": 33000, "silenceMs": 0, "intervals": []}, {"boundary": "12|13", "atMs": 36000, "silenceMs": 0, "intervals": [{"startMs": 36021.3, "endMs": 36017.2}]}, {"boundary": "13|14", "atMs": 39000, "silenceMs": 0, "intervals": [{"startMs": 39021.3, "endMs": 39014.2}]}, {"boundary": "14|15", "atMs": 42000, "silenceMs": 3.1, "intervals": [{"startMs": 42023.7, "endMs": 42026.8}, {"startMs": 42027.3, "endMs": 42012.1}]}, {"boundary": "15|16", "atMs": 45000, "silenceMs": 4.7, "intervals": [{"startMs": 45010.5, "endMs": 45012.9}, {"startMs": 45013.2, "endMs": 45015.5}]}, {"boundary": "16|17", "atMs": 48000, "silenceMs": 0, "intervals": [{"startMs": 48021.4, "endMs": 48015.9}]}, {"boundary": "17|18", "atMs": 51000, "silenceMs": 0, "intervals": [{"startMs": 51022.9, "endMs": 51014.5}]}, {"boundary": "18|19", "atMs": 54000, "silenceMs": 12, "intervals": [{"startMs": 54022.7, "endMs": 54025.3}, {"startMs": 54026, "endMs": 54028.6}, {"startMs": 54007.3, "endMs": 54014.1}]}, {"boundary": "19|20", "atMs": 57000, "silenceMs": 0, "intervals": []}]
```

silenceAll:
```json
[{"startMs": 0, "endMs": 6.96}, {"startMs": 3021.33, "endMs": 3015.87}, {"startMs": 6024.1, "endMs": 6013.35}, {"startMs": 12021.4, "endMs": 12014.5}, {"startMs": 15022, "endMs": 15014.6}, {"startMs": 18024.4, "endMs": 18009}, {"startMs": 18012.1, "endMs": 18014.9}, {"startMs": 24021.3, "endMs": 24017.4}, {"startMs": 27022.2, "endMs": 27016.1}, {"startMs": 30006.5, "endMs": 30009.9}, {"startMs": 36021.3, "endMs": 36017.2}, {"startMs": 39021.3, "endMs": 39014.2}, {"startMs": 42023.7, "endMs": 42026.8}, {"startMs": 42027.3, "endMs": 42012.1}, {"startMs": 45010.5, "endMs": 45012.9}, {"startMs": 45013.2, "endMs": 45015.5}, {"startMs": 48021.4, "endMs": 48015.9}, {"startMs": 51022.9, "endMs": 51014.5}, {"startMs": 54022.7, "endMs": 54025.3}, {"startMs": 54026, "endMs": 54028.6}, {"startMs": 54007.3, "endMs": 54014.1}, {"startMs": 60021.3, "endMs": 60029.3}]
```

silenceRaw:
```json
["[silencedetect @ 0x152c3e0] silence_start: 0", "[silencedetect @ 0x152c3e0] silence_end: 0.00695833 | silence_duration: 0.00695833", "[silencedetect @ 0x152c3e0] silence_start: 3.02133", "[silencedetect @ 0x152c3e0] silence_end: 3.01587 | silence_duration: -0.00545833", "[silencedetect @ 0x152c3e0] silence_start: 6.0241", "[silencedetect @ 0x152c3e0] silence_end: 6.01335 | silence_duration: -0.01075", "[silencedetect @ 0x152c3e0] silence_start: 12.0214", "[silencedetect @ 0x152c3e0] silence_end: 12.0145 | silence_duration: -0.006875", "[silencedetect @ 0x152c3e0] silence_start: 15.022", "[silencedetect @ 0x152c3e0] silence_end: 15.0146 | silence_duration: -0.00733333", "[silencedetect @ 0x152c3e0] silence_start: 18.0244", "[silencedetect @ 0x152c3e0] silence_end: 18.009 | silence_duration: -0.0154583", "[silencedetect @ 0x152c3e0] silence_start: 18.0121", "[silencedetect @ 0x152c3e0] silence_end: 18.0149 | silence_duration: 0.00279167", "[silencedetect @ 0x152c3e0] silence_start: 24.0213", "[silencedetect @ 0x152c3e0] silence_end: 24.0174 | silence_duration: -0.0039375", "[silencedetect @ 0x152c3e0] silence_start: 27.0222", "[silencedetect @ 0x152c3e0] silence_end: 27.0161 | silence_duration: -0.00602083", "[silencedetect @ 0x152c3e0] silence_start: 30.0065", "[silencedetect @ 0x152c3e0] silence_end: 30.0099 | silence_duration: 0.0033125", "[silencedetect @ 0x152c3e0] silence_start: 36.0213", "[silencedetect @ 0x152c3e0] silence_end: 36.0172 | silence_duration: -0.00408333", "[silencedetect @ 0x152c3e0] silence_start: 39.0213", "[silencedetect @ 0x152c3e0] silence_end: 39.0142 | silence_duration: -0.00710417", "[silencedetect @ 0x152c3e0] silence_start: 42.0237", "[silencedetect @ 0x152c3e0] silence_end: 42.0268 | silence_duration: 0.0030625", "[silencedetect @ 0x152c3e0] silence_start: 42.0273", "[silencedetect @ 0x152c3e0] silence_end: 42.0121 | silence_duration: -0.0151875", "[silencedetect @ 0x152c3e0] silence_start: 45.0105", "[silencedetect @ 0x152c3e0] silence_end: 45.0129 | silence_duration: 0.00239583", "[silencedetect @ 0x152c3e0] silence_start: 45.0132", "[silencedetect @ 0x152c3e0] silence_end: 45.0155 | silence_duration: 0.00229167", "[silencedetect @ 0x152c3e0] silence_start: 48.0214", "[silencedetect @ 0x152c3e0] silence_end: 48.0159 | silence_duration: -0.0055", "[silencedetect @ 0x152c3e0] silence_start: 51.0229", "[silencedetect @ 0x152c3e0] silence_end: 51.0145 | silence_duration: -0.00841667", "[silencedetect @ 0x152c3e0] silence_start: 54.0227", "[silencedetect @ 0x152c3e0] silence_end: 54.0253 | silence_duration: 0.00254167", "[silencedetect @ 0x152c3e0] silence_start: 54.026", "[silencedetect @ 0x152c3e0] silence_end: 54.0286 | silence_duration: 0.002625", "[silencedetect @ 0x152c3e0] silence_start: 54.0073", "[silencedetect @ 0x152c3e0] silence_end: 54.0141 | silence_duration: 0.0068125", "[silencedetect @ 0x152c3e0] silence_start: 60.0213", "[silencedetect @ 0x152c3e0] silence_end: 60.0293 | silence_duration: 0.008"]
```

ffmpegログ（全文）:
```
ffmpeg version 5.1.4 Copyright (c) 2000-2023 the FFmpeg developers
  built with emcc (Emscripten gcc/clang-like replacement + linker emulating GNU ld) 3.1.40 (5c27e79dd0a9c4e27ef2326841698cdd4f6b5784)
  configuration: --target-os=none --arch=x86_32 --enable-cross-compile --disable-asm --disable-stripping --disable-programs --disable-doc --disable-debug --disable-runtime-cpudetect --disable-autodetect --nm=emnm --ar=emar --ranlib=emranlib --cc=emcc --cxx=em++ --objcc=emcc --dep-cc=emcc --extra-cflags='-I/opt/include -O3 -msimd128' --extra-cxxflags='-I/opt/include -O3 -msimd128' --disable-pthreads --disable-w32threads --disable-os2threads --enable-gpl --enable-libx264 --enable-libx265 --enable-libvpx --enable-libmp3lame --enable-libtheora --enable-libvorbis --enable-libopus --enable-zlib --enable-libwebp --enable-libfreetype --enable-libfribidi --enable-libass --enable-libzimg
  libavutil      57. 28.100 / 57. 28.100
  libavcodec     59. 37.100 / 59. 37.100
  libavformat    59. 27.100 / 59. 27.100
  libavdevice    59.  7.100 / 59.  7.100
  libavfilter     8. 44.100 /  8. 44.100
  libswscale      6.  7.100 /  6.  7.100
  libswresample   4.  7.100 /  4.  7.100
  libpostproc    56.  6.100 / 56.  6.100
[mov,mp4,m4a,3gp,3g2,mj2 @ 0xebf6f0] Auto-inserting h264_mp4toannexb bitstream filter
Input #0, concat, from 'list.txt':
  Duration: N/A, start: -0.021333, bitrate: 8420 kb/s
  Stream #0:0(und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], 8291 kb/s, 30 fps, 30 tbr, 15360 tbn
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc60.31.102 libx264
  Stream #0:1(und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 128 kb/s
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
Output #0, mp4, to 'out_b.mp4':
  Metadata:
    encoder         : Lavf59.27.100
  Stream #0:0(und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], q=2-31, 8291 kb/s, 30 fps, 30 tbr, 15360 tbn
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc60.31.102 libx264
  Stream #0:1(und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 128 kb/s
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
Stream mapping:
  Stream #0:0 -> #0:0 (copy)
  Stream #0:1 -> #0:1 (copy)
frame=    1 fps=0.0 q=-1.0 size=       0kB time=00:00:00.00 bitrate=N/A speed=N/A    
[mov,mp4,m4a,3gp,3g2,mj2 @ 0xfe8300] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x14ff930] Non-monotonous DTS in output stream 0:1; previous: 144384, current: 144000; changing to 144385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0xebf8e0] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x14ff930] Non-monotonous DTS in output stream 0:1; previous: 288384, current: 288000; changing to 288385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x14cfab0] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x14ff930] Non-monotonous DTS in output stream 0:1; previous: 432384, current: 432000; changing to 432385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0xfe88e0] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x14ff930] Non-monotonous DTS in output stream 0:1; previous: 576384, current: 576000; changing to 576385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0xf9f170] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x14ff930] Non-monotonous DTS in output stream 0:1; previous: 720384, current: 720000; changing to 720385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0xf9f150] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x14ff930] Non-monotonous DTS in output stream 0:1; previous: 864384, current: 864000; changing to 864385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0xf9f130] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x14ff930] Non-monotonous DTS in output stream 0:1; previous: 1008384, current: 1008000; changing to 1008385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0xebf430] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x14ff930] Non-monotonous DTS in output stream 0:1; previous: 1152384, current: 1152000; changing to 1152385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0xebf430] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x14ff930] Non-monotonous DTS in output stream 0:1; previous: 1296384, current: 1296000; changing to 1296385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0xebf430] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x14ff930] Non-monotonous DTS in output stream 0:1; previous: 1440384, current: 1440000; changing to 1440385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0xebf430] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x14ff930] Non-monotonous DTS in output stream 0:1; previous: 1584384, current: 1584000; changing to 1584385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0xebf430] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x14ff930] Non-monotonous DTS in output stream 0:1; previous: 1728384, current: 1728000; changing to 1728385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0xebf430] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x14ff930] Non-monotonous DTS in output stream 0:1; previous: 1872384, current: 1872000; changing to 1872385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0xf9f570] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x14ff930] Non-monotonous DTS in output stream 0:1; previous: 2016384, current: 2016000; changing to 2016385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0xf9f570] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x14ff930] Non-monotonous DTS in output stream 0:1; previous: 2160384, current: 2160000; changing to 2160385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0xf9f570] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x14ff930] Non-monotonous DTS in output stream 0:1; previous: 2304384, current: 2304000; changing to 2304385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0xf9f570] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x14ff930] Non-monotonous DTS in output stream 0:1; previous: 2448384, current: 2448000; changing to 2448385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0xf9f570] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x14ff930] Non-monotonous DTS in output stream 0:1; previous: 2592384, current: 2592000; changing to 2592385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0xf4ddc0] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x14ff930] Non-monotonous DTS in output stream 0:1; previous: 2736384, current: 2736000; changing to 2736385. This may result in incorrect timestamps in the output file.
[mp4 @ 0x14ff930] Starting second pass: moving the moov atom to the beginning of the file
frame= 1800 fps=0.0 q=-1.0 Lsize=   59655kB time=00:01:00.02 bitrate=8140.9kbits/s speed= 174x    
video:58642kB audio:946kB subtitle:0kB other streams:0kB global headers:0kB muxing overhead: 0.111508%
Aborted()
ffmpeg version 5.1.4 Copyright (c) 2000-2023 the FFmpeg developers
  built with emcc (Emscripten gcc/clang-like replacement + linker emulating GNU ld) 3.1.40 (5c27e79dd0a9c4e27ef2326841698cdd4f6b5784)
  configuration: --target-os=none --arch=x86_32 --enable-cross-compile --disable-asm --disable-stripping --disable-programs --disable-doc --disable-debug --disable-runtime-cpudetect --disable-autodetect --nm=emnm --ar=emar --ranlib=emranlib --cc=emcc --cxx=em++ --objcc=emcc --dep-cc=emcc --extra-cflags='-I/opt/include -O3 -msimd128' --extra-cxxflags='-I/opt/include -O3 -msimd128' --disable-pthreads --disable-w32threads --disable-os2threads --enable-gpl --enable-libx264 --enable-libx265 --enable-libvpx --enable-libmp3lame --enable-libtheora --enable-libvorbis --enable-libopus --enable-zlib --enable-libwebp --enable-libfreetype --enable-libfribidi --enable-libass --enable-libzimg
  libavutil      57. 28.100 / 57. 28.100
  libavcodec     59. 37.100 / 59. 37.100
  libavformat    59. 27.100 / 59. 27.100
  libavdevice    59.  7.100 / 59.  7.100
  libavfilter     8. 44.100 /  8. 44.100
  libswscale      6.  7.100 /  6.  7.100
  libswresample   4.  7.100 /  4.  7.100
  libpostproc    56.  6.100 / 56.  6.100
Input #0, mov,mp4,m4a,3gp,3g2,mj2, from 'out_b.mp4':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Duration: 00:01:00.02, start: 0.000000, bitrate: 8141 kb/s
  Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], 8006 kb/s, 30 fps, 30 tbr, 15360 tbn (default)
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc60.31.102 libx264
  Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 129 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
Stream mapping:
  Stream #0:1 -> #0:0 (aac (native) -> pcm_s16le (native))
[silencedetect @ 0x152c3e0] silence_start: 0
[silencedetect @ 0x152c3e0] silence_end: 0.00695833 | silence_duration: 0.00695833
Output #0, null, to 'pipe:':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Stream #0:0(und): Audio: pcm_s16le, 48000 Hz, stereo, s16, 1536 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc59.37.100 pcm_s16le
[silencedetect @ 0x152c3e0] silence_start: 3.02133
[silencedetect @ 0x152c3e0] silence_end: 3.01587 | silence_duration: -0.00545833
[silencedetect @ 0x152c3e0] silence_start: 6.0241
[silencedetect @ 0x152c3e0] silence_end: 6.01335 | silence_duration: -0.01075
[silencedetect @ 0x152c3e0] silence_start: 12.0214
[silencedetect @ 0x152c3e0] silence_end: 12.0145 | silence_duration: -0.006875
[silencedetect @ 0x152c3e0] silence_start: 15.022
[silencedetect @ 0x152c3e0] silence_end: 15.0146 | silence_duration: -0.00733333
[silencedetect @ 0x152c3e0] silence_start: 18.0244
[silencedetect @ 0x152c3e0] silence_end: 18.009 | silence_duration: -0.0154583
[silencedetect @ 0x152c3e0] silence_start: 18.0121
[silencedetect @ 0x152c3e0] silence_end: 18.0149 | silence_duration: 0.00279167
[silencedetect @ 0x152c3e0] silence_start: 24.0213
[silencedetect @ 0x152c3e0] silence_end: 24.0174 | silence_duration: -0.0039375
[silencedetect @ 0x152c3e0] silence_start: 27.0222
[silencedetect @ 0x152c3e0] silence_end: 27.0161 | silence_duration: -0.00602083
[silencedetect @ 0x152c3e0] silence_start: 30.0065
[silencedetect @ 0x152c3e0] silence_end: 30.0099 | silence_duration: 0.0033125
[silencedetect @ 0x152c3e0] silence_start: 36.0213
[silencedetect @ 0x152c3e0] silence_end: 36.0172 | silence_duration: -0.00408333
[silencedetect @ 0x152c3e0] silence_start: 39.0213
[silencedetect @ 0x152c3e0] silence_end: 39.0142 | silence_duration: -0.00710417
[silencedetect @ 0x152c3e0] silence_start: 42.0237
[silencedetect @ 0x152c3e0] silence_end: 42.0268 | silence_duration: 0.0030625
[silencedetect @ 0x152c3e0] silence_start: 42.0273
[silencedetect @ 0x152c3e0] silence_end: 42.0121 | silence_duration: -0.0151875
[silencedetect @ 0x152c3e0] silence_start: 45.0105
[silencedetect @ 0x152c3e0] silence_end: 45.0129 | silence_duration: 0.00239583
[silencedetect @ 0x152c3e0] silence_start: 45.0132
[silencedetect @ 0x152c3e0] silence_end: 45.0155 | silence_duration: 0.00229167
[silencedetect @ 0x152c3e0] silence_start: 48.0214
[silencedetect @ 0x152c3e0] silence_end: 48.0159 | silence_duration: -0.0055
[silencedetect @ 0x152c3e0] silence_start: 51.0229
[silencedetect @ 0x152c3e0] silence_end: 51.0145 | silence_duration: -0.00841667
[silencedetect @ 0x152c3e0] silence_start: 54.0227
[silencedetect @ 0x152c3e0] silence_end: 54.0253 | silence_duration: 0.00254167
[silencedetect @ 0x152c3e0] silence_start: 54.026
[silencedetect @ 0x152c3e0] silence_end: 54.0286 | silence_duration: 0.002625
[silencedetect @ 0x152c3e0] silence_start: 54.0073
[silencedetect @ 0x152c3e0] silence_end: 54.0141 | silence_duration: 0.0068125
[silencedetect @ 0x152c3e0] silence_start: 60.0213
size=N/A time=00:01:00.02 bitrate=N/A speed=1.03e+03x    
video:0kB audio:11360kB subtitle:0kB other streams:0kB global headers:0kB muxing overhead: unknown
[silencedetect @ 0x152c3e0] silence_end: 60.0293 | silence_duration: 0.008
Aborted()
```

#### b / Safari / 回3 / 成功 / 395 ms

```json
{
 "item": "b",
 "mode": "Safari",
 "run": 3,
 "startedAt": "2026-12-05T14:19:19.076Z",
 "ok": true,
 "ms": 395,
 "args": "-f concat -safe 0 -i list.txt -map 0 -c copy -movflags +faststart out_b.mp4",
 "streamCopy": {
  "video": true,
  "audio": true
 },
 "expectedTotalMs": 60000,
 "segments": 20,
 "outBytes": 61086735,
 "durationError": {
  "video": {
   "ms": 0,
   "frames": 0
  },
  "videoByFrames": {
   "ms": 0,
   "frames": 0
  },
  "videoPresentedExclEmptyEdit": {
   "ms": 0,
   "frames": 0
  },
  "audioPresented": {
   "ms": 22,
   "frames": 0.66
  },
  "audioMediaRaw": {
   "ms": 21.33,
   "frames": 0.64
  },
  "movie": {
   "ms": 22,
   "frames": 0.66
  }
 },
 "judgedOn": "映像トラック（mdhd尺＝フレーム数×フレーム間隔）。音声・movie尺は記録のみ（指示書更新版6章b）",
 "avOffset": {
  "videoLeadingEmptyMs": 21,
  "audioLeadingEmptyMs": 0
 },
 "videoCfr": true,
 "videoFps": 30,
 "summary": "copy(v/a)=true/true 映像1800f 映像尺誤差=0ms(0f) 音声尺誤差=22ms 映像頭の空き=21ms 境界無音max=12ms",
 "endedAt": "2026-12-05T14:19:19.565Z",
 "wentBackground": false
}
```

boundarySilence:
```json
[{"boundary": "1|2", "atMs": 3000, "silenceMs": 0, "intervals": [{"startMs": 3021.33, "endMs": 3015.87}]}, {"boundary": "2|3", "atMs": 6000, "silenceMs": 0, "intervals": [{"startMs": 6024.1, "endMs": 6013.35}]}, {"boundary": "3|4", "atMs": 9000, "silenceMs": 0, "intervals": []}, {"boundary": "4|5", "atMs": 12000, "silenceMs": 0, "intervals": [{"startMs": 12021.4, "endMs": 12014.5}]}, {"boundary": "5|6", "atMs": 15000, "silenceMs": 0, "intervals": [{"startMs": 15022, "endMs": 15014.6}]}, {"boundary": "6|7", "atMs": 18000, "silenceMs": 2.8, "intervals": [{"startMs": 18024.4, "endMs": 18009}, {"startMs": 18012.1, "endMs": 18014.9}]}, {"boundary": "7|8", "atMs": 21000, "silenceMs": 0, "intervals": []}, {"boundary": "8|9", "atMs": 24000, "silenceMs": 0, "intervals": [{"startMs": 24021.3, "endMs": 24017.4}]}, {"boundary": "9|10", "atMs": 27000, "silenceMs": 0, "intervals": [{"startMs": 27022.2, "endMs": 27016.1}]}, {"boundary": "10|11", "atMs": 30000, "silenceMs": 3.4, "intervals": [{"startMs": 30006.5, "endMs": 30009.9}]}, {"boundary": "11|12", "atMs": 33000, "silenceMs": 0, "intervals": []}, {"boundary": "12|13", "atMs": 36000, "silenceMs": 0, "intervals": [{"startMs": 36021.3, "endMs": 36017.2}]}, {"boundary": "13|14", "atMs": 39000, "silenceMs": 0, "intervals": [{"startMs": 39021.3, "endMs": 39014.2}]}, {"boundary": "14|15", "atMs": 42000, "silenceMs": 3.1, "intervals": [{"startMs": 42023.7, "endMs": 42026.8}, {"startMs": 42027.3, "endMs": 42012.1}]}, {"boundary": "15|16", "atMs": 45000, "silenceMs": 4.7, "intervals": [{"startMs": 45010.5, "endMs": 45012.9}, {"startMs": 45013.2, "endMs": 45015.5}]}, {"boundary": "16|17", "atMs": 48000, "silenceMs": 0, "intervals": [{"startMs": 48021.4, "endMs": 48015.9}]}, {"boundary": "17|18", "atMs": 51000, "silenceMs": 0, "intervals": [{"startMs": 51022.9, "endMs": 51014.5}]}, {"boundary": "18|19", "atMs": 54000, "silenceMs": 12, "intervals": [{"startMs": 54022.7, "endMs": 54025.3}, {"startMs": 54026, "endMs": 54028.6}, {"startMs": 54007.3, "endMs": 54014.1}]}, {"boundary": "19|20", "atMs": 57000, "silenceMs": 0, "intervals": []}]
```

silenceAll:
```json
[{"startMs": 0, "endMs": 6.96}, {"startMs": 3021.33, "endMs": 3015.87}, {"startMs": 6024.1, "endMs": 6013.35}, {"startMs": 12021.4, "endMs": 12014.5}, {"startMs": 15022, "endMs": 15014.6}, {"startMs": 18024.4, "endMs": 18009}, {"startMs": 18012.1, "endMs": 18014.9}, {"startMs": 24021.3, "endMs": 24017.4}, {"startMs": 27022.2, "endMs": 27016.1}, {"startMs": 30006.5, "endMs": 30009.9}, {"startMs": 36021.3, "endMs": 36017.2}, {"startMs": 39021.3, "endMs": 39014.2}, {"startMs": 42023.7, "endMs": 42026.8}, {"startMs": 42027.3, "endMs": 42012.1}, {"startMs": 45010.5, "endMs": 45012.9}, {"startMs": 45013.2, "endMs": 45015.5}, {"startMs": 48021.4, "endMs": 48015.9}, {"startMs": 51022.9, "endMs": 51014.5}, {"startMs": 54022.7, "endMs": 54025.3}, {"startMs": 54026, "endMs": 54028.6}, {"startMs": 54007.3, "endMs": 54014.1}, {"startMs": 60021.3, "endMs": 60029.3}]
```

silenceRaw:
```json
["[silencedetect @ 0x15cc4a0] silence_start: 0", "[silencedetect @ 0x15cc4a0] silence_end: 0.00695833 | silence_duration: 0.00695833", "[silencedetect @ 0x15cc4a0] silence_start: 3.02133", "[silencedetect @ 0x15cc4a0] silence_end: 3.01587 | silence_duration: -0.00545833", "[silencedetect @ 0x15cc4a0] silence_start: 6.0241", "[silencedetect @ 0x15cc4a0] silence_end: 6.01335 | silence_duration: -0.01075", "[silencedetect @ 0x15cc4a0] silence_start: 12.0214", "[silencedetect @ 0x15cc4a0] silence_end: 12.0145 | silence_duration: -0.006875", "[silencedetect @ 0x15cc4a0] silence_start: 15.022", "[silencedetect @ 0x15cc4a0] silence_end: 15.0146 | silence_duration: -0.00733333", "[silencedetect @ 0x15cc4a0] silence_start: 18.0244", "[silencedetect @ 0x15cc4a0] silence_end: 18.009 | silence_duration: -0.0154583", "[silencedetect @ 0x15cc4a0] silence_start: 18.0121", "[silencedetect @ 0x15cc4a0] silence_end: 18.0149 | silence_duration: 0.00279167", "[silencedetect @ 0x15cc4a0] silence_start: 24.0213", "[silencedetect @ 0x15cc4a0] silence_end: 24.0174 | silence_duration: -0.0039375", "[silencedetect @ 0x15cc4a0] silence_start: 27.0222", "[silencedetect @ 0x15cc4a0] silence_end: 27.0161 | silence_duration: -0.00602083", "[silencedetect @ 0x15cc4a0] silence_start: 30.0065", "[silencedetect @ 0x15cc4a0] silence_end: 30.0099 | silence_duration: 0.0033125", "[silencedetect @ 0x15cc4a0] silence_start: 36.0213", "[silencedetect @ 0x15cc4a0] silence_end: 36.0172 | silence_duration: -0.00408333", "[silencedetect @ 0x15cc4a0] silence_start: 39.0213", "[silencedetect @ 0x15cc4a0] silence_end: 39.0142 | silence_duration: -0.00710417", "[silencedetect @ 0x15cc4a0] silence_start: 42.0237", "[silencedetect @ 0x15cc4a0] silence_end: 42.0268 | silence_duration: 0.0030625", "[silencedetect @ 0x15cc4a0] silence_start: 42.0273", "[silencedetect @ 0x15cc4a0] silence_end: 42.0121 | silence_duration: -0.0151875", "[silencedetect @ 0x15cc4a0] silence_start: 45.0105", "[silencedetect @ 0x15cc4a0] silence_end: 45.0129 | silence_duration: 0.00239583", "[silencedetect @ 0x15cc4a0] silence_start: 45.0132", "[silencedetect @ 0x15cc4a0] silence_end: 45.0155 | silence_duration: 0.00229167", "[silencedetect @ 0x15cc4a0] silence_start: 48.0214", "[silencedetect @ 0x15cc4a0] silence_end: 48.0159 | silence_duration: -0.0055", "[silencedetect @ 0x15cc4a0] silence_start: 51.0229", "[silencedetect @ 0x15cc4a0] silence_end: 51.0145 | silence_duration: -0.00841667", "[silencedetect @ 0x15cc4a0] silence_start: 54.0227", "[silencedetect @ 0x15cc4a0] silence_end: 54.0253 | silence_duration: 0.00254167", "[silencedetect @ 0x15cc4a0] silence_start: 54.026", "[silencedetect @ 0x15cc4a0] silence_end: 54.0286 | silence_duration: 0.002625", "[silencedetect @ 0x15cc4a0] silence_start: 54.0073", "[silencedetect @ 0x15cc4a0] silence_end: 54.0141 | silence_duration: 0.0068125", "[silencedetect @ 0x15cc4a0] silence_start: 60.0213", "[silencedetect @ 0x15cc4a0] silence_end: 60.0293 | silence_duration: 0.008"]
```

ffmpegログ（全文）:
```
ffmpeg version 5.1.4 Copyright (c) 2000-2023 the FFmpeg developers
  built with emcc (Emscripten gcc/clang-like replacement + linker emulating GNU ld) 3.1.40 (5c27e79dd0a9c4e27ef2326841698cdd4f6b5784)
  configuration: --target-os=none --arch=x86_32 --enable-cross-compile --disable-asm --disable-stripping --disable-programs --disable-doc --disable-debug --disable-runtime-cpudetect --disable-autodetect --nm=emnm --ar=emar --ranlib=emranlib --cc=emcc --cxx=em++ --objcc=emcc --dep-cc=emcc --extra-cflags='-I/opt/include -O3 -msimd128' --extra-cxxflags='-I/opt/include -O3 -msimd128' --disable-pthreads --disable-w32threads --disable-os2threads --enable-gpl --enable-libx264 --enable-libx265 --enable-libvpx --enable-libmp3lame --enable-libtheora --enable-libvorbis --enable-libopus --enable-zlib --enable-libwebp --enable-libfreetype --enable-libfribidi --enable-libass --enable-libzimg
  libavutil      57. 28.100 / 57. 28.100
  libavcodec     59. 37.100 / 59. 37.100
  libavformat    59. 27.100 / 59. 27.100
  libavdevice    59.  7.100 / 59.  7.100
  libavfilter     8. 44.100 /  8. 44.100
  libswscale      6.  7.100 /  6.  7.100
  libswresample   4.  7.100 /  4.  7.100
  libpostproc    56.  6.100 / 56.  6.100
[mov,mp4,m4a,3gp,3g2,mj2 @ 0xebf6f0] Auto-inserting h264_mp4toannexb bitstream filter
Input #0, concat, from 'list.txt':
  Duration: N/A, start: -0.021333, bitrate: 8420 kb/s
  Stream #0:0(und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], 8291 kb/s, 30 fps, 30 tbr, 15360 tbn
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc60.31.102 libx264
  Stream #0:1(und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 128 kb/s
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
Output #0, mp4, to 'out_b.mp4':
  Metadata:
    encoder         : Lavf59.27.100
  Stream #0:0(und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], q=2-31, 8291 kb/s, 30 fps, 30 tbr, 15360 tbn
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc60.31.102 libx264
  Stream #0:1(und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 128 kb/s
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
Stream mapping:
  Stream #0:0 -> #0:0 (copy)
  Stream #0:1 -> #0:1 (copy)
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1518e80] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x151da30] Non-monotonous DTS in output stream 0:1; previous: 144384, current: 144000; changing to 144385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1518e80] Auto-inserting h264_mp4toannexb bitstream filter
frame=  182 fps=0.0 q=-1.0 size=    6144kB time=00:00:06.02 bitrate=8347.9kbits/s speed= 134x    
[mp4 @ 0x151da30] Non-monotonous DTS in output stream 0:1; previous: 288384, current: 288000; changing to 288385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1518e80] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x151da30] Non-monotonous DTS in output stream 0:1; previous: 432384, current: 432000; changing to 432385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0xedee90] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x151da30] Non-monotonous DTS in output stream 0:1; previous: 576384, current: 576000; changing to 576385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1518e80] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x151da30] Non-monotonous DTS in output stream 0:1; previous: 720384, current: 720000; changing to 720385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1518e80] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x151da30] Non-monotonous DTS in output stream 0:1; previous: 864384, current: 864000; changing to 864385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1518e80] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x151da30] Non-monotonous DTS in output stream 0:1; previous: 1008384, current: 1008000; changing to 1008385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1518e80] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x151da30] Non-monotonous DTS in output stream 0:1; previous: 1152384, current: 1152000; changing to 1152385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1518e80] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x151da30] Non-monotonous DTS in output stream 0:1; previous: 1296384, current: 1296000; changing to 1296385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1518e80] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x151da30] Non-monotonous DTS in output stream 0:1; previous: 1440384, current: 1440000; changing to 1440385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1518e80] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x151da30] Non-monotonous DTS in output stream 0:1; previous: 1584384, current: 1584000; changing to 1584385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1518e80] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x151da30] Non-monotonous DTS in output stream 0:1; previous: 1728384, current: 1728000; changing to 1728385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1518e80] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x151da30] Non-monotonous DTS in output stream 0:1; previous: 1872384, current: 1872000; changing to 1872385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x151c2b0] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x151da30] Non-monotonous DTS in output stream 0:1; previous: 2016384, current: 2016000; changing to 2016385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1518e80] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x151da30] Non-monotonous DTS in output stream 0:1; previous: 2160384, current: 2160000; changing to 2160385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1518e80] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x151da30] Non-monotonous DTS in output stream 0:1; previous: 2304384, current: 2304000; changing to 2304385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1518e80] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x151da30] Non-monotonous DTS in output stream 0:1; previous: 2448384, current: 2448000; changing to 2448385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0xf9d030] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x151da30] Non-monotonous DTS in output stream 0:1; previous: 2592384, current: 2592000; changing to 2592385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1518e80] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x151da30] Non-monotonous DTS in output stream 0:1; previous: 2736384, current: 2736000; changing to 2736385. This may result in incorrect timestamps in the output file.
[mp4 @ 0x151da30] Starting second pass: moving the moov atom to the beginning of the file
frame= 1800 fps=0.0 q=-1.0 Lsize=   59655kB time=00:01:00.02 bitrate=8140.9kbits/s speed= 165x    
video:58642kB audio:946kB subtitle:0kB other streams:0kB global headers:0kB muxing overhead: 0.111508%
Aborted()
ffmpeg version 5.1.4 Copyright (c) 2000-2023 the FFmpeg developers
  built with emcc (Emscripten gcc/clang-like replacement + linker emulating GNU ld) 3.1.40 (5c27e79dd0a9c4e27ef2326841698cdd4f6b5784)
  configuration: --target-os=none --arch=x86_32 --enable-cross-compile --disable-asm --disable-stripping --disable-programs --disable-doc --disable-debug --disable-runtime-cpudetect --disable-autodetect --nm=emnm --ar=emar --ranlib=emranlib --cc=emcc --cxx=em++ --objcc=emcc --dep-cc=emcc --extra-cflags='-I/opt/include -O3 -msimd128' --extra-cxxflags='-I/opt/include -O3 -msimd128' --disable-pthreads --disable-w32threads --disable-os2threads --enable-gpl --enable-libx264 --enable-libx265 --enable-libvpx --enable-libmp3lame --enable-libtheora --enable-libvorbis --enable-libopus --enable-zlib --enable-libwebp --enable-libfreetype --enable-libfribidi --enable-libass --enable-libzimg
  libavutil      57. 28.100 / 57. 28.100
  libavcodec     59. 37.100 / 59. 37.100
  libavformat    59. 27.100 / 59. 27.100
  libavdevice    59.  7.100 / 59.  7.100
  libavfilter     8. 44.100 /  8. 44.100
  libswscale      6.  7.100 /  6.  7.100
  libswresample   4.  7.100 /  4.  7.100
  libpostproc    56.  6.100 / 56.  6.100
Input #0, mov,mp4,m4a,3gp,3g2,mj2, from 'out_b.mp4':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Duration: 00:01:00.02, start: 0.000000, bitrate: 8141 kb/s
  Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], 8006 kb/s, 30 fps, 30 tbr, 15360 tbn (default)
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc60.31.102 libx264
  Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 129 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
Stream mapping:
  Stream #0:1 -> #0:0 (aac (native) -> pcm_s16le (native))
[silencedetect @ 0x15cc4a0] silence_start: 0
[silencedetect @ 0x15cc4a0] silence_end: 0.00695833 | silence_duration: 0.00695833
Output #0, null, to 'pipe:':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Stream #0:0(und): Audio: pcm_s16le, 48000 Hz, stereo, s16, 1536 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc59.37.100 pcm_s16le
[silencedetect @ 0x15cc4a0] silence_start: 3.02133
[silencedetect @ 0x15cc4a0] silence_end: 3.01587 | silence_duration: -0.00545833
[silencedetect @ 0x15cc4a0] silence_start: 6.0241
[silencedetect @ 0x15cc4a0] silence_end: 6.01335 | silence_duration: -0.01075
[silencedetect @ 0x15cc4a0] silence_start: 12.0214
[silencedetect @ 0x15cc4a0] silence_end: 12.0145 | silence_duration: -0.006875
[silencedetect @ 0x15cc4a0] silence_start: 15.022
[silencedetect @ 0x15cc4a0] silence_end: 15.0146 | silence_duration: -0.00733333
[silencedetect @ 0x15cc4a0] silence_start: 18.0244
[silencedetect @ 0x15cc4a0] silence_end: 18.009 | silence_duration: -0.0154583
[silencedetect @ 0x15cc4a0] silence_start: 18.0121
[silencedetect @ 0x15cc4a0] silence_end: 18.0149 | silence_duration: 0.00279167
[silencedetect @ 0x15cc4a0] silence_start: 24.0213
[silencedetect @ 0x15cc4a0] silence_end: 24.0174 | silence_duration: -0.0039375
[silencedetect @ 0x15cc4a0] silence_start: 27.0222
[silencedetect @ 0x15cc4a0] silence_end: 27.0161 | silence_duration: -0.00602083
[silencedetect @ 0x15cc4a0] silence_start: 30.0065
[silencedetect @ 0x15cc4a0] silence_end: 30.0099 | silence_duration: 0.0033125
[silencedetect @ 0x15cc4a0] silence_start: 36.0213
[silencedetect @ 0x15cc4a0] silence_end: 36.0172 | silence_duration: -0.00408333
[silencedetect @ 0x15cc4a0] silence_start: 39.0213
[silencedetect @ 0x15cc4a0] silence_end: 39.0142 | silence_duration: -0.00710417
[silencedetect @ 0x15cc4a0] silence_start: 42.0237
[silencedetect @ 0x15cc4a0] silence_end: 42.0268 | silence_duration: 0.0030625
[silencedetect @ 0x15cc4a0] silence_start: 42.0273
[silencedetect @ 0x15cc4a0] silence_end: 42.0121 | silence_duration: -0.0151875
[silencedetect @ 0x15cc4a0] silence_start: 45.0105
[silencedetect @ 0x15cc4a0] silence_end: 45.0129 | silence_duration: 0.00239583
[silencedetect @ 0x15cc4a0] silence_start: 45.0132
[silencedetect @ 0x15cc4a0] silence_end: 45.0155 | silence_duration: 0.00229167
[silencedetect @ 0x15cc4a0] silence_start: 48.0214
[silencedetect @ 0x15cc4a0] silence_end: 48.0159 | silence_duration: -0.0055
[silencedetect @ 0x15cc4a0] silence_start: 51.0229
[silencedetect @ 0x15cc4a0] silence_end: 51.0145 | silence_duration: -0.00841667
[silencedetect @ 0x15cc4a0] silence_start: 54.0227
[silencedetect @ 0x15cc4a0] silence_end: 54.0253 | silence_duration: 0.00254167
[silencedetect @ 0x15cc4a0] silence_start: 54.026
[silencedetect @ 0x15cc4a0] silence_end: 54.0286 | silence_duration: 0.002625
[silencedetect @ 0x15cc4a0] silence_start: 54.0073
[silencedetect @ 0x15cc4a0] silence_end: 54.0141 | silence_duration: 0.0068125
[silencedetect @ 0x15cc4a0] silence_start: 60.0213
size=N/A time=00:01:00.02 bitrate=N/A speed=1.11e+03x    
video:0kB audio:11360kB subtitle:0kB other streams:0kB global headers:0kB muxing overhead: unknown
[silencedetect @ 0x15cc4a0] silence_end: 60.0293 | silence_duration: 0.008
Aborted()
```

#### c / Safari / 回1 / 成功 / 1892 ms

```json
{
 "item": "c",
 "mode": "Safari",
 "run": 1,
 "startedAt": "2026-12-05T14:20:49.541Z",
 "ms": 1892,
 "pass1Ms": 1163,
 "pass2Ms": 729,
 "afterLufs": -16.02,
 "videoCopy": true,
 "args": "-i out_b.mp4 -map 0:v -map 0:a -c:v copy -af loudnorm=I=-16:TP=-1.5:LRA=11:measured_I=-18.97:measured_TP=-11.56:measured_LRA=7.80:measured_thresh=-28.97:offset=-0.25:linear=true:print_format=summary -c:a aac -b:a 128k -ar 48000 -ac 2 -movflags +faststart out_c.mp4",
 "ok": true,
 "summary": "前-18.97 → 後-16.02 LUFS（2パス: 1163+729ms）",
 "endedAt": "2026-12-05T14:20:52.608Z",
 "wentBackground": false
}
```

before:
```json
{"input_i": "-18.97", "input_tp": "-11.56", "input_lra": "7.80", "input_thresh": "-28.97", "output_i": "-15.75", "output_tp": "-8.61", "output_lra": "6.70", "output_thresh": "-25.75", "normalization_type": "dynamic", "target_offset": "-0.25"}
```

after:
```json
{"input_i": "-16.02", "input_tp": "-8.48", "input_lra": "7.90", "input_thresh": "-26.02", "output_i": "-15.75", "output_tp": "-8.70", "output_lra": "6.70", "output_thresh": "-25.75", "normalization_type": "dynamic", "target_offset": "-0.25"}
```

ffmpegログ（全文）:
```
ffmpeg version 5.1.4 Copyright (c) 2000-2023 the FFmpeg developers
  built with emcc (Emscripten gcc/clang-like replacement + linker emulating GNU ld) 3.1.40 (5c27e79dd0a9c4e27ef2326841698cdd4f6b5784)
  configuration: --target-os=none --arch=x86_32 --enable-cross-compile --disable-asm --disable-stripping --disable-programs --disable-doc --disable-debug --disable-runtime-cpudetect --disable-autodetect --nm=emnm --ar=emar --ranlib=emranlib --cc=emcc --cxx=em++ --objcc=emcc --dep-cc=emcc --extra-cflags='-I/opt/include -O3 -msimd128' --extra-cxxflags='-I/opt/include -O3 -msimd128' --disable-pthreads --disable-w32threads --disable-os2threads --enable-gpl --enable-libx264 --enable-libx265 --enable-libvpx --enable-libmp3lame --enable-libtheora --enable-libvorbis --enable-libopus --enable-zlib --enable-libwebp --enable-libfreetype --enable-libfribidi --enable-libass --enable-libzimg
  libavutil      57. 28.100 / 57. 28.100
  libavcodec     59. 37.100 / 59. 37.100
  libavformat    59. 27.100 / 59. 27.100
  libavdevice    59.  7.100 / 59.  7.100
  libavfilter     8. 44.100 /  8. 44.100
  libswscale      6.  7.100 /  6.  7.100
  libswresample   4.  7.100 /  4.  7.100
  libpostproc    56.  6.100 / 56.  6.100
Input #0, mov,mp4,m4a,3gp,3g2,mj2, from 'out_b.mp4':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Duration: 00:01:00.02, start: 0.000000, bitrate: 8141 kb/s
  Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], 8006 kb/s, 30 fps, 30 tbr, 15360 tbn (default)
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc60.31.102 libx264
  Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 129 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
Stream mapping:
  Stream #0:1 -> #0:0 (aac (native) -> pcm_s16le (native))
size=N/A time=-577014:32:22.77 bitrate=N/A speed=N/A    
Output #0, null, to 'pipe:':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Stream #0:0(und): Audio: pcm_s16le, 192000 Hz, stereo, s16, 6144 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc59.37.100 pcm_s16le
size=N/A time=00:00:25.10 bitrate=N/A speed=  50x    
size=N/A time=00:00:52.20 bitrate=N/A speed=52.1x    
size=N/A time=00:01:00.58 bitrate=N/A speed=53.6x    
video:0kB audio:45440kB subtitle:0kB other streams:0kB global headers:0kB muxing overhead: unknown
[Parsed_loudnorm_0 @ 0x15f2ac0] 
{
	"input_i" : "-18.97",
	"input_tp" : "-11.56",
	"input_lra" : "7.80",
	"input_thresh" : "-28.97",
	"output_i" : "-15.75",
	"output_tp" : "-8.61",
	"output_lra" : "6.70",
	"output_thresh" : "-25.75",
	"normalization_type" : "dynamic",
	"target_offset" : "-0.25"
}
Aborted()
ffmpeg version 5.1.4 Copyright (c) 2000-2023 the FFmpeg developers
  built with emcc (Emscripten gcc/clang-like replacement + linker emulating GNU ld) 3.1.40 (5c27e79dd0a9c4e27ef2326841698cdd4f6b5784)
  configuration: --target-os=none --arch=x86_32 --enable-cross-compile --disable-asm --disable-stripping --disable-programs --disable-doc --disable-debug --disable-runtime-cpudetect --disable-autodetect --nm=emnm --ar=emar --ranlib=emranlib --cc=emcc --cxx=em++ --objcc=emcc --dep-cc=emcc --extra-cflags='-I/opt/include -O3 -msimd128' --extra-cxxflags='-I/opt/include -O3 -msimd128' --disable-pthreads --disable-w32threads --disable-os2threads --enable-gpl --enable-libx264 --enable-libx265 --enable-libvpx --enable-libmp3lame --enable-libtheora --enable-libvorbis --enable-libopus --enable-zlib --enable-libwebp --enable-libfreetype --enable-libfribidi --enable-libass --enable-libzimg
  libavutil      57. 28.100 / 57. 28.100
  libavcodec     59. 37.100 / 59. 37.100
  libavformat    59. 27.100 / 59. 27.100
  libavdevice    59.  7.100 / 59.  7.100
  libavfilter     8. 44.100 /  8. 44.100
  libswscale      6.  7.100 /  6.  7.100
  libswresample   4.  7.100 /  4.  7.100
  libpostproc    56.  6.100 / 56.  6.100
Input #0, mov,mp4,m4a,3gp,3g2,mj2, from 'out_b.mp4':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Duration: 00:01:00.02, start: 0.000000, bitrate: 8141 kb/s
  Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], 8006 kb/s, 30 fps, 30 tbr, 15360 tbn (default)
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc60.31.102 libx264
  Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 129 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
Stream mapping:
  Stream #0:0 -> #0:0 (copy)
  Stream #0:1 -> #0:1 (aac (native) -> aac (native))
Output #0, mp4, to 'out_c.mp4':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Stream #0:0(und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], q=2-31, 8006 kb/s, 30 fps, 30 tbr, 15360 tbn (default)
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc60.31.102 libx264
  Stream #0:1(und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 128 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc59.37.100 aac
frame=  839 fps=0.0 q=-1.0 size=   27648kB time=00:00:28.16 bitrate=8043.1kbits/s speed=79.1x    
[mp4 @ 0x155aaf0] Starting second pass: moving the moov atom to the beginning of the file
frame= 1800 fps=0.0 q=-1.0 Lsize=   59657kB time=00:01:00.58 bitrate=8066.4kbits/s speed=84.9x    
video:58642kB audio:949kB subtitle:0kB other streams:0kB global headers:0kB muxing overhead: 0.110526%
[Parsed_loudnorm_0 @ 0x15f3480] 
Input Integrated:    -18.8 LUFS
Input True Peak:     -11.6 dBTP
Input LRA:             6.9 LU
Input Threshold:     -28.8 LUFS

Output Integrated:   -15.8 LUFS
Output True Peak:     -8.7 dBTP
Output LRA:            6.8 LU
Output Threshold:    -25.8 LUFS

Normalization Type:   Linear
Target Offset:        -0.2 LU
[aac @ 0xebcaa0] Qavg: 799.829
Aborted()
ffmpeg version 5.1.4 Copyright (c) 2000-2023 the FFmpeg developers
  built with emcc (Emscripten gcc/clang-like replacement + linker emulating GNU ld) 3.1.40 (5c27e79dd0a9c4e27ef2326841698cdd4f6b5784)
  configuration: --target-os=none --arch=x86_32 --enable-cross-compile --disable-asm --disable-stripping --disable-programs --disable-doc --disable-debug --disable-runtime-cpudetect --disable-autodetect --nm=emnm --ar=emar --ranlib=emranlib --cc=emcc --cxx=em++ --objcc=emcc --dep-cc=emcc --extra-cflags='-I/opt/include -O3 -msimd128' --extra-cxxflags='-I/opt/include -O3 -msimd128' --disable-pthreads --disable-w32threads --disable-os2threads --enable-gpl --enable-libx264 --enable-libx265 --enable-libvpx --enable-libmp3lame --enable-libtheora --enable-libvorbis --enable-libopus --enable-zlib --enable-libwebp --enable-libfreetype --enable-libfribidi --enable-libass --enable-libzimg
  libavutil      57. 28.100 / 57. 28.100
  libavcodec     59. 37.100 / 59. 37.100
  libavformat    59. 27.100 / 59. 27.100
  libavdevice    59.  7.100 / 59.  7.100
  libavfilter     8. 44.100 /  8. 44.100
  libswscale      6.  7.100 /  6.  7.100
  libswresample   4.  7.100 /  4.  7.100
  libpostproc    56.  6.100 / 56.  6.100
Input #0, mov,mp4,m4a,3gp,3g2,mj2, from 'out_c.mp4':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Duration: 00:01:00.59, start: 0.000000, bitrate: 8066 kb/s
  Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], 8006 kb/s, 30 fps, 30 tbr, 15360 tbn (default)
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc60.31.102 libx264
  Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 128 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
Stream mapping:
  Stream #0:1 -> #0:0 (aac (native) -> pcm_s16le (native))
Output #0, null, to 'pipe:':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Stream #0:0(und): Audio: pcm_s16le, 192000 Hz, stereo, s16, 6144 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc59.37.100 pcm_s16le
size=N/A time=00:00:05.50 bitrate=N/A speed=43.3x    
size=N/A time=00:00:31.50 bitrate=N/A speed=50.2x    
size=N/A time=00:00:57.60 bitrate=N/A speed=51.1x    
size=N/A time=00:01:00.58 bitrate=N/A speed=52.4x    
video:0kB audio:45440kB subtitle:0kB other streams:0kB global headers:0kB muxing overhead: unknown
[Parsed_loudnorm_0 @ 0x14cf930] 
{
	"input_i" : "-16.02",
	"input_tp" : "-8.48",
	"input_lra" : "7.90",
	"input_thresh" : "-26.02",
	"output_i" : "-15.75",
	"output_tp" : "-8.70",
	"output_lra" : "6.70",
	"output_thresh" : "-25.75",
	"normalization_type" : "dynamic",
	"target_offset" : "-0.25"
}
Aborted()
```

#### c / Safari / 回2 / 成功 / 1909 ms

```json
{
 "item": "c",
 "mode": "Safari",
 "run": 2,
 "startedAt": "2026-12-05T14:20:52.609Z",
 "ms": 1909,
 "pass1Ms": 1175,
 "pass2Ms": 734,
 "afterLufs": -16.02,
 "videoCopy": true,
 "args": "-i out_b.mp4 -map 0:v -map 0:a -c:v copy -af loudnorm=I=-16:TP=-1.5:LRA=11:measured_I=-18.97:measured_TP=-11.56:measured_LRA=7.80:measured_thresh=-28.97:offset=-0.25:linear=true:print_format=summary -c:a aac -b:a 128k -ar 48000 -ac 2 -movflags +faststart out_c.mp4",
 "ok": true,
 "summary": "前-18.97 → 後-16.02 LUFS（2パス: 1175+734ms）",
 "endedAt": "2026-12-05T14:20:55.703Z",
 "wentBackground": false
}
```

before:
```json
{"input_i": "-18.97", "input_tp": "-11.56", "input_lra": "7.80", "input_thresh": "-28.97", "output_i": "-15.75", "output_tp": "-8.61", "output_lra": "6.70", "output_thresh": "-25.75", "normalization_type": "dynamic", "target_offset": "-0.25"}
```

after:
```json
{"input_i": "-16.02", "input_tp": "-8.48", "input_lra": "7.90", "input_thresh": "-26.02", "output_i": "-15.75", "output_tp": "-8.70", "output_lra": "6.70", "output_thresh": "-25.75", "normalization_type": "dynamic", "target_offset": "-0.25"}
```

ffmpegログ（全文）:
```
ffmpeg version 5.1.4 Copyright (c) 2000-2023 the FFmpeg developers
  built with emcc (Emscripten gcc/clang-like replacement + linker emulating GNU ld) 3.1.40 (5c27e79dd0a9c4e27ef2326841698cdd4f6b5784)
  configuration: --target-os=none --arch=x86_32 --enable-cross-compile --disable-asm --disable-stripping --disable-programs --disable-doc --disable-debug --disable-runtime-cpudetect --disable-autodetect --nm=emnm --ar=emar --ranlib=emranlib --cc=emcc --cxx=em++ --objcc=emcc --dep-cc=emcc --extra-cflags='-I/opt/include -O3 -msimd128' --extra-cxxflags='-I/opt/include -O3 -msimd128' --disable-pthreads --disable-w32threads --disable-os2threads --enable-gpl --enable-libx264 --enable-libx265 --enable-libvpx --enable-libmp3lame --enable-libtheora --enable-libvorbis --enable-libopus --enable-zlib --enable-libwebp --enable-libfreetype --enable-libfribidi --enable-libass --enable-libzimg
  libavutil      57. 28.100 / 57. 28.100
  libavcodec     59. 37.100 / 59. 37.100
  libavformat    59. 27.100 / 59. 27.100
  libavdevice    59.  7.100 / 59.  7.100
  libavfilter     8. 44.100 /  8. 44.100
  libswscale      6.  7.100 /  6.  7.100
  libswresample   4.  7.100 /  4.  7.100
  libpostproc    56.  6.100 / 56.  6.100
Input #0, mov,mp4,m4a,3gp,3g2,mj2, from 'out_b.mp4':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Duration: 00:01:00.02, start: 0.000000, bitrate: 8141 kb/s
  Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], 8006 kb/s, 30 fps, 30 tbr, 15360 tbn (default)
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc60.31.102 libx264
  Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 129 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
Stream mapping:
  Stream #0:1 -> #0:0 (aac (native) -> pcm_s16le (native))
Output #0, null, to 'pipe:':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Stream #0:0(und): Audio: pcm_s16le, 192000 Hz, stereo, s16, 6144 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc59.37.100 pcm_s16le
size=N/A time=00:00:22.20 bitrate=N/A speed=49.2x    
size=N/A time=00:00:48.30 bitrate=N/A speed=50.8x    
size=N/A time=00:01:00.58 bitrate=N/A speed=52.3x    
video:0kB audio:45440kB subtitle:0kB other streams:0kB global headers:0kB muxing overhead: unknown
[Parsed_loudnorm_0 @ 0x1520200] 
{
	"input_i" : "-18.97",
	"input_tp" : "-11.56",
	"input_lra" : "7.80",
	"input_thresh" : "-28.97",
	"output_i" : "-15.75",
	"output_tp" : "-8.61",
	"output_lra" : "6.70",
	"output_thresh" : "-25.75",
	"normalization_type" : "dynamic",
	"target_offset" : "-0.25"
}
Aborted()
ffmpeg version 5.1.4 Copyright (c) 2000-2023 the FFmpeg developers
  built with emcc (Emscripten gcc/clang-like replacement + linker emulating GNU ld) 3.1.40 (5c27e79dd0a9c4e27ef2326841698cdd4f6b5784)
  configuration: --target-os=none --arch=x86_32 --enable-cross-compile --disable-asm --disable-stripping --disable-programs --disable-doc --disable-debug --disable-runtime-cpudetect --disable-autodetect --nm=emnm --ar=emar --ranlib=emranlib --cc=emcc --cxx=em++ --objcc=emcc --dep-cc=emcc --extra-cflags='-I/opt/include -O3 -msimd128' --extra-cxxflags='-I/opt/include -O3 -msimd128' --disable-pthreads --disable-w32threads --disable-os2threads --enable-gpl --enable-libx264 --enable-libx265 --enable-libvpx --enable-libmp3lame --enable-libtheora --enable-libvorbis --enable-libopus --enable-zlib --enable-libwebp --enable-libfreetype --enable-libfribidi --enable-libass --enable-libzimg
  libavutil      57. 28.100 / 57. 28.100
  libavcodec     59. 37.100 / 59. 37.100
  libavformat    59. 27.100 / 59. 27.100
  libavdevice    59.  7.100 / 59.  7.100
  libavfilter     8. 44.100 /  8. 44.100
  libswscale      6.  7.100 /  6.  7.100
  libswresample   4.  7.100 /  4.  7.100
  libpostproc    56.  6.100 / 56.  6.100
Input #0, mov,mp4,m4a,3gp,3g2,mj2, from 'out_b.mp4':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Duration: 00:01:00.02, start: 0.000000, bitrate: 8141 kb/s
  Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], 8006 kb/s, 30 fps, 30 tbr, 15360 tbn (default)
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc60.31.102 libx264
  Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 129 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
Stream mapping:
  Stream #0:0 -> #0:0 (copy)
  Stream #0:1 -> #0:1 (aac (native) -> aac (native))
Output #0, mp4, to 'out_c.mp4':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Stream #0:0(und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], q=2-31, 8006 kb/s, 30 fps, 30 tbr, 15360 tbn (default)
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc60.31.102 libx264
  Stream #0:1(und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 128 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc59.37.100 aac
frame=  650 fps=0.0 q=-1.0 size=   21248kB time=00:00:21.76 bitrate=7999.3kbits/s speed=78.6x    
[mp4 @ 0xebf390] Starting second pass: moving the moov atom to the beginning of the file
frame= 1800 fps=0.0 q=-1.0 Lsize=   59657kB time=00:01:00.58 bitrate=8066.4kbits/s speed=84.4x    
video:58642kB audio:949kB subtitle:0kB other streams:0kB global headers:0kB muxing overhead: 0.110526%
[Parsed_loudnorm_0 @ 0x152c9a0] 
Input Integrated:    -18.8 LUFS
Input True Peak:     -11.6 dBTP
Input LRA:             6.9 LU
Input Threshold:     -28.8 LUFS

Output Integrated:   -15.8 LUFS
Output True Peak:     -8.7 dBTP
Output LRA:            6.8 LU
Output Threshold:    -25.8 LUFS

Normalization Type:   Linear
Target Offset:        -0.2 LU
[aac @ 0x14f2f20] Qavg: 799.829
Aborted()
ffmpeg version 5.1.4 Copyright (c) 2000-2023 the FFmpeg developers
  built with emcc (Emscripten gcc/clang-like replacement + linker emulating GNU ld) 3.1.40 (5c27e79dd0a9c4e27ef2326841698cdd4f6b5784)
  configuration: --target-os=none --arch=x86_32 --enable-cross-compile --disable-asm --disable-stripping --disable-programs --disable-doc --disable-debug --disable-runtime-cpudetect --disable-autodetect --nm=emnm --ar=emar --ranlib=emranlib --cc=emcc --cxx=em++ --objcc=emcc --dep-cc=emcc --extra-cflags='-I/opt/include -O3 -msimd128' --extra-cxxflags='-I/opt/include -O3 -msimd128' --disable-pthreads --disable-w32threads --disable-os2threads --enable-gpl --enable-libx264 --enable-libx265 --enable-libvpx --enable-libmp3lame --enable-libtheora --enable-libvorbis --enable-libopus --enable-zlib --enable-libwebp --enable-libfreetype --enable-libfribidi --enable-libass --enable-libzimg
  libavutil      57. 28.100 / 57. 28.100
  libavcodec     59. 37.100 / 59. 37.100
  libavformat    59. 27.100 / 59. 27.100
  libavdevice    59.  7.100 / 59.  7.100
  libavfilter     8. 44.100 /  8. 44.100
  libswscale      6.  7.100 /  6.  7.100
  libswresample   4.  7.100 /  4.  7.100
  libpostproc    56.  6.100 / 56.  6.100
Input #0, mov,mp4,m4a,3gp,3g2,mj2, from 'out_c.mp4':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Duration: 00:01:00.59, start: 0.000000, bitrate: 8066 kb/s
  Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], 8006 kb/s, 30 fps, 30 tbr, 15360 tbn (default)
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc60.31.102 libx264
  Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 128 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
Stream mapping:
  Stream #0:1 -> #0:0 (aac (native) -> pcm_s16le (native))
Output #0, null, to 'pipe:':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Stream #0:0(und): Audio: pcm_s16le, 192000 Hz, stereo, s16, 6144 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc59.37.100 pcm_s16le
size=N/A time=00:00:01.20 bitrate=N/A speed=27.9x    
size=N/A time=00:00:26.90 bitrate=N/A speed=49.5x    
size=N/A time=00:00:52.70 bitrate=N/A speed=50.5x    
size=N/A time=00:01:00.58 bitrate=N/A speed=51.9x    
video:0kB audio:45440kB subtitle:0kB other streams:0kB global headers:0kB muxing overhead: unknown
[Parsed_loudnorm_0 @ 0x15dc6a0] 
{
	"input_i" : "-16.02",
	"input_tp" : "-8.48",
	"input_lra" : "7.90",
	"input_thresh" : "-26.02",
	"output_i" : "-15.75",
	"output_tp" : "-8.70",
	"output_lra" : "6.70",
	"output_thresh" : "-25.75",
	"normalization_type" : "dynamic",
	"target_offset" : "-0.25"
}
Aborted()
```

#### c / Safari / 回3 / 成功 / 1934 ms

```json
{
 "item": "c",
 "mode": "Safari",
 "run": 3,
 "startedAt": "2026-12-05T14:20:55.703Z",
 "ms": 1934,
 "pass1Ms": 1193,
 "pass2Ms": 741,
 "afterLufs": -16.02,
 "videoCopy": true,
 "args": "-i out_b.mp4 -map 0:v -map 0:a -c:v copy -af loudnorm=I=-16:TP=-1.5:LRA=11:measured_I=-18.97:measured_TP=-11.56:measured_LRA=7.80:measured_thresh=-28.97:offset=-0.25:linear=true:print_format=summary -c:a aac -b:a 128k -ar 48000 -ac 2 -movflags +faststart out_c.mp4",
 "ok": true,
 "summary": "前-18.97 → 後-16.02 LUFS（2パス: 1193+741ms）",
 "endedAt": "2026-12-05T14:20:58.844Z",
 "wentBackground": false
}
```

before:
```json
{"input_i": "-18.97", "input_tp": "-11.56", "input_lra": "7.80", "input_thresh": "-28.97", "output_i": "-15.75", "output_tp": "-8.61", "output_lra": "6.70", "output_thresh": "-25.75", "normalization_type": "dynamic", "target_offset": "-0.25"}
```

after:
```json
{"input_i": "-16.02", "input_tp": "-8.48", "input_lra": "7.90", "input_thresh": "-26.02", "output_i": "-15.75", "output_tp": "-8.70", "output_lra": "6.70", "output_thresh": "-25.75", "normalization_type": "dynamic", "target_offset": "-0.25"}
```

ffmpegログ（全文）:
```
ffmpeg version 5.1.4 Copyright (c) 2000-2023 the FFmpeg developers
  built with emcc (Emscripten gcc/clang-like replacement + linker emulating GNU ld) 3.1.40 (5c27e79dd0a9c4e27ef2326841698cdd4f6b5784)
  configuration: --target-os=none --arch=x86_32 --enable-cross-compile --disable-asm --disable-stripping --disable-programs --disable-doc --disable-debug --disable-runtime-cpudetect --disable-autodetect --nm=emnm --ar=emar --ranlib=emranlib --cc=emcc --cxx=em++ --objcc=emcc --dep-cc=emcc --extra-cflags='-I/opt/include -O3 -msimd128' --extra-cxxflags='-I/opt/include -O3 -msimd128' --disable-pthreads --disable-w32threads --disable-os2threads --enable-gpl --enable-libx264 --enable-libx265 --enable-libvpx --enable-libmp3lame --enable-libtheora --enable-libvorbis --enable-libopus --enable-zlib --enable-libwebp --enable-libfreetype --enable-libfribidi --enable-libass --enable-libzimg
  libavutil      57. 28.100 / 57. 28.100
  libavcodec     59. 37.100 / 59. 37.100
  libavformat    59. 27.100 / 59. 27.100
  libavdevice    59.  7.100 / 59.  7.100
  libavfilter     8. 44.100 /  8. 44.100
  libswscale      6.  7.100 /  6.  7.100
  libswresample   4.  7.100 /  4.  7.100
  libpostproc    56.  6.100 / 56.  6.100
Input #0, mov,mp4,m4a,3gp,3g2,mj2, from 'out_b.mp4':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Duration: 00:01:00.02, start: 0.000000, bitrate: 8141 kb/s
  Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], 8006 kb/s, 30 fps, 30 tbr, 15360 tbn (default)
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc60.31.102 libx264
  Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 129 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
Stream mapping:
  Stream #0:1 -> #0:0 (aac (native) -> pcm_s16le (native))
Output #0, null, to 'pipe:':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Stream #0:0(und): Audio: pcm_s16le, 192000 Hz, stereo, s16, 6144 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc59.37.100 pcm_s16le
size=N/A time=00:00:17.10 bitrate=N/A speed=47.8x    
size=N/A time=00:00:42.80 bitrate=N/A speed=49.9x    
size=N/A time=00:01:00.58 bitrate=N/A speed=51.5x    
video:0kB audio:45440kB subtitle:0kB other streams:0kB global headers:0kB muxing overhead: unknown
[Parsed_loudnorm_0 @ 0x15f3060] 
{
	"input_i" : "-18.97",
	"input_tp" : "-11.56",
	"input_lra" : "7.80",
	"input_thresh" : "-28.97",
	"output_i" : "-15.75",
	"output_tp" : "-8.61",
	"output_lra" : "6.70",
	"output_thresh" : "-25.75",
	"normalization_type" : "dynamic",
	"target_offset" : "-0.25"
}
Aborted()
ffmpeg version 5.1.4 Copyright (c) 2000-2023 the FFmpeg developers
  built with emcc (Emscripten gcc/clang-like replacement + linker emulating GNU ld) 3.1.40 (5c27e79dd0a9c4e27ef2326841698cdd4f6b5784)
  configuration: --target-os=none --arch=x86_32 --enable-cross-compile --disable-asm --disable-stripping --disable-programs --disable-doc --disable-debug --disable-runtime-cpudetect --disable-autodetect --nm=emnm --ar=emar --ranlib=emranlib --cc=emcc --cxx=em++ --objcc=emcc --dep-cc=emcc --extra-cflags='-I/opt/include -O3 -msimd128' --extra-cxxflags='-I/opt/include -O3 -msimd128' --disable-pthreads --disable-w32threads --disable-os2threads --enable-gpl --enable-libx264 --enable-libx265 --enable-libvpx --enable-libmp3lame --enable-libtheora --enable-libvorbis --enable-libopus --enable-zlib --enable-libwebp --enable-libfreetype --enable-libfribidi --enable-libass --enable-libzimg
  libavutil      57. 28.100 / 57. 28.100
  libavcodec     59. 37.100 / 59. 37.100
  libavformat    59. 27.100 / 59. 27.100
  libavdevice    59.  7.100 / 59.  7.100
  libavfilter     8. 44.100 /  8. 44.100
  libswscale      6.  7.100 /  6.  7.100
  libswresample   4.  7.100 /  4.  7.100
  libpostproc    56.  6.100 / 56.  6.100
Input #0, mov,mp4,m4a,3gp,3g2,mj2, from 'out_b.mp4':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Duration: 00:01:00.02, start: 0.000000, bitrate: 8141 kb/s
  Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], 8006 kb/s, 30 fps, 30 tbr, 15360 tbn (default)
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc60.31.102 libx264
  Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 129 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
Stream mapping:
  Stream #0:0 -> #0:0 (copy)
  Stream #0:1 -> #0:1 (aac (native) -> aac (native))
Output #0, mp4, to 'out_c.mp4':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Stream #0:0(und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], q=2-31, 8006 kb/s, 30 fps, 30 tbr, 15360 tbn (default)
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc60.31.102 libx264
  Stream #0:1(und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 128 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc59.37.100 aac
frame=  350 fps=0.0 q=-1.0 size=   11520kB time=00:00:11.64 bitrate=8102.0kbits/s speed=70.6x    
frame= 1656 fps=0.0 q=-1.0 size=   54272kB time=00:00:55.65 bitrate=7987.9kbits/s speed=83.7x    
[mp4 @ 0x155b440] Starting second pass: moving the moov atom to the beginning of the file
frame= 1800 fps=0.0 q=-1.0 Lsize=   59657kB time=00:01:00.58 bitrate=8066.4kbits/s speed=83.6x    
video:58642kB audio:949kB subtitle:0kB other streams:0kB global headers:0kB muxing overhead: 0.110526%
[Parsed_loudnorm_0 @ 0x15f3bf0] 
Input Integrated:    -18.8 LUFS
Input True Peak:     -11.6 dBTP
Input LRA:             6.9 LU
Input Threshold:     -28.8 LUFS

Output Integrated:   -15.8 LUFS
Output True Peak:     -8.7 dBTP
Output LRA:            6.8 LU
Output Threshold:    -25.8 LUFS

Normalization Type:   Linear
Target Offset:        -0.2 LU
[aac @ 0x14ff500] Qavg: 799.829
Aborted()
ffmpeg version 5.1.4 Copyright (c) 2000-2023 the FFmpeg developers
  built with emcc (Emscripten gcc/clang-like replacement + linker emulating GNU ld) 3.1.40 (5c27e79dd0a9c4e27ef2326841698cdd4f6b5784)
  configuration: --target-os=none --arch=x86_32 --enable-cross-compile --disable-asm --disable-stripping --disable-programs --disable-doc --disable-debug --disable-runtime-cpudetect --disable-autodetect --nm=emnm --ar=emar --ranlib=emranlib --cc=emcc --cxx=em++ --objcc=emcc --dep-cc=emcc --extra-cflags='-I/opt/include -O3 -msimd128' --extra-cxxflags='-I/opt/include -O3 -msimd128' --disable-pthreads --disable-w32threads --disable-os2threads --enable-gpl --enable-libx264 --enable-libx265 --enable-libvpx --enable-libmp3lame --enable-libtheora --enable-libvorbis --enable-libopus --enable-zlib --enable-libwebp --enable-libfreetype --enable-libfribidi --enable-libass --enable-libzimg
  libavutil      57. 28.100 / 57. 28.100
  libavcodec     59. 37.100 / 59. 37.100
  libavformat    59. 27.100 / 59. 27.100
  libavdevice    59.  7.100 / 59.  7.100
  libavfilter     8. 44.100 /  8. 44.100
  libswscale      6.  7.100 /  6.  7.100
  libswresample   4.  7.100 /  4.  7.100
  libpostproc    56.  6.100 / 56.  6.100
Input #0, mov,mp4,m4a,3gp,3g2,mj2, from 'out_c.mp4':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Duration: 00:01:00.59, start: 0.000000, bitrate: 8066 kb/s
  Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], 8006 kb/s, 30 fps, 30 tbr, 15360 tbn (default)
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc60.31.102 libx264
  Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 128 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
Stream mapping:
  Stream #0:1 -> #0:0 (aac (native) -> pcm_s16le (native))
Output #0, null, to 'pipe:':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Stream #0:0(und): Audio: pcm_s16le, 192000 Hz, stereo, s16, 6144 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc59.37.100 pcm_s16le
size=N/A time=00:00:20.20 bitrate=N/A speed=47.8x    
size=N/A time=00:00:45.60 bitrate=N/A speed=49.4x    
size=N/A time=00:01:00.58 bitrate=N/A speed=  51x    
video:0kB audio:45440kB subtitle:0kB other streams:0kB global headers:0kB muxing overhead: unknown
[Parsed_loudnorm_0 @ 0x15dccd0] 
{
	"input_i" : "-16.02",
	"input_tp" : "-8.48",
	"input_lra" : "7.90",
	"input_thresh" : "-26.02",
	"output_i" : "-15.75",
	"output_tp" : "-8.70",
	"output_lra" : "6.70",
	"output_thresh" : "-25.75",
	"normalization_type" : "dynamic",
	"target_offset" : "-0.25"
}
Aborted()
```

#### d / Safari / 回1 / 成功 / 181 ms

```json
{
 "item": "d",
 "mode": "Safari",
 "run": 1,
 "startedAt": "2026-12-05T14:21:12.985Z",
 "ms": 181,
 "ok": true,
 "source": "server",
 "zipBytes": 61070118,
 "downloadMs": 5968,
 "fileCount": 21,
 "expectedCount": 21,
 "unzippedBytes": 61121689,
 "summary": "ZIP 61070118 bytes → 21/21 files, 61121689 bytes",
 "endedAt": "2026-12-05T14:21:13.167Z",
 "wentBackground": false
}
```

ffmpegログ（全文）:
```

```

#### d / Safari / 回2 / 成功 / 163 ms

```json
{
 "item": "d",
 "mode": "Safari",
 "run": 2,
 "startedAt": "2026-12-05T14:21:13.167Z",
 "ms": 163,
 "ok": true,
 "source": "server",
 "zipBytes": 61070118,
 "downloadMs": 5968,
 "fileCount": 21,
 "expectedCount": 21,
 "unzippedBytes": 61121689,
 "summary": "ZIP 61070118 bytes → 21/21 files, 61121689 bytes",
 "endedAt": "2026-12-05T14:21:13.331Z",
 "wentBackground": false
}
```

ffmpegログ（全文）:
```

```

#### d / Safari / 回3 / 成功 / 164 ms

```json
{
 "item": "d",
 "mode": "Safari",
 "run": 3,
 "startedAt": "2026-12-05T14:21:13.331Z",
 "ms": 164,
 "ok": true,
 "source": "server",
 "zipBytes": 61070118,
 "downloadMs": 5968,
 "fileCount": 21,
 "expectedCount": 21,
 "unzippedBytes": 61121689,
 "summary": "ZIP 61070118 bytes → 21/21 files, 61121689 bytes",
 "endedAt": "2026-12-05T14:21:13.496Z",
 "wentBackground": false
}
```

ffmpegログ（全文）:
```

```

#### e / Safari / 回1 / 成功 / 5422 ms

```json
{
 "item": "e",
 "mode": "Safari",
 "run": 1,
 "startedAt": "2026-12-05T14:21:24.649Z",
 "ms": 5422,
 "args": "-i seg01.mp4 -filter_complex [0:v]trim=start_frame=15:end_frame=75,setpts=PTS-STARTPTS,format=yuv420p[v];[0:a]atrim=start=0.5:end=2.5,asetpts=PTS-STARTPTS[a] -map [v] -map [a] -c:v libx264 -profile:v high -level:v 4.2 -pix_fmt yuv420p -preset veryfast -crf 20 -r 30 -g 30 -keyint_min 30 -sc_threshold 0 -video_track_timescale 15360 -c:a aac -profile:a aac_low -b:a 128k -ar 48000 -ac 2 -movflags +faststart out_e.mp4",
 "trim": {
  "inFrame": 15,
  "outFrame": 75,
  "fps": 30
 },
 "outBytes": 1475403,
 "frames": 60,
 "wantFrames": 60,
 "frameDiff": 0,
 "videoDurationMs": 2000,
 "videoDurationDiffMs": 0,
 "audioDurationMs": 2000,
 "videoCfr": true,
 "videoFps": 30,
 "summary": "出力60f（指定60f, 差0）映像尺2000.0ms（差0.0ms） High L42 CFR=true",
 "ok": true,
 "endedAt": "2026-12-05T14:21:30.075Z",
 "wentBackground": false
}
```

ffmpegログ（全文）:
```
ffmpeg version 5.1.4 Copyright (c) 2000-2023 the FFmpeg developers
  built with emcc (Emscripten gcc/clang-like replacement + linker emulating GNU ld) 3.1.40 (5c27e79dd0a9c4e27ef2326841698cdd4f6b5784)
  configuration: --target-os=none --arch=x86_32 --enable-cross-compile --disable-asm --disable-stripping --disable-programs --disable-doc --disable-debug --disable-runtime-cpudetect --disable-autodetect --nm=emnm --ar=emar --ranlib=emranlib --cc=emcc --cxx=em++ --objcc=emcc --dep-cc=emcc --extra-cflags='-I/opt/include -O3 -msimd128' --extra-cxxflags='-I/opt/include -O3 -msimd128' --disable-pthreads --disable-w32threads --disable-os2threads --enable-gpl --enable-libx264 --enable-libx265 --enable-libvpx --enable-libmp3lame --enable-libtheora --enable-libvorbis --enable-libopus --enable-zlib --enable-libwebp --enable-libfreetype --enable-libfribidi --enable-libass --enable-libzimg
  libavutil      57. 28.100 / 57. 28.100
  libavcodec     59. 37.100 / 59. 37.100
  libavformat    59. 27.100 / 59. 27.100
  libavdevice    59.  7.100 / 59.  7.100
  libavfilter     8. 44.100 /  8. 44.100
  libswscale      6.  7.100 /  6.  7.100
  libswresample   4.  7.100 /  4.  7.100
  libpostproc    56.  6.100 / 56.  6.100
Input #0, mov,mp4,m4a,3gp,3g2,mj2, from 'seg01.mp4':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf60.16.100
  Duration: 00:00:03.00, start: 0.000000, bitrate: 8433 kb/s
  Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], 8291 kb/s, 30 fps, 30 tbr, 15360 tbn (default)
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc60.31.102 libx264
  Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 128 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
Stream mapping:
  Stream #0:0 (h264) -> trim:default
  Stream #0:1 (aac) -> atrim:default
  format:default -> Stream #0:0 (libx264)
  asetpts:default -> Stream #0:1 (aac)
frame=    0 fps=0.0 q=0.0 size=       0kB time=-577014:32:22.77 bitrate=  -0.0kbits/s speed=N/A    
[libx264 @ 0x15c5780] using SAR=1/1
[libx264 @ 0x15c5780] using cpu capabilities: none!
[libx264 @ 0x15c5780] profile High, level 4.2, 4:2:0, 8-bit
[libx264 @ 0x15c5780] 264 - core 164 - H.264/MPEG-4 AVC codec - Copyleft 2003-2022 - http://www.videolan.org/x264.html - options: cabac=1 ref=1 deblock=1:0:0 analyse=0x3:0x113 me=hex subme=2 psy=1 psy_rd=1.00:0.00 mixed_ref=0 me_range=16 chroma_me=1 trellis=0 8x8dct=1 cqm=0 deadzone=21,11 fast_pskip=1 chroma_qp_offset=0 threads=1 lookahead_threads=1 sliced_threads=0 nr=0 decimate=1 interlaced=0 bluray_compat=0 constrained_intra=0 bframes=3 b_pyramid=2 b_adapt=1 b_bias=0 direct=1 weightb=1 open_gop=0 weightp=1 keyint=30 keyint_min=16 scenecut=0 intra_refresh=0 rc_lookahead=10 rc=crf mbtree=1 crf=20.0 qcomp=0.60 qpmin=0 qpmax=69 qpstep=4 ip_ratio=1.40 aq=1:1.00
Output #0, mp4, to 'out_e.mp4':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Stream #0:0: Video: h264 (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], q=2-31, 30 fps, 15360 tbn
    Metadata:
      encoder         : Lavc59.37.100 libx264
    Side data:
      cpb: bitrate max/min/avg: 0/0/0 buffer size: 0 vbv_delay: N/A
  Stream #0:1: Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 128 kb/s
    Metadata:
      encoder         : Lavc59.37.100 aac
frame=   13 fps=0.0 q=26.0 size=       0kB time=00:00:00.38 bitrate=   1.0kbits/s speed=0.763x    
frame=   20 fps= 20 q=26.0 size=       0kB time=00:00:00.61 bitrate=   0.6kbits/s speed=0.613x    
frame=   26 fps= 17 q=26.0 size=     256kB time=00:00:00.81 bitrate=2587.4kbits/s speed=0.52x    
frame=   33 fps= 15 q=26.0 size=     256kB time=00:00:01.04 bitrate=2006.6kbits/s speed=0.477x    
frame=   40 fps= 15 q=26.0 size=     512kB time=00:00:01.28 bitrate=3277.1kbits/s speed=0.469x    
frame=   44 fps= 14 q=26.0 size=     768kB time=00:00:01.40 bitrate=4468.6kbits/s speed=0.433x    
frame=   50 fps= 13 q=26.0 size=     768kB time=00:00:01.60 bitrate=3932.4kbits/s speed=0.423x    
frame=   56 fps= 13 q=26.0 size=    1024kB time=00:00:01.81 bitrate=4626.3kbits/s speed=0.417x    
[mp4 @ 0x15c6060] Starting second pass: moving the moov atom to the beginning of the file
frame=   60 fps= 11 q=26.0 Lsize=    1441kB time=00:00:02.00 bitrate=5885.9kbits/s speed=0.373x    
video:1406kB audio:32kB subtitle:0kB other streams:0kB global headers:0kB muxing overhead: 0.244734%
[libx264 @ 0x15c5780] frame I:2     Avg QP:16.94  size: 97052
[libx264 @ 0x15c5780] frame P:18    Avg QP:18.44  size: 34535
[libx264 @ 0x15c5780] frame B:40    Avg QP:19.53  size: 15574
[libx264 @ 0x15c5780] consecutive B-frames:  6.7% 10.0% 10.0% 73.3%
[libx264 @ 0x15c5780] mb I  I16..4: 72.7% 25.0%  2.3%
[libx264 @ 0x15c5780] mb P  I16..4: 29.9% 14.1%  0.1%  P16..4: 17.0%  0.2%  0.1%  0.0%  0.0%    skip:38.6%
[libx264 @ 0x15c5780] mb B  I16..4:  4.8%  3.7%  0.0%  B16..8: 13.0%  0.5%  0.1%  direct:18.6%  skip:59.3%  L0:41.3% L1:58.2% BI: 0.5%
[libx264 @ 0x15c5780] 8x8 transform intra:33.9% inter:26.3%
[libx264 @ 0x15c5780] coded y,uvDC,uvAC intra: 43.7% 95.6% 85.6% inter: 2.1% 27.2% 2.3%
[libx264 @ 0x15c5780] i16 v,h,dc,p: 60% 21% 18%  1%
[libx264 @ 0x15c5780] i8 v,h,dc,ddl,ddr,vr,hd,vl,hu:  6% 11% 80%  1%  1%  1%  1%  0%  0%
[libx264 @ 0x15c5780] i4 v,h,dc,ddl,ddr,vr,hd,vl,hu: 34% 19% 21%  3%  6%  4%  3%  7%  4%
[libx264 @ 0x15c5780] i8c dc,h,v,p: 70% 14% 14%  2%
[libx264 @ 0x15c5780] Weighted P-Frames: Y:0.0% UV:0.0%
[libx264 @ 0x15c5780] kb/s:5754.86
[aac @ 0x14f41b0] Qavg: 320.558
Aborted()
```

#### e / Safari / 回2 / 成功 / 5651 ms

```json
{
 "item": "e",
 "mode": "Safari",
 "run": 2,
 "startedAt": "2026-12-05T14:21:30.075Z",
 "ms": 5651,
 "args": "-i seg01.mp4 -filter_complex [0:v]trim=start_frame=15:end_frame=75,setpts=PTS-STARTPTS,format=yuv420p[v];[0:a]atrim=start=0.5:end=2.5,asetpts=PTS-STARTPTS[a] -map [v] -map [a] -c:v libx264 -profile:v high -level:v 4.2 -pix_fmt yuv420p -preset veryfast -crf 20 -r 30 -g 30 -keyint_min 30 -sc_threshold 0 -video_track_timescale 15360 -c:a aac -profile:a aac_low -b:a 128k -ar 48000 -ac 2 -movflags +faststart out_e.mp4",
 "trim": {
  "inFrame": 15,
  "outFrame": 75,
  "fps": 30
 },
 "outBytes": 1475403,
 "frames": 60,
 "wantFrames": 60,
 "frameDiff": 0,
 "videoDurationMs": 2000,
 "videoDurationDiffMs": 0,
 "audioDurationMs": 2000,
 "videoCfr": true,
 "videoFps": 30,
 "summary": "出力60f（指定60f, 差0）映像尺2000.0ms（差0.0ms） High L42 CFR=true",
 "ok": true,
 "endedAt": "2026-12-05T14:21:35.728Z",
 "wentBackground": false
}
```

ffmpegログ（全文）:
```
ffmpeg version 5.1.4 Copyright (c) 2000-2023 the FFmpeg developers
  built with emcc (Emscripten gcc/clang-like replacement + linker emulating GNU ld) 3.1.40 (5c27e79dd0a9c4e27ef2326841698cdd4f6b5784)
  configuration: --target-os=none --arch=x86_32 --enable-cross-compile --disable-asm --disable-stripping --disable-programs --disable-doc --disable-debug --disable-runtime-cpudetect --disable-autodetect --nm=emnm --ar=emar --ranlib=emranlib --cc=emcc --cxx=em++ --objcc=emcc --dep-cc=emcc --extra-cflags='-I/opt/include -O3 -msimd128' --extra-cxxflags='-I/opt/include -O3 -msimd128' --disable-pthreads --disable-w32threads --disable-os2threads --enable-gpl --enable-libx264 --enable-libx265 --enable-libvpx --enable-libmp3lame --enable-libtheora --enable-libvorbis --enable-libopus --enable-zlib --enable-libwebp --enable-libfreetype --enable-libfribidi --enable-libass --enable-libzimg
  libavutil      57. 28.100 / 57. 28.100
  libavcodec     59. 37.100 / 59. 37.100
  libavformat    59. 27.100 / 59. 27.100
  libavdevice    59.  7.100 / 59.  7.100
  libavfilter     8. 44.100 /  8. 44.100
  libswscale      6.  7.100 /  6.  7.100
  libswresample   4.  7.100 /  4.  7.100
  libpostproc    56.  6.100 / 56.  6.100
Input #0, mov,mp4,m4a,3gp,3g2,mj2, from 'seg01.mp4':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf60.16.100
  Duration: 00:00:03.00, start: 0.000000, bitrate: 8433 kb/s
  Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], 8291 kb/s, 30 fps, 30 tbr, 15360 tbn (default)
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc60.31.102 libx264
  Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 128 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
Stream mapping:
  Stream #0:0 (h264) -> trim:default
  Stream #0:1 (aac) -> atrim:default
  format:default -> Stream #0:0 (libx264)
  asetpts:default -> Stream #0:1 (aac)
frame=    0 fps=0.0 q=0.0 size=       0kB time=-577014:32:22.77 bitrate=  -0.0kbits/s speed=N/A    
[libx264 @ 0x152ec80] using SAR=1/1
[libx264 @ 0x152ec80] using cpu capabilities: none!
[libx264 @ 0x152ec80] profile High, level 4.2, 4:2:0, 8-bit
[libx264 @ 0x152ec80] 264 - core 164 - H.264/MPEG-4 AVC codec - Copyleft 2003-2022 - http://www.videolan.org/x264.html - options: cabac=1 ref=1 deblock=1:0:0 analyse=0x3:0x113 me=hex subme=2 psy=1 psy_rd=1.00:0.00 mixed_ref=0 me_range=16 chroma_me=1 trellis=0 8x8dct=1 cqm=0 deadzone=21,11 fast_pskip=1 chroma_qp_offset=0 threads=1 lookahead_threads=1 sliced_threads=0 nr=0 decimate=1 interlaced=0 bluray_compat=0 constrained_intra=0 bframes=3 b_pyramid=2 b_adapt=1 b_bias=0 direct=1 weightb=1 open_gop=0 weightp=1 keyint=30 keyint_min=16 scenecut=0 intra_refresh=0 rc_lookahead=10 rc=crf mbtree=1 crf=20.0 qcomp=0.60 qpmin=0 qpmax=69 qpstep=4 ip_ratio=1.40 aq=1:1.00
Output #0, mp4, to 'out_e.mp4':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Stream #0:0: Video: h264 (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], q=2-31, 30 fps, 15360 tbn
    Metadata:
      encoder         : Lavc59.37.100 libx264
    Side data:
      cpb: bitrate max/min/avg: 0/0/0 buffer size: 0 vbv_delay: N/A
  Stream #0:1: Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 128 kb/s
    Metadata:
      encoder         : Lavc59.37.100 aac
frame=   13 fps=0.0 q=26.0 size=       0kB time=00:00:00.38 bitrate=   1.0kbits/s speed=0.702x    
frame=   19 fps= 18 q=26.0 size=       0kB time=00:00:00.57 bitrate=   0.7kbits/s speed=0.545x    
frame=   25 fps= 16 q=26.0 size=     256kB time=00:00:00.76 bitrate=2731.2kbits/s speed=0.477x    
frame=   31 fps= 15 q=26.0 size=     256kB time=00:00:00.98 bitrate=2137.4kbits/s speed=0.463x    
frame=   37 fps= 14 q=26.0 size=     512kB time=00:00:01.17 bitrate=3575.0kbits/s speed=0.431x    
frame=   42 fps= 13 q=23.0 size=     512kB time=00:00:01.34 bitrate=3121.0kbits/s speed=0.415x    
frame=   47 fps= 12 q=26.0 size=     768kB time=00:00:01.51 bitrate=4153.9kbits/s speed=0.402x    
frame=   53 fps= 12 q=26.0 size=     768kB time=00:00:01.70 bitrate=3686.6kbits/s speed=0.398x    
frame=   59 fps= 12 q=26.0 size=    1024kB time=00:00:01.92 bitrate=4369.3kbits/s speed=0.394x    
[mp4 @ 0x14e36a0] Starting second pass: moving the moov atom to the beginning of the file
frame=   60 fps= 11 q=26.0 Lsize=    1441kB time=00:00:02.00 bitrate=5885.9kbits/s speed=0.356x    
video:1406kB audio:32kB subtitle:0kB other streams:0kB global headers:0kB muxing overhead: 0.244734%
[libx264 @ 0x152ec80] frame I:2     Avg QP:16.94  size: 97052
[libx264 @ 0x152ec80] frame P:18    Avg QP:18.44  size: 34535
[libx264 @ 0x152ec80] frame B:40    Avg QP:19.53  size: 15574
[libx264 @ 0x152ec80] consecutive B-frames:  6.7% 10.0% 10.0% 73.3%
[libx264 @ 0x152ec80] mb I  I16..4: 72.7% 25.0%  2.3%
[libx264 @ 0x152ec80] mb P  I16..4: 29.9% 14.1%  0.1%  P16..4: 17.0%  0.2%  0.1%  0.0%  0.0%    skip:38.6%
[libx264 @ 0x152ec80] mb B  I16..4:  4.8%  3.7%  0.0%  B16..8: 13.0%  0.5%  0.1%  direct:18.6%  skip:59.3%  L0:41.3% L1:58.2% BI: 0.5%
[libx264 @ 0x152ec80] 8x8 transform intra:33.9% inter:26.3%
[libx264 @ 0x152ec80] coded y,uvDC,uvAC intra: 43.7% 95.6% 85.6% inter: 2.1% 27.2% 2.3%
[libx264 @ 0x152ec80] i16 v,h,dc,p: 60% 21% 18%  1%
[libx264 @ 0x152ec80] i8 v,h,dc,ddl,ddr,vr,hd,vl,hu:  6% 11% 80%  1%  1%  1%  1%  0%  0%
[libx264 @ 0x152ec80] i4 v,h,dc,ddl,ddr,vr,hd,vl,hu: 34% 19% 21%  3%  6%  4%  3%  7%  4%
[libx264 @ 0x152ec80] i8c dc,h,v,p: 70% 14% 14%  2%
[libx264 @ 0x152ec80] Weighted P-Frames: Y:0.0% UV:0.0%
[libx264 @ 0x152ec80] kb/s:5754.86
[aac @ 0xed0660] Qavg: 320.558
Aborted()
```

#### e / Safari / 回3 / 成功 / 5785 ms

```json
{
 "item": "e",
 "mode": "Safari",
 "run": 3,
 "startedAt": "2026-12-05T14:21:35.729Z",
 "ms": 5785,
 "args": "-i seg01.mp4 -filter_complex [0:v]trim=start_frame=15:end_frame=75,setpts=PTS-STARTPTS,format=yuv420p[v];[0:a]atrim=start=0.5:end=2.5,asetpts=PTS-STARTPTS[a] -map [v] -map [a] -c:v libx264 -profile:v high -level:v 4.2 -pix_fmt yuv420p -preset veryfast -crf 20 -r 30 -g 30 -keyint_min 30 -sc_threshold 0 -video_track_timescale 15360 -c:a aac -profile:a aac_low -b:a 128k -ar 48000 -ac 2 -movflags +faststart out_e.mp4",
 "trim": {
  "inFrame": 15,
  "outFrame": 75,
  "fps": 30
 },
 "outBytes": 1475403,
 "frames": 60,
 "wantFrames": 60,
 "frameDiff": 0,
 "videoDurationMs": 2000,
 "videoDurationDiffMs": 0,
 "audioDurationMs": 2000,
 "videoCfr": true,
 "videoFps": 30,
 "summary": "出力60f（指定60f, 差0）映像尺2000.0ms（差0.0ms） High L42 CFR=true",
 "ok": true,
 "endedAt": "2026-12-05T14:21:41.516Z",
 "wentBackground": false
}
```

ffmpegログ（全文）:
```
ffmpeg version 5.1.4 Copyright (c) 2000-2023 the FFmpeg developers
  built with emcc (Emscripten gcc/clang-like replacement + linker emulating GNU ld) 3.1.40 (5c27e79dd0a9c4e27ef2326841698cdd4f6b5784)
  configuration: --target-os=none --arch=x86_32 --enable-cross-compile --disable-asm --disable-stripping --disable-programs --disable-doc --disable-debug --disable-runtime-cpudetect --disable-autodetect --nm=emnm --ar=emar --ranlib=emranlib --cc=emcc --cxx=em++ --objcc=emcc --dep-cc=emcc --extra-cflags='-I/opt/include -O3 -msimd128' --extra-cxxflags='-I/opt/include -O3 -msimd128' --disable-pthreads --disable-w32threads --disable-os2threads --enable-gpl --enable-libx264 --enable-libx265 --enable-libvpx --enable-libmp3lame --enable-libtheora --enable-libvorbis --enable-libopus --enable-zlib --enable-libwebp --enable-libfreetype --enable-libfribidi --enable-libass --enable-libzimg
  libavutil      57. 28.100 / 57. 28.100
  libavcodec     59. 37.100 / 59. 37.100
  libavformat    59. 27.100 / 59. 27.100
  libavdevice    59.  7.100 / 59.  7.100
  libavfilter     8. 44.100 /  8. 44.100
  libswscale      6.  7.100 /  6.  7.100
  libswresample   4.  7.100 /  4.  7.100
  libpostproc    56.  6.100 / 56.  6.100
Input #0, mov,mp4,m4a,3gp,3g2,mj2, from 'seg01.mp4':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf60.16.100
  Duration: 00:00:03.00, start: 0.000000, bitrate: 8433 kb/s
  Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], 8291 kb/s, 30 fps, 30 tbr, 15360 tbn (default)
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc60.31.102 libx264
  Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 128 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
Stream mapping:
  Stream #0:0 (h264) -> trim:default
  Stream #0:1 (aac) -> atrim:default
  format:default -> Stream #0:0 (libx264)
  asetpts:default -> Stream #0:1 (aac)
frame=    0 fps=0.0 q=0.0 size=       0kB time=-577014:32:22.77 bitrate=  -0.0kbits/s speed=N/A    
[libx264 @ 0xedf990] using SAR=1/1
[libx264 @ 0xedf990] using cpu capabilities: none!
[libx264 @ 0xedf990] profile High, level 4.2, 4:2:0, 8-bit
[libx264 @ 0xedf990] 264 - core 164 - H.264/MPEG-4 AVC codec - Copyleft 2003-2022 - http://www.videolan.org/x264.html - options: cabac=1 ref=1 deblock=1:0:0 analyse=0x3:0x113 me=hex subme=2 psy=1 psy_rd=1.00:0.00 mixed_ref=0 me_range=16 chroma_me=1 trellis=0 8x8dct=1 cqm=0 deadzone=21,11 fast_pskip=1 chroma_qp_offset=0 threads=1 lookahead_threads=1 sliced_threads=0 nr=0 decimate=1 interlaced=0 bluray_compat=0 constrained_intra=0 bframes=3 b_pyramid=2 b_adapt=1 b_bias=0 direct=1 weightb=1 open_gop=0 weightp=1 keyint=30 keyint_min=16 scenecut=0 intra_refresh=0 rc_lookahead=10 rc=crf mbtree=1 crf=20.0 qcomp=0.60 qpmin=0 qpmax=69 qpstep=4 ip_ratio=1.40 aq=1:1.00
Output #0, mp4, to 'out_e.mp4':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Stream #0:0: Video: h264 (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], q=2-31, 30 fps, 15360 tbn
    Metadata:
      encoder         : Lavc59.37.100 libx264
    Side data:
      cpb: bitrate max/min/avg: 0/0/0 buffer size: 0 vbv_delay: N/A
  Stream #0:1: Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 128 kb/s
    Metadata:
      encoder         : Lavc59.37.100 aac
frame=   13 fps=0.0 q=26.0 size=       0kB time=00:00:00.38 bitrate=   1.0kbits/s speed=0.684x    
frame=   19 fps= 18 q=26.0 size=       0kB time=00:00:00.57 bitrate=   0.7kbits/s speed=0.536x    
frame=   25 fps= 15 q=26.0 size=     256kB time=00:00:00.76 bitrate=2731.2kbits/s speed=0.47x    
frame=   31 fps= 14 q=26.0 size=     256kB time=00:00:00.98 bitrate=2137.4kbits/s speed=0.457x    
frame=   37 fps= 13 q=26.0 size=     512kB time=00:00:01.17 bitrate=3575.0kbits/s speed=0.427x    
frame=   42 fps= 13 q=23.0 size=     512kB time=00:00:01.34 bitrate=3121.0kbits/s speed=0.408x    
frame=   47 fps= 12 q=26.0 size=     768kB time=00:00:01.51 bitrate=4153.9kbits/s speed=0.395x    
frame=   52 fps= 12 q=26.0 size=     768kB time=00:00:01.68 bitrate=3733.3kbits/s speed=0.388x    
frame=   58 fps= 12 q=26.0 size=    1024kB time=00:00:01.87 bitrate=4468.6kbits/s speed=0.383x    
[mp4 @ 0x152d020] Starting second pass: moving the moov atom to the beginning of the file
frame=   60 fps= 10 q=26.0 Lsize=    1441kB time=00:00:02.00 bitrate=5885.9kbits/s speed=0.348x    
video:1406kB audio:32kB subtitle:0kB other streams:0kB global headers:0kB muxing overhead: 0.244734%
[libx264 @ 0xedf990] frame I:2     Avg QP:16.94  size: 97052
[libx264 @ 0xedf990] frame P:18    Avg QP:18.44  size: 34535
[libx264 @ 0xedf990] frame B:40    Avg QP:19.53  size: 15574
[libx264 @ 0xedf990] consecutive B-frames:  6.7% 10.0% 10.0% 73.3%
[libx264 @ 0xedf990] mb I  I16..4: 72.7% 25.0%  2.3%
[libx264 @ 0xedf990] mb P  I16..4: 29.9% 14.1%  0.1%  P16..4: 17.0%  0.2%  0.1%  0.0%  0.0%    skip:38.6%
[libx264 @ 0xedf990] mb B  I16..4:  4.8%  3.7%  0.0%  B16..8: 13.0%  0.5%  0.1%  direct:18.6%  skip:59.3%  L0:41.3% L1:58.2% BI: 0.5%
[libx264 @ 0xedf990] 8x8 transform intra:33.9% inter:26.3%
[libx264 @ 0xedf990] coded y,uvDC,uvAC intra: 43.7% 95.6% 85.6% inter: 2.1% 27.2% 2.3%
[libx264 @ 0xedf990] i16 v,h,dc,p: 60% 21% 18%  1%
[libx264 @ 0xedf990] i8 v,h,dc,ddl,ddr,vr,hd,vl,hu:  6% 11% 80%  1%  1%  1%  1%  0%  0%
[libx264 @ 0xedf990] i4 v,h,dc,ddl,ddr,vr,hd,vl,hu: 34% 19% 21%  3%  6%  4%  3%  7%  4%
[libx264 @ 0xedf990] i8c dc,h,v,p: 70% 14% 14%  2%
[libx264 @ 0xedf990] Weighted P-Frames: Y:0.0% UV:0.0%
[libx264 @ 0xedf990] kb/s:5754.86
[aac @ 0x152f4a0] Qavg: 320.558
Aborted()
```

### PWA（poc_result_PWA_2026-12-05-14-25-53.json）

wasm読み込み: [{"mode": "PWA", "ms": 1601, "at": "2026-12-05T14:23:05.163Z"}]

#### a / PWA / 回1 / 成功 / 8995 ms

```json
{
 "item": "a",
 "mode": "PWA",
 "run": 1,
 "startedAt": "2026-12-05T14:23:17.527Z",
 "ms": 8995,
 "args": "-i seg01.mp4 -filter_complex [0:v]zoompan=z='1+0.06*on/89':x='min(max(iw*0.5-iw/zoom/2,0),iw-iw/zoom)':y='min(max(ih*0.42-ih/zoom/2,0),ih-ih/zoom)':d=1:s=1080x1920:fps=30,drawtext=fontfile=/ipam.ttf:textfile=/telop.txt:fontsize=72:fontcolor=white:borderw=5:bordercolor=black:line_spacing=24:x=64:y=h-th-320,format=yuv420p[v] -map [v] -map 0:a -c:v libx264 -profile:v high -level:v 4.2 -pix_fmt yuv420p -preset veryfast -crf 20 -r 30 -g 30 -keyint_min 30 -sc_threshold 0 -video_track_timescale 15360 -c:a copy -movflags +faststart out_a.mp4",
 "outBytes": 1419656,
 "summary": "出力 1080x1920 High L42 30fps CFR=true 90f timescale=15360 key=3",
 "ok": true,
 "endedAt": "2026-12-05T14:23:27.531Z",
 "wentBackground": false
}
```

ffmpegログ（全文）:
```
ffmpeg version 5.1.4 Copyright (c) 2000-2023 the FFmpeg developers
  built with emcc (Emscripten gcc/clang-like replacement + linker emulating GNU ld) 3.1.40 (5c27e79dd0a9c4e27ef2326841698cdd4f6b5784)
  configuration: --target-os=none --arch=x86_32 --enable-cross-compile --disable-asm --disable-stripping --disable-programs --disable-doc --disable-debug --disable-runtime-cpudetect --disable-autodetect --nm=emnm --ar=emar --ranlib=emranlib --cc=emcc --cxx=em++ --objcc=emcc --dep-cc=emcc --extra-cflags='-I/opt/include -O3 -msimd128' --extra-cxxflags='-I/opt/include -O3 -msimd128' --disable-pthreads --disable-w32threads --disable-os2threads --enable-gpl --enable-libx264 --enable-libx265 --enable-libvpx --enable-libmp3lame --enable-libtheora --enable-libvorbis --enable-libopus --enable-zlib --enable-libwebp --enable-libfreetype --enable-libfribidi --enable-libass --enable-libzimg
  libavutil      57. 28.100 / 57. 28.100
  libavcodec     59. 37.100 / 59. 37.100
  libavformat    59. 27.100 / 59. 27.100
  libavdevice    59.  7.100 / 59.  7.100
  libavfilter     8. 44.100 /  8. 44.100
  libswscale      6.  7.100 /  6.  7.100
  libswresample   4.  7.100 /  4.  7.100
  libpostproc    56.  6.100 / 56.  6.100
Input #0, mov,mp4,m4a,3gp,3g2,mj2, from 'seg01.mp4':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf60.16.100
  Duration: 00:00:03.00, start: 0.000000, bitrate: 8433 kb/s
  Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], 8291 kb/s, 30 fps, 30 tbr, 15360 tbn (default)
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc60.31.102 libx264
  Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 128 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
Stream mapping:
  Stream #0:0 (h264) -> zoompan:default
  format:default -> Stream #0:0 (libx264)
  Stream #0:1 -> #0:1 (copy)
[libx264 @ 0xfe7030] using SAR=1/1
[libx264 @ 0xfe7030] using cpu capabilities: none!
[libx264 @ 0xfe7030] profile High, level 4.2, 4:2:0, 8-bit
[libx264 @ 0xfe7030] 264 - core 164 - H.264/MPEG-4 AVC codec - Copyleft 2003-2022 - http://www.videolan.org/x264.html - options: cabac=1 ref=1 deblock=1:0:0 analyse=0x3:0x113 me=hex subme=2 psy=1 psy_rd=1.00:0.00 mixed_ref=0 me_range=16 chroma_me=1 trellis=0 8x8dct=1 cqm=0 deadzone=21,11 fast_pskip=1 chroma_qp_offset=0 threads=1 lookahead_threads=1 sliced_threads=0 nr=0 decimate=1 interlaced=0 bluray_compat=0 constrained_intra=0 bframes=3 b_pyramid=2 b_adapt=1 b_bias=0 direct=1 weightb=1 open_gop=0 weightp=1 keyint=30 keyint_min=16 scenecut=0 intra_refresh=0 rc_lookahead=10 rc=crf mbtree=1 crf=20.0 qcomp=0.60 qpmin=0 qpmax=69 qpstep=4 ip_ratio=1.40 aq=1:1.00
Output #0, mp4, to 'out_a.mp4':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Stream #0:0: Video: h264 (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], q=2-31, 30 fps, 15360 tbn
    Metadata:
      encoder         : Lavc59.37.100 libx264
    Side data:
      cpb: bitrate max/min/avg: 0/0/0 buffer size: 0 vbv_delay: N/A
  Stream #0:1(und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 128 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
frame=    1 fps=0.0 q=0.0 size=       0kB time=00:00:00.00 bitrate=N/A speed=   0x    
frame=   12 fps=0.0 q=26.0 size=       0kB time=00:00:00.40 bitrate=   0.9kbits/s speed=0.626x    
frame=   17 fps= 15 q=26.0 size=       0kB time=00:00:00.55 bitrate=   0.7kbits/s speed=0.474x    
frame=   24 fps= 14 q=26.0 size=       0kB time=00:00:00.78 bitrate=   0.5kbits/s speed=0.461x    
frame=   29 fps= 13 q=26.0 size=     256kB time=00:00:00.96 bitrate=2184.9kbits/s speed=0.425x    
frame=   35 fps= 13 q=26.0 size=     256kB time=00:00:01.17 bitrate=1787.7kbits/s speed=0.425x    
frame=   41 fps= 12 q=26.0 size=     256kB time=00:00:01.36 bitrate=1536.3kbits/s speed=0.411x    
frame=   45 fps= 12 q=26.0 size=     512kB time=00:00:01.49 bitrate=2808.9kbits/s speed=0.387x    
frame=   51 fps= 11 q=26.0 size=     512kB time=00:00:01.70 bitrate=2457.8kbits/s speed=0.378x    
frame=   57 fps= 11 q=26.0 size=     512kB time=00:00:01.89 bitrate=2209.3kbits/s speed=0.378x    
frame=   63 fps= 11 q=26.0 size=     768kB time=00:00:02.09 bitrate=3009.5kbits/s speed=0.367x    
frame=   69 fps= 11 q=26.0 size=     768kB time=00:00:02.30 bitrate=2730.8kbits/s speed=0.371x    
frame=   73 fps= 11 q=26.0 size=    1024kB time=00:00:02.43 bitrate=3449.4kbits/s speed=0.356x    
frame=   79 fps= 11 q=26.0 size=    1024kB time=00:00:02.62 bitrate=3197.0kbits/s speed=0.357x    
frame=   85 fps= 11 q=26.0 size=    1024kB time=00:00:02.83 bitrate=2956.6kbits/s speed=0.356x    
[mp4 @ 0xfe7b00] Starting second pass: moving the moov atom to the beginning of the file
frame=   90 fps= 10 q=26.0 Lsize=    1386kB time=00:00:03.00 bitrate=3775.7kbits/s speed=0.337x    
video:1334kB audio:47kB subtitle:0kB other streams:0kB global headers:0kB muxing overhead: 0.334009%
[libx264 @ 0xfe7030] frame I:3     Avg QP:18.67  size:162416
[libx264 @ 0xfe7030] frame P:24    Avg QP:19.01  size: 20336
[libx264 @ 0xfe7030] frame B:63    Avg QP:19.21  size:  6198
[libx264 @ 0xfe7030] consecutive B-frames:  6.7%  0.0%  0.0% 93.3%
[libx264 @ 0xfe7030] mb I  I16..4: 72.2% 19.9%  7.9%
[libx264 @ 0xfe7030] mb P  I16..4: 30.8%  2.7%  0.2%  P16..4: 18.8%  0.8%  0.3%  0.0%  0.0%    skip:46.3%
[libx264 @ 0xfe7030] mb B  I16..4:  4.4%  0.5%  0.0%  B16..8:  6.6%  0.7%  0.1%  direct:15.7%  skip:72.1%  L0:36.8% L1:56.3% BI: 6.8%
[libx264 @ 0xfe7030] 8x8 transform intra:10.8% inter:16.2%
[libx264 @ 0xfe7030] coded y,uvDC,uvAC intra: 34.0% 85.5% 67.6% inter: 0.9% 21.2% 1.7%
[libx264 @ 0xfe7030] i16 v,h,dc,p: 65% 15% 19%  1%
[libx264 @ 0xfe7030] i8 v,h,dc,ddl,ddr,vr,hd,vl,hu:  5%  9% 80%  1%  1%  1%  1%  1%  1%
[libx264 @ 0xfe7030] i4 v,h,dc,ddl,ddr,vr,hd,vl,hu: 30% 20% 18%  3%  8%  5%  4%  6%  6%
[libx264 @ 0xfe7030] i8c dc,h,v,p: 63% 17% 18%  3%
[libx264 @ 0xfe7030] Weighted P-Frames: Y:0.0% UV:0.0%
[libx264 @ 0xfe7030] kb/s:3642.11
Aborted()
```

#### a / PWA / 回2 / 成功 / 9100 ms

```json
{
 "item": "a",
 "mode": "PWA",
 "run": 2,
 "startedAt": "2026-12-05T14:23:27.532Z",
 "ms": 9100,
 "args": "-i seg01.mp4 -filter_complex [0:v]zoompan=z='1+0.06*on/89':x='min(max(iw*0.5-iw/zoom/2,0),iw-iw/zoom)':y='min(max(ih*0.42-ih/zoom/2,0),ih-ih/zoom)':d=1:s=1080x1920:fps=30,drawtext=fontfile=/ipam.ttf:textfile=/telop.txt:fontsize=72:fontcolor=white:borderw=5:bordercolor=black:line_spacing=24:x=64:y=h-th-320,format=yuv420p[v] -map [v] -map 0:a -c:v libx264 -profile:v high -level:v 4.2 -pix_fmt yuv420p -preset veryfast -crf 20 -r 30 -g 30 -keyint_min 30 -sc_threshold 0 -video_track_timescale 15360 -c:a copy -movflags +faststart out_a.mp4",
 "outBytes": 1419656,
 "summary": "出力 1080x1920 High L42 30fps CFR=true 90f timescale=15360 key=3",
 "ok": true,
 "endedAt": "2026-12-05T14:23:36.664Z",
 "wentBackground": false
}
```

ffmpegログ（全文）:
```
ffmpeg version 5.1.4 Copyright (c) 2000-2023 the FFmpeg developers
  built with emcc (Emscripten gcc/clang-like replacement + linker emulating GNU ld) 3.1.40 (5c27e79dd0a9c4e27ef2326841698cdd4f6b5784)
  configuration: --target-os=none --arch=x86_32 --enable-cross-compile --disable-asm --disable-stripping --disable-programs --disable-doc --disable-debug --disable-runtime-cpudetect --disable-autodetect --nm=emnm --ar=emar --ranlib=emranlib --cc=emcc --cxx=em++ --objcc=emcc --dep-cc=emcc --extra-cflags='-I/opt/include -O3 -msimd128' --extra-cxxflags='-I/opt/include -O3 -msimd128' --disable-pthreads --disable-w32threads --disable-os2threads --enable-gpl --enable-libx264 --enable-libx265 --enable-libvpx --enable-libmp3lame --enable-libtheora --enable-libvorbis --enable-libopus --enable-zlib --enable-libwebp --enable-libfreetype --enable-libfribidi --enable-libass --enable-libzimg
  libavutil      57. 28.100 / 57. 28.100
  libavcodec     59. 37.100 / 59. 37.100
  libavformat    59. 27.100 / 59. 27.100
  libavdevice    59.  7.100 / 59.  7.100
  libavfilter     8. 44.100 /  8. 44.100
  libswscale      6.  7.100 /  6.  7.100
  libswresample   4.  7.100 /  4.  7.100
  libpostproc    56.  6.100 / 56.  6.100
Input #0, mov,mp4,m4a,3gp,3g2,mj2, from 'seg01.mp4':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf60.16.100
  Duration: 00:00:03.00, start: 0.000000, bitrate: 8433 kb/s
  Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], 8291 kb/s, 30 fps, 30 tbr, 15360 tbn (default)
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc60.31.102 libx264
  Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 128 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
Stream mapping:
  Stream #0:0 (h264) -> zoompan:default
  format:default -> Stream #0:0 (libx264)
  Stream #0:1 -> #0:1 (copy)
frame=    0 fps=0.0 q=0.0 size=       0kB time=-577014:32:22.77 bitrate=  -0.0kbits/s speed=N/A    
[libx264 @ 0xfe7720] using SAR=1/1
[libx264 @ 0xfe7720] using cpu capabilities: none!
[libx264 @ 0xfe7720] profile High, level 4.2, 4:2:0, 8-bit
[libx264 @ 0xfe7720] 264 - core 164 - H.264/MPEG-4 AVC codec - Copyleft 2003-2022 - http://www.videolan.org/x264.html - options: cabac=1 ref=1 deblock=1:0:0 analyse=0x3:0x113 me=hex subme=2 psy=1 psy_rd=1.00:0.00 mixed_ref=0 me_range=16 chroma_me=1 trellis=0 8x8dct=1 cqm=0 deadzone=21,11 fast_pskip=1 chroma_qp_offset=0 threads=1 lookahead_threads=1 sliced_threads=0 nr=0 decimate=1 interlaced=0 bluray_compat=0 constrained_intra=0 bframes=3 b_pyramid=2 b_adapt=1 b_bias=0 direct=1 weightb=1 open_gop=0 weightp=1 keyint=30 keyint_min=16 scenecut=0 intra_refresh=0 rc_lookahead=10 rc=crf mbtree=1 crf=20.0 qcomp=0.60 qpmin=0 qpmax=69 qpstep=4 ip_ratio=1.40 aq=1:1.00
Output #0, mp4, to 'out_a.mp4':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Stream #0:0: Video: h264 (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], q=2-31, 30 fps, 15360 tbn
    Metadata:
      encoder         : Lavc59.37.100 libx264
    Side data:
      cpb: bitrate max/min/avg: 0/0/0 buffer size: 0 vbv_delay: N/A
  Stream #0:1(und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 128 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
frame=   12 fps=0.0 q=26.0 size=       0kB time=00:00:00.40 bitrate=   0.9kbits/s speed=0.719x    
frame=   17 fps= 16 q=26.0 size=       0kB time=00:00:00.55 bitrate=   0.7kbits/s speed=0.518x    
frame=   23 fps= 15 q=26.0 size=       0kB time=00:00:00.76 bitrate=   0.5kbits/s speed=0.489x    
frame=   29 fps= 13 q=26.0 size=     256kB time=00:00:00.96 bitrate=2184.9kbits/s speed=0.438x    
frame=   35 fps= 13 q=26.0 size=     256kB time=00:00:01.17 bitrate=1787.7kbits/s speed=0.433x    
frame=   41 fps= 12 q=26.0 size=     256kB time=00:00:01.36 bitrate=1536.3kbits/s speed=0.414x    
frame=   44 fps= 12 q=26.0 size=     512kB time=00:00:01.47 bitrate=2849.7kbits/s speed=0.388x    
frame=   50 fps= 12 q=26.0 size=     512kB time=00:00:01.66 bitrate=2520.8kbits/s speed=0.385x    
frame=   55 fps= 11 q=26.0 size=     512kB time=00:00:01.83 bitrate=2286.3kbits/s speed=0.374x    
frame=   60 fps= 11 q=26.0 size=     768kB time=00:00:02.00 bitrate=3137.6kbits/s speed=0.37x    
frame=   66 fps= 11 q=26.0 size=     768kB time=00:00:02.19 bitrate=2863.4kbits/s speed=0.369x    
frame=   71 fps= 11 q=26.0 size=     768kB time=00:00:02.36 bitrate=2657.0kbits/s speed=0.364x    
frame=   75 fps= 11 q=26.0 size=    1024kB time=00:00:02.49 bitrate=3361.0kbits/s speed=0.353x    
frame=   81 fps= 11 q=26.0 size=    1024kB time=00:00:02.68 bitrate=3120.9kbits/s speed=0.35x    
frame=   87 fps= 11 q=26.0 size=    1024kB time=00:00:02.90 bitrate=2891.4kbits/s speed=0.353x    
[mp4 @ 0xfe8210] Starting second pass: moving the moov atom to the beginning of the file
frame=   90 fps=9.9 q=26.0 Lsize=    1386kB time=00:00:03.00 bitrate=3775.7kbits/s speed=0.332x    
video:1334kB audio:47kB subtitle:0kB other streams:0kB global headers:0kB muxing overhead: 0.334009%
[libx264 @ 0xfe7720] frame I:3     Avg QP:18.67  size:162416
[libx264 @ 0xfe7720] frame P:24    Avg QP:19.01  size: 20336
[libx264 @ 0xfe7720] frame B:63    Avg QP:19.21  size:  6198
[libx264 @ 0xfe7720] consecutive B-frames:  6.7%  0.0%  0.0% 93.3%
[libx264 @ 0xfe7720] mb I  I16..4: 72.2% 19.9%  7.9%
[libx264 @ 0xfe7720] mb P  I16..4: 30.8%  2.7%  0.2%  P16..4: 18.8%  0.8%  0.3%  0.0%  0.0%    skip:46.3%
[libx264 @ 0xfe7720] mb B  I16..4:  4.4%  0.5%  0.0%  B16..8:  6.6%  0.7%  0.1%  direct:15.7%  skip:72.1%  L0:36.8% L1:56.3% BI: 6.8%
[libx264 @ 0xfe7720] 8x8 transform intra:10.8% inter:16.2%
[libx264 @ 0xfe7720] coded y,uvDC,uvAC intra: 34.0% 85.5% 67.6% inter: 0.9% 21.2% 1.7%
[libx264 @ 0xfe7720] i16 v,h,dc,p: 65% 15% 19%  1%
[libx264 @ 0xfe7720] i8 v,h,dc,ddl,ddr,vr,hd,vl,hu:  5%  9% 80%  1%  1%  1%  1%  1%  1%
[libx264 @ 0xfe7720] i4 v,h,dc,ddl,ddr,vr,hd,vl,hu: 30% 20% 18%  3%  8%  5%  4%  6%  6%
[libx264 @ 0xfe7720] i8c dc,h,v,p: 63% 17% 18%  3%
[libx264 @ 0xfe7720] Weighted P-Frames: Y:0.0% UV:0.0%
[libx264 @ 0xfe7720] kb/s:3642.11
Aborted()
```

#### a / PWA / 回3 / 成功 / 9270 ms

```json
{
 "item": "a",
 "mode": "PWA",
 "run": 3,
 "startedAt": "2026-12-05T14:23:36.664Z",
 "ms": 9270,
 "args": "-i seg01.mp4 -filter_complex [0:v]zoompan=z='1+0.06*on/89':x='min(max(iw*0.5-iw/zoom/2,0),iw-iw/zoom)':y='min(max(ih*0.42-ih/zoom/2,0),ih-ih/zoom)':d=1:s=1080x1920:fps=30,drawtext=fontfile=/ipam.ttf:textfile=/telop.txt:fontsize=72:fontcolor=white:borderw=5:bordercolor=black:line_spacing=24:x=64:y=h-th-320,format=yuv420p[v] -map [v] -map 0:a -c:v libx264 -profile:v high -level:v 4.2 -pix_fmt yuv420p -preset veryfast -crf 20 -r 30 -g 30 -keyint_min 30 -sc_threshold 0 -video_track_timescale 15360 -c:a copy -movflags +faststart out_a.mp4",
 "outBytes": 1419656,
 "summary": "出力 1080x1920 High L42 30fps CFR=true 90f timescale=15360 key=3",
 "ok": true,
 "endedAt": "2026-12-05T14:23:45.937Z",
 "wentBackground": false
}
```

ffmpegログ（全文）:
```
ffmpeg version 5.1.4 Copyright (c) 2000-2023 the FFmpeg developers
  built with emcc (Emscripten gcc/clang-like replacement + linker emulating GNU ld) 3.1.40 (5c27e79dd0a9c4e27ef2326841698cdd4f6b5784)
  configuration: --target-os=none --arch=x86_32 --enable-cross-compile --disable-asm --disable-stripping --disable-programs --disable-doc --disable-debug --disable-runtime-cpudetect --disable-autodetect --nm=emnm --ar=emar --ranlib=emranlib --cc=emcc --cxx=em++ --objcc=emcc --dep-cc=emcc --extra-cflags='-I/opt/include -O3 -msimd128' --extra-cxxflags='-I/opt/include -O3 -msimd128' --disable-pthreads --disable-w32threads --disable-os2threads --enable-gpl --enable-libx264 --enable-libx265 --enable-libvpx --enable-libmp3lame --enable-libtheora --enable-libvorbis --enable-libopus --enable-zlib --enable-libwebp --enable-libfreetype --enable-libfribidi --enable-libass --enable-libzimg
  libavutil      57. 28.100 / 57. 28.100
  libavcodec     59. 37.100 / 59. 37.100
  libavformat    59. 27.100 / 59. 27.100
  libavdevice    59.  7.100 / 59.  7.100
  libavfilter     8. 44.100 /  8. 44.100
  libswscale      6.  7.100 /  6.  7.100
  libswresample   4.  7.100 /  4.  7.100
  libpostproc    56.  6.100 / 56.  6.100
Input #0, mov,mp4,m4a,3gp,3g2,mj2, from 'seg01.mp4':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf60.16.100
  Duration: 00:00:03.00, start: 0.000000, bitrate: 8433 kb/s
  Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], 8291 kb/s, 30 fps, 30 tbr, 15360 tbn (default)
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc60.31.102 libx264
  Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 128 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
Stream mapping:
  Stream #0:0 (h264) -> zoompan:default
  format:default -> Stream #0:0 (libx264)
  Stream #0:1 -> #0:1 (copy)
frame=    0 fps=0.0 q=0.0 size=       0kB time=-577014:32:22.77 bitrate=  -0.0kbits/s speed=N/A    
[libx264 @ 0xebf900] using SAR=1/1
[libx264 @ 0xebf900] using cpu capabilities: none!
[libx264 @ 0xebf900] profile High, level 4.2, 4:2:0, 8-bit
[libx264 @ 0xebf900] 264 - core 164 - H.264/MPEG-4 AVC codec - Copyleft 2003-2022 - http://www.videolan.org/x264.html - options: cabac=1 ref=1 deblock=1:0:0 analyse=0x3:0x113 me=hex subme=2 psy=1 psy_rd=1.00:0.00 mixed_ref=0 me_range=16 chroma_me=1 trellis=0 8x8dct=1 cqm=0 deadzone=21,11 fast_pskip=1 chroma_qp_offset=0 threads=1 lookahead_threads=1 sliced_threads=0 nr=0 decimate=1 interlaced=0 bluray_compat=0 constrained_intra=0 bframes=3 b_pyramid=2 b_adapt=1 b_bias=0 direct=1 weightb=1 open_gop=0 weightp=1 keyint=30 keyint_min=16 scenecut=0 intra_refresh=0 rc_lookahead=10 rc=crf mbtree=1 crf=20.0 qcomp=0.60 qpmin=0 qpmax=69 qpstep=4 ip_ratio=1.40 aq=1:1.00
Output #0, mp4, to 'out_a.mp4':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Stream #0:0: Video: h264 (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], q=2-31, 30 fps, 15360 tbn
    Metadata:
      encoder         : Lavc59.37.100 libx264
    Side data:
      cpb: bitrate max/min/avg: 0/0/0 buffer size: 0 vbv_delay: N/A
  Stream #0:1(und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 128 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
frame=   12 fps=0.0 q=26.0 size=       0kB time=00:00:00.40 bitrate=   0.9kbits/s speed=0.668x    
frame=   17 fps= 15 q=26.0 size=       0kB time=00:00:00.55 bitrate=   0.7kbits/s speed=0.487x    
frame=   23 fps= 14 q=26.0 size=       0kB time=00:00:00.76 bitrate=   0.5kbits/s speed=0.462x    
frame=   29 fps= 13 q=26.0 size=     256kB time=00:00:00.96 bitrate=2184.9kbits/s speed=0.417x    
frame=   35 fps= 12 q=26.0 size=     256kB time=00:00:01.17 bitrate=1787.7kbits/s speed=0.414x    
frame=   41 fps= 12 q=26.0 size=     256kB time=00:00:01.36 bitrate=1536.3kbits/s speed=0.398x    
frame=   44 fps= 11 q=26.0 size=     512kB time=00:00:01.47 bitrate=2849.7kbits/s speed=0.374x    
frame=   50 fps= 11 q=26.0 size=     512kB time=00:00:01.66 bitrate=2520.8kbits/s speed=0.372x    
frame=   55 fps= 11 q=26.0 size=     512kB time=00:00:01.83 bitrate=2286.3kbits/s speed=0.362x    
frame=   60 fps= 11 q=26.0 size=     768kB time=00:00:02.00 bitrate=3137.6kbits/s speed=0.359x    
frame=   66 fps= 11 q=26.0 size=     768kB time=00:00:02.19 bitrate=2863.4kbits/s speed=0.359x    
frame=   71 fps= 11 q=26.0 size=     768kB time=00:00:02.36 bitrate=2657.0kbits/s speed=0.354x    
frame=   74 fps= 10 q=26.0 size=    1024kB time=00:00:02.47 bitrate=3389.9kbits/s speed=0.344x    
frame=   80 fps= 10 q=26.0 size=    1024kB time=00:00:02.66 bitrate=3145.9kbits/s speed=0.346x    
frame=   85 fps= 10 q=26.0 size=    1024kB time=00:00:02.83 bitrate=2956.6kbits/s speed=0.343x    
[mp4 @ 0xebf110] Starting second pass: moving the moov atom to the beginning of the file
frame=   90 fps=9.7 q=26.0 Lsize=    1386kB time=00:00:03.00 bitrate=3775.7kbits/s speed=0.325x    
video:1334kB audio:47kB subtitle:0kB other streams:0kB global headers:0kB muxing overhead: 0.334009%
[libx264 @ 0xebf900] frame I:3     Avg QP:18.67  size:162416
[libx264 @ 0xebf900] frame P:24    Avg QP:19.01  size: 20336
[libx264 @ 0xebf900] frame B:63    Avg QP:19.21  size:  6198
[libx264 @ 0xebf900] consecutive B-frames:  6.7%  0.0%  0.0% 93.3%
[libx264 @ 0xebf900] mb I  I16..4: 72.2% 19.9%  7.9%
[libx264 @ 0xebf900] mb P  I16..4: 30.8%  2.7%  0.2%  P16..4: 18.8%  0.8%  0.3%  0.0%  0.0%    skip:46.3%
[libx264 @ 0xebf900] mb B  I16..4:  4.4%  0.5%  0.0%  B16..8:  6.6%  0.7%  0.1%  direct:15.7%  skip:72.1%  L0:36.8% L1:56.3% BI: 6.8%
[libx264 @ 0xebf900] 8x8 transform intra:10.8% inter:16.2%
[libx264 @ 0xebf900] coded y,uvDC,uvAC intra: 34.0% 85.5% 67.6% inter: 0.9% 21.2% 1.7%
[libx264 @ 0xebf900] i16 v,h,dc,p: 65% 15% 19%  1%
[libx264 @ 0xebf900] i8 v,h,dc,ddl,ddr,vr,hd,vl,hu:  5%  9% 80%  1%  1%  1%  1%  1%  1%
[libx264 @ 0xebf900] i4 v,h,dc,ddl,ddr,vr,hd,vl,hu: 30% 20% 18%  3%  8%  5%  4%  6%  6%
[libx264 @ 0xebf900] i8c dc,h,v,p: 63% 17% 18%  3%
[libx264 @ 0xebf900] Weighted P-Frames: Y:0.0% UV:0.0%
[libx264 @ 0xebf900] kb/s:3642.11
Aborted()
```

#### b / PWA / 回1 / 成功 / 474 ms

```json
{
 "item": "b",
 "mode": "PWA",
 "run": 1,
 "startedAt": "2026-12-05T14:24:04.417Z",
 "ok": true,
 "ms": 474,
 "args": "-f concat -safe 0 -i list.txt -map 0 -c copy -movflags +faststart out_b.mp4",
 "streamCopy": {
  "video": true,
  "audio": true
 },
 "expectedTotalMs": 60000,
 "segments": 20,
 "outBytes": 61086735,
 "durationError": {
  "video": {
   "ms": 0,
   "frames": 0
  },
  "videoByFrames": {
   "ms": 0,
   "frames": 0
  },
  "videoPresentedExclEmptyEdit": {
   "ms": 0,
   "frames": 0
  },
  "audioPresented": {
   "ms": 22,
   "frames": 0.66
  },
  "audioMediaRaw": {
   "ms": 21.33,
   "frames": 0.64
  },
  "movie": {
   "ms": 22,
   "frames": 0.66
  }
 },
 "judgedOn": "映像トラック（mdhd尺＝フレーム数×フレーム間隔）。音声・movie尺は記録のみ（指示書更新版6章b）",
 "avOffset": {
  "videoLeadingEmptyMs": 21,
  "audioLeadingEmptyMs": 0
 },
 "videoCfr": true,
 "videoFps": 30,
 "summary": "copy(v/a)=true/true 映像1800f 映像尺誤差=0ms(0f) 音声尺誤差=22ms 映像頭の空き=21ms 境界無音max=12ms",
 "endedAt": "2026-12-05T14:24:05.029Z",
 "wentBackground": false
}
```

boundarySilence:
```json
[{"boundary": "1|2", "atMs": 3000, "silenceMs": 0, "intervals": [{"startMs": 3021.33, "endMs": 3015.87}]}, {"boundary": "2|3", "atMs": 6000, "silenceMs": 0, "intervals": [{"startMs": 6024.1, "endMs": 6013.35}]}, {"boundary": "3|4", "atMs": 9000, "silenceMs": 0, "intervals": []}, {"boundary": "4|5", "atMs": 12000, "silenceMs": 0, "intervals": [{"startMs": 12021.4, "endMs": 12014.5}]}, {"boundary": "5|6", "atMs": 15000, "silenceMs": 0, "intervals": [{"startMs": 15022, "endMs": 15014.6}]}, {"boundary": "6|7", "atMs": 18000, "silenceMs": 2.8, "intervals": [{"startMs": 18024.4, "endMs": 18009}, {"startMs": 18012.1, "endMs": 18014.9}]}, {"boundary": "7|8", "atMs": 21000, "silenceMs": 0, "intervals": []}, {"boundary": "8|9", "atMs": 24000, "silenceMs": 0, "intervals": [{"startMs": 24021.3, "endMs": 24017.4}]}, {"boundary": "9|10", "atMs": 27000, "silenceMs": 0, "intervals": [{"startMs": 27022.2, "endMs": 27016.1}]}, {"boundary": "10|11", "atMs": 30000, "silenceMs": 3.4, "intervals": [{"startMs": 30006.5, "endMs": 30009.9}]}, {"boundary": "11|12", "atMs": 33000, "silenceMs": 0, "intervals": []}, {"boundary": "12|13", "atMs": 36000, "silenceMs": 0, "intervals": [{"startMs": 36021.3, "endMs": 36017.2}]}, {"boundary": "13|14", "atMs": 39000, "silenceMs": 0, "intervals": [{"startMs": 39021.3, "endMs": 39014.2}]}, {"boundary": "14|15", "atMs": 42000, "silenceMs": 3.1, "intervals": [{"startMs": 42023.7, "endMs": 42026.8}, {"startMs": 42027.3, "endMs": 42012.1}]}, {"boundary": "15|16", "atMs": 45000, "silenceMs": 4.7, "intervals": [{"startMs": 45010.5, "endMs": 45012.9}, {"startMs": 45013.2, "endMs": 45015.5}]}, {"boundary": "16|17", "atMs": 48000, "silenceMs": 0, "intervals": [{"startMs": 48021.4, "endMs": 48015.9}]}, {"boundary": "17|18", "atMs": 51000, "silenceMs": 0, "intervals": [{"startMs": 51022.9, "endMs": 51014.5}]}, {"boundary": "18|19", "atMs": 54000, "silenceMs": 12, "intervals": [{"startMs": 54022.7, "endMs": 54025.3}, {"startMs": 54026, "endMs": 54028.6}, {"startMs": 54007.3, "endMs": 54014.1}]}, {"boundary": "19|20", "atMs": 57000, "silenceMs": 0, "intervals": []}]
```

silenceAll:
```json
[{"startMs": 0, "endMs": 6.96}, {"startMs": 3021.33, "endMs": 3015.87}, {"startMs": 6024.1, "endMs": 6013.35}, {"startMs": 12021.4, "endMs": 12014.5}, {"startMs": 15022, "endMs": 15014.6}, {"startMs": 18024.4, "endMs": 18009}, {"startMs": 18012.1, "endMs": 18014.9}, {"startMs": 24021.3, "endMs": 24017.4}, {"startMs": 27022.2, "endMs": 27016.1}, {"startMs": 30006.5, "endMs": 30009.9}, {"startMs": 36021.3, "endMs": 36017.2}, {"startMs": 39021.3, "endMs": 39014.2}, {"startMs": 42023.7, "endMs": 42026.8}, {"startMs": 42027.3, "endMs": 42012.1}, {"startMs": 45010.5, "endMs": 45012.9}, {"startMs": 45013.2, "endMs": 45015.5}, {"startMs": 48021.4, "endMs": 48015.9}, {"startMs": 51022.9, "endMs": 51014.5}, {"startMs": 54022.7, "endMs": 54025.3}, {"startMs": 54026, "endMs": 54028.6}, {"startMs": 54007.3, "endMs": 54014.1}, {"startMs": 60021.3, "endMs": 60029.3}]
```

silenceRaw:
```json
["[silencedetect @ 0x14cf2a0] silence_start: 0", "[silencedetect @ 0x14cf2a0] silence_end: 0.00695833 | silence_duration: 0.00695833", "[silencedetect @ 0x14cf2a0] silence_start: 3.02133", "[silencedetect @ 0x14cf2a0] silence_end: 3.01587 | silence_duration: -0.00545833", "[silencedetect @ 0x14cf2a0] silence_start: 6.0241", "[silencedetect @ 0x14cf2a0] silence_end: 6.01335 | silence_duration: -0.01075", "[silencedetect @ 0x14cf2a0] silence_start: 12.0214", "[silencedetect @ 0x14cf2a0] silence_end: 12.0145 | silence_duration: -0.006875", "[silencedetect @ 0x14cf2a0] silence_start: 15.022", "[silencedetect @ 0x14cf2a0] silence_end: 15.0146 | silence_duration: -0.00733333", "[silencedetect @ 0x14cf2a0] silence_start: 18.0244", "[silencedetect @ 0x14cf2a0] silence_end: 18.009 | silence_duration: -0.0154583", "[silencedetect @ 0x14cf2a0] silence_start: 18.0121", "[silencedetect @ 0x14cf2a0] silence_end: 18.0149 | silence_duration: 0.00279167", "[silencedetect @ 0x14cf2a0] silence_start: 24.0213", "[silencedetect @ 0x14cf2a0] silence_end: 24.0174 | silence_duration: -0.0039375", "[silencedetect @ 0x14cf2a0] silence_start: 27.0222", "[silencedetect @ 0x14cf2a0] silence_end: 27.0161 | silence_duration: -0.00602083", "[silencedetect @ 0x14cf2a0] silence_start: 30.0065", "[silencedetect @ 0x14cf2a0] silence_end: 30.0099 | silence_duration: 0.0033125", "[silencedetect @ 0x14cf2a0] silence_start: 36.0213", "[silencedetect @ 0x14cf2a0] silence_end: 36.0172 | silence_duration: -0.00408333", "[silencedetect @ 0x14cf2a0] silence_start: 39.0213", "[silencedetect @ 0x14cf2a0] silence_end: 39.0142 | silence_duration: -0.00710417", "[silencedetect @ 0x14cf2a0] silence_start: 42.0237", "[silencedetect @ 0x14cf2a0] silence_end: 42.0268 | silence_duration: 0.0030625", "[silencedetect @ 0x14cf2a0] silence_start: 42.0273", "[silencedetect @ 0x14cf2a0] silence_end: 42.0121 | silence_duration: -0.0151875", "[silencedetect @ 0x14cf2a0] silence_start: 45.0105", "[silencedetect @ 0x14cf2a0] silence_end: 45.0129 | silence_duration: 0.00239583", "[silencedetect @ 0x14cf2a0] silence_start: 45.0132", "[silencedetect @ 0x14cf2a0] silence_end: 45.0155 | silence_duration: 0.00229167", "[silencedetect @ 0x14cf2a0] silence_start: 48.0214", "[silencedetect @ 0x14cf2a0] silence_end: 48.0159 | silence_duration: -0.0055", "[silencedetect @ 0x14cf2a0] silence_start: 51.0229", "[silencedetect @ 0x14cf2a0] silence_end: 51.0145 | silence_duration: -0.00841667", "[silencedetect @ 0x14cf2a0] silence_start: 54.0227", "[silencedetect @ 0x14cf2a0] silence_end: 54.0253 | silence_duration: 0.00254167", "[silencedetect @ 0x14cf2a0] silence_start: 54.026", "[silencedetect @ 0x14cf2a0] silence_end: 54.0286 | silence_duration: 0.002625", "[silencedetect @ 0x14cf2a0] silence_start: 54.0073", "[silencedetect @ 0x14cf2a0] silence_end: 54.0141 | silence_duration: 0.0068125", "[silencedetect @ 0x14cf2a0] silence_start: 60.0213", "[silencedetect @ 0x14cf2a0] silence_end: 60.0293 | silence_duration: 0.008"]
```

ffmpegログ（全文）:
```
ffmpeg version 5.1.4 Copyright (c) 2000-2023 the FFmpeg developers
  built with emcc (Emscripten gcc/clang-like replacement + linker emulating GNU ld) 3.1.40 (5c27e79dd0a9c4e27ef2326841698cdd4f6b5784)
  configuration: --target-os=none --arch=x86_32 --enable-cross-compile --disable-asm --disable-stripping --disable-programs --disable-doc --disable-debug --disable-runtime-cpudetect --disable-autodetect --nm=emnm --ar=emar --ranlib=emranlib --cc=emcc --cxx=em++ --objcc=emcc --dep-cc=emcc --extra-cflags='-I/opt/include -O3 -msimd128' --extra-cxxflags='-I/opt/include -O3 -msimd128' --disable-pthreads --disable-w32threads --disable-os2threads --enable-gpl --enable-libx264 --enable-libx265 --enable-libvpx --enable-libmp3lame --enable-libtheora --enable-libvorbis --enable-libopus --enable-zlib --enable-libwebp --enable-libfreetype --enable-libfribidi --enable-libass --enable-libzimg
  libavutil      57. 28.100 / 57. 28.100
  libavcodec     59. 37.100 / 59. 37.100
  libavformat    59. 27.100 / 59. 27.100
  libavdevice    59.  7.100 / 59.  7.100
  libavfilter     8. 44.100 /  8. 44.100
  libswscale      6.  7.100 /  6.  7.100
  libswresample   4.  7.100 /  4.  7.100
  libpostproc    56.  6.100 / 56.  6.100
[mov,mp4,m4a,3gp,3g2,mj2 @ 0xebf6f0] Auto-inserting h264_mp4toannexb bitstream filter
Input #0, concat, from 'list.txt':
  Duration: N/A, start: -0.021333, bitrate: 8420 kb/s
  Stream #0:0(und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], 8291 kb/s, 30 fps, 30 tbr, 15360 tbn
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc60.31.102 libx264
  Stream #0:1(und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 128 kb/s
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
Output #0, mp4, to 'out_b.mp4':
  Metadata:
    encoder         : Lavf59.27.100
  Stream #0:0(und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], q=2-31, 8291 kb/s, 30 fps, 30 tbr, 15360 tbn
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc60.31.102 libx264
  Stream #0:1(und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 128 kb/s
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
Stream mapping:
  Stream #0:0 -> #0:0 (copy)
  Stream #0:1 -> #0:1 (copy)
frame=    1 fps=0.0 q=-1.0 size=       0kB time=00:00:00.00 bitrate=N/A speed=N/A    
[mov,mp4,m4a,3gp,3g2,mj2 @ 0xedfc00] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0xebf410] Non-monotonous DTS in output stream 0:1; previous: 144384, current: 144000; changing to 144385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x14ff1a0] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0xebf410] Non-monotonous DTS in output stream 0:1; previous: 288384, current: 288000; changing to 288385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x14ff1a0] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0xebf410] Non-monotonous DTS in output stream 0:1; previous: 432384, current: 432000; changing to 432385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x14ff1a0] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0xebf410] Non-monotonous DTS in output stream 0:1; previous: 576384, current: 576000; changing to 576385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x14ff1a0] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0xebf410] Non-monotonous DTS in output stream 0:1; previous: 720384, current: 720000; changing to 720385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1520180] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0xebf410] Non-monotonous DTS in output stream 0:1; previous: 864384, current: 864000; changing to 864385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1520180] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0xebf410] Non-monotonous DTS in output stream 0:1; previous: 1008384, current: 1008000; changing to 1008385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1520180] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0xebf410] Non-monotonous DTS in output stream 0:1; previous: 1152384, current: 1152000; changing to 1152385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1520180] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0xebf410] Non-monotonous DTS in output stream 0:1; previous: 1296384, current: 1296000; changing to 1296385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1520180] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0xebf410] Non-monotonous DTS in output stream 0:1; previous: 1440384, current: 1440000; changing to 1440385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1520180] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0xebf410] Non-monotonous DTS in output stream 0:1; previous: 1584384, current: 1584000; changing to 1584385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1520180] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0xebf410] Non-monotonous DTS in output stream 0:1; previous: 1728384, current: 1728000; changing to 1728385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1520180] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0xebf410] Non-monotonous DTS in output stream 0:1; previous: 1872384, current: 1872000; changing to 1872385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1520180] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0xebf410] Non-monotonous DTS in output stream 0:1; previous: 2016384, current: 2016000; changing to 2016385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1520180] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0xebf410] Non-monotonous DTS in output stream 0:1; previous: 2160384, current: 2160000; changing to 2160385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1520180] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0xebf410] Non-monotonous DTS in output stream 0:1; previous: 2304384, current: 2304000; changing to 2304385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1520180] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0xebf410] Non-monotonous DTS in output stream 0:1; previous: 2448384, current: 2448000; changing to 2448385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1520180] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0xebf410] Non-monotonous DTS in output stream 0:1; previous: 2592384, current: 2592000; changing to 2592385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1520180] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0xebf410] Non-monotonous DTS in output stream 0:1; previous: 2736384, current: 2736000; changing to 2736385. This may result in incorrect timestamps in the output file.
[mp4 @ 0xebf410] Starting second pass: moving the moov atom to the beginning of the file
frame= 1800 fps=0.0 q=-1.0 Lsize=   59655kB time=00:01:00.02 bitrate=8140.9kbits/s speed= 147x    
video:58642kB audio:946kB subtitle:0kB other streams:0kB global headers:0kB muxing overhead: 0.111508%
Aborted()
ffmpeg version 5.1.4 Copyright (c) 2000-2023 the FFmpeg developers
  built with emcc (Emscripten gcc/clang-like replacement + linker emulating GNU ld) 3.1.40 (5c27e79dd0a9c4e27ef2326841698cdd4f6b5784)
  configuration: --target-os=none --arch=x86_32 --enable-cross-compile --disable-asm --disable-stripping --disable-programs --disable-doc --disable-debug --disable-runtime-cpudetect --disable-autodetect --nm=emnm --ar=emar --ranlib=emranlib --cc=emcc --cxx=em++ --objcc=emcc --dep-cc=emcc --extra-cflags='-I/opt/include -O3 -msimd128' --extra-cxxflags='-I/opt/include -O3 -msimd128' --disable-pthreads --disable-w32threads --disable-os2threads --enable-gpl --enable-libx264 --enable-libx265 --enable-libvpx --enable-libmp3lame --enable-libtheora --enable-libvorbis --enable-libopus --enable-zlib --enable-libwebp --enable-libfreetype --enable-libfribidi --enable-libass --enable-libzimg
  libavutil      57. 28.100 / 57. 28.100
  libavcodec     59. 37.100 / 59. 37.100
  libavformat    59. 27.100 / 59. 27.100
  libavdevice    59.  7.100 / 59.  7.100
  libavfilter     8. 44.100 /  8. 44.100
  libswscale      6.  7.100 /  6.  7.100
  libswresample   4.  7.100 /  4.  7.100
  libpostproc    56.  6.100 / 56.  6.100
Input #0, mov,mp4,m4a,3gp,3g2,mj2, from 'out_b.mp4':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Duration: 00:01:00.02, start: 0.000000, bitrate: 8141 kb/s
  Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], 8006 kb/s, 30 fps, 30 tbr, 15360 tbn (default)
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc60.31.102 libx264
  Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 129 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
Stream mapping:
  Stream #0:1 -> #0:0 (aac (native) -> pcm_s16le (native))
[silencedetect @ 0x14cf2a0] silence_start: 0
[silencedetect @ 0x14cf2a0] silence_end: 0.00695833 | silence_duration: 0.00695833
Output #0, null, to 'pipe:':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Stream #0:0(und): Audio: pcm_s16le, 48000 Hz, stereo, s16, 1536 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc59.37.100 pcm_s16le
[silencedetect @ 0x14cf2a0] silence_start: 3.02133
[silencedetect @ 0x14cf2a0] silence_end: 3.01587 | silence_duration: -0.00545833
[silencedetect @ 0x14cf2a0] silence_start: 6.0241
[silencedetect @ 0x14cf2a0] silence_end: 6.01335 | silence_duration: -0.01075
[silencedetect @ 0x14cf2a0] silence_start: 12.0214
[silencedetect @ 0x14cf2a0] silence_end: 12.0145 | silence_duration: -0.006875
[silencedetect @ 0x14cf2a0] silence_start: 15.022
[silencedetect @ 0x14cf2a0] silence_end: 15.0146 | silence_duration: -0.00733333
[silencedetect @ 0x14cf2a0] silence_start: 18.0244
[silencedetect @ 0x14cf2a0] silence_end: 18.009 | silence_duration: -0.0154583
[silencedetect @ 0x14cf2a0] silence_start: 18.0121
[silencedetect @ 0x14cf2a0] silence_end: 18.0149 | silence_duration: 0.00279167
[silencedetect @ 0x14cf2a0] silence_start: 24.0213
[silencedetect @ 0x14cf2a0] silence_end: 24.0174 | silence_duration: -0.0039375
[silencedetect @ 0x14cf2a0] silence_start: 27.0222
[silencedetect @ 0x14cf2a0] silence_end: 27.0161 | silence_duration: -0.00602083
[silencedetect @ 0x14cf2a0] silence_start: 30.0065
[silencedetect @ 0x14cf2a0] silence_end: 30.0099 | silence_duration: 0.0033125
size=N/A time=00:00:34.98 bitrate=N/A speed= 603x    
[silencedetect @ 0x14cf2a0] silence_start: 36.0213
[silencedetect @ 0x14cf2a0] silence_end: 36.0172 | silence_duration: -0.00408333
[silencedetect @ 0x14cf2a0] silence_start: 39.0213
[silencedetect @ 0x14cf2a0] silence_end: 39.0142 | silence_duration: -0.00710417
[silencedetect @ 0x14cf2a0] silence_start: 42.0237
[silencedetect @ 0x14cf2a0] silence_end: 42.0268 | silence_duration: 0.0030625
[silencedetect @ 0x14cf2a0] silence_start: 42.0273
[silencedetect @ 0x14cf2a0] silence_end: 42.0121 | silence_duration: -0.0151875
[silencedetect @ 0x14cf2a0] silence_start: 45.0105
[silencedetect @ 0x14cf2a0] silence_end: 45.0129 | silence_duration: 0.00239583
[silencedetect @ 0x14cf2a0] silence_start: 45.0132
[silencedetect @ 0x14cf2a0] silence_end: 45.0155 | silence_duration: 0.00229167
[silencedetect @ 0x14cf2a0] silence_start: 48.0214
[silencedetect @ 0x14cf2a0] silence_end: 48.0159 | silence_duration: -0.0055
[silencedetect @ 0x14cf2a0] silence_start: 51.0229
[silencedetect @ 0x14cf2a0] silence_end: 51.0145 | silence_duration: -0.00841667
[silencedetect @ 0x14cf2a0] silence_start: 54.0227
[silencedetect @ 0x14cf2a0] silence_end: 54.0253 | silence_duration: 0.00254167
[silencedetect @ 0x14cf2a0] silence_start: 54.026
[silencedetect @ 0x14cf2a0] silence_end: 54.0286 | silence_duration: 0.002625
[silencedetect @ 0x14cf2a0] silence_start: 54.0073
[silencedetect @ 0x14cf2a0] silence_end: 54.0141 | silence_duration: 0.0068125
[silencedetect @ 0x14cf2a0] silence_start: 60.0213
size=N/A time=00:01:00.02 bitrate=N/A speed= 706x    
video:0kB audio:11360kB subtitle:0kB other streams:0kB global headers:0kB muxing overhead: unknown
[silencedetect @ 0x14cf2a0] silence_end: 60.0293 | silence_duration: 0.008
Aborted()
```

#### b / PWA / 回2 / 成功 / 392 ms

```json
{
 "item": "b",
 "mode": "PWA",
 "run": 2,
 "startedAt": "2026-12-05T14:24:05.030Z",
 "ok": true,
 "ms": 392,
 "args": "-f concat -safe 0 -i list.txt -map 0 -c copy -movflags +faststart out_b.mp4",
 "streamCopy": {
  "video": true,
  "audio": true
 },
 "expectedTotalMs": 60000,
 "segments": 20,
 "outBytes": 61086735,
 "durationError": {
  "video": {
   "ms": 0,
   "frames": 0
  },
  "videoByFrames": {
   "ms": 0,
   "frames": 0
  },
  "videoPresentedExclEmptyEdit": {
   "ms": 0,
   "frames": 0
  },
  "audioPresented": {
   "ms": 22,
   "frames": 0.66
  },
  "audioMediaRaw": {
   "ms": 21.33,
   "frames": 0.64
  },
  "movie": {
   "ms": 22,
   "frames": 0.66
  }
 },
 "judgedOn": "映像トラック（mdhd尺＝フレーム数×フレーム間隔）。音声・movie尺は記録のみ（指示書更新版6章b）",
 "avOffset": {
  "videoLeadingEmptyMs": 21,
  "audioLeadingEmptyMs": 0
 },
 "videoCfr": true,
 "videoFps": 30,
 "summary": "copy(v/a)=true/true 映像1800f 映像尺誤差=0ms(0f) 音声尺誤差=22ms 映像頭の空き=21ms 境界無音max=12ms",
 "endedAt": "2026-12-05T14:24:05.519Z",
 "wentBackground": false
}
```

boundarySilence:
```json
[{"boundary": "1|2", "atMs": 3000, "silenceMs": 0, "intervals": [{"startMs": 3021.33, "endMs": 3015.87}]}, {"boundary": "2|3", "atMs": 6000, "silenceMs": 0, "intervals": [{"startMs": 6024.1, "endMs": 6013.35}]}, {"boundary": "3|4", "atMs": 9000, "silenceMs": 0, "intervals": []}, {"boundary": "4|5", "atMs": 12000, "silenceMs": 0, "intervals": [{"startMs": 12021.4, "endMs": 12014.5}]}, {"boundary": "5|6", "atMs": 15000, "silenceMs": 0, "intervals": [{"startMs": 15022, "endMs": 15014.6}]}, {"boundary": "6|7", "atMs": 18000, "silenceMs": 2.8, "intervals": [{"startMs": 18024.4, "endMs": 18009}, {"startMs": 18012.1, "endMs": 18014.9}]}, {"boundary": "7|8", "atMs": 21000, "silenceMs": 0, "intervals": []}, {"boundary": "8|9", "atMs": 24000, "silenceMs": 0, "intervals": [{"startMs": 24021.3, "endMs": 24017.4}]}, {"boundary": "9|10", "atMs": 27000, "silenceMs": 0, "intervals": [{"startMs": 27022.2, "endMs": 27016.1}]}, {"boundary": "10|11", "atMs": 30000, "silenceMs": 3.4, "intervals": [{"startMs": 30006.5, "endMs": 30009.9}]}, {"boundary": "11|12", "atMs": 33000, "silenceMs": 0, "intervals": []}, {"boundary": "12|13", "atMs": 36000, "silenceMs": 0, "intervals": [{"startMs": 36021.3, "endMs": 36017.2}]}, {"boundary": "13|14", "atMs": 39000, "silenceMs": 0, "intervals": [{"startMs": 39021.3, "endMs": 39014.2}]}, {"boundary": "14|15", "atMs": 42000, "silenceMs": 3.1, "intervals": [{"startMs": 42023.7, "endMs": 42026.8}, {"startMs": 42027.3, "endMs": 42012.1}]}, {"boundary": "15|16", "atMs": 45000, "silenceMs": 4.7, "intervals": [{"startMs": 45010.5, "endMs": 45012.9}, {"startMs": 45013.2, "endMs": 45015.5}]}, {"boundary": "16|17", "atMs": 48000, "silenceMs": 0, "intervals": [{"startMs": 48021.4, "endMs": 48015.9}]}, {"boundary": "17|18", "atMs": 51000, "silenceMs": 0, "intervals": [{"startMs": 51022.9, "endMs": 51014.5}]}, {"boundary": "18|19", "atMs": 54000, "silenceMs": 12, "intervals": [{"startMs": 54022.7, "endMs": 54025.3}, {"startMs": 54026, "endMs": 54028.6}, {"startMs": 54007.3, "endMs": 54014.1}]}, {"boundary": "19|20", "atMs": 57000, "silenceMs": 0, "intervals": []}]
```

silenceAll:
```json
[{"startMs": 0, "endMs": 6.96}, {"startMs": 3021.33, "endMs": 3015.87}, {"startMs": 6024.1, "endMs": 6013.35}, {"startMs": 12021.4, "endMs": 12014.5}, {"startMs": 15022, "endMs": 15014.6}, {"startMs": 18024.4, "endMs": 18009}, {"startMs": 18012.1, "endMs": 18014.9}, {"startMs": 24021.3, "endMs": 24017.4}, {"startMs": 27022.2, "endMs": 27016.1}, {"startMs": 30006.5, "endMs": 30009.9}, {"startMs": 36021.3, "endMs": 36017.2}, {"startMs": 39021.3, "endMs": 39014.2}, {"startMs": 42023.7, "endMs": 42026.8}, {"startMs": 42027.3, "endMs": 42012.1}, {"startMs": 45010.5, "endMs": 45012.9}, {"startMs": 45013.2, "endMs": 45015.5}, {"startMs": 48021.4, "endMs": 48015.9}, {"startMs": 51022.9, "endMs": 51014.5}, {"startMs": 54022.7, "endMs": 54025.3}, {"startMs": 54026, "endMs": 54028.6}, {"startMs": 54007.3, "endMs": 54014.1}, {"startMs": 60021.3, "endMs": 60029.3}]
```

silenceRaw:
```json
["[silencedetect @ 0x152c3e0] silence_start: 0", "[silencedetect @ 0x152c3e0] silence_end: 0.00695833 | silence_duration: 0.00695833", "[silencedetect @ 0x152c3e0] silence_start: 3.02133", "[silencedetect @ 0x152c3e0] silence_end: 3.01587 | silence_duration: -0.00545833", "[silencedetect @ 0x152c3e0] silence_start: 6.0241", "[silencedetect @ 0x152c3e0] silence_end: 6.01335 | silence_duration: -0.01075", "[silencedetect @ 0x152c3e0] silence_start: 12.0214", "[silencedetect @ 0x152c3e0] silence_end: 12.0145 | silence_duration: -0.006875", "[silencedetect @ 0x152c3e0] silence_start: 15.022", "[silencedetect @ 0x152c3e0] silence_end: 15.0146 | silence_duration: -0.00733333", "[silencedetect @ 0x152c3e0] silence_start: 18.0244", "[silencedetect @ 0x152c3e0] silence_end: 18.009 | silence_duration: -0.0154583", "[silencedetect @ 0x152c3e0] silence_start: 18.0121", "[silencedetect @ 0x152c3e0] silence_end: 18.0149 | silence_duration: 0.00279167", "[silencedetect @ 0x152c3e0] silence_start: 24.0213", "[silencedetect @ 0x152c3e0] silence_end: 24.0174 | silence_duration: -0.0039375", "[silencedetect @ 0x152c3e0] silence_start: 27.0222", "[silencedetect @ 0x152c3e0] silence_end: 27.0161 | silence_duration: -0.00602083", "[silencedetect @ 0x152c3e0] silence_start: 30.0065", "[silencedetect @ 0x152c3e0] silence_end: 30.0099 | silence_duration: 0.0033125", "[silencedetect @ 0x152c3e0] silence_start: 36.0213", "[silencedetect @ 0x152c3e0] silence_end: 36.0172 | silence_duration: -0.00408333", "[silencedetect @ 0x152c3e0] silence_start: 39.0213", "[silencedetect @ 0x152c3e0] silence_end: 39.0142 | silence_duration: -0.00710417", "[silencedetect @ 0x152c3e0] silence_start: 42.0237", "[silencedetect @ 0x152c3e0] silence_end: 42.0268 | silence_duration: 0.0030625", "[silencedetect @ 0x152c3e0] silence_start: 42.0273", "[silencedetect @ 0x152c3e0] silence_end: 42.0121 | silence_duration: -0.0151875", "[silencedetect @ 0x152c3e0] silence_start: 45.0105", "[silencedetect @ 0x152c3e0] silence_end: 45.0129 | silence_duration: 0.00239583", "[silencedetect @ 0x152c3e0] silence_start: 45.0132", "[silencedetect @ 0x152c3e0] silence_end: 45.0155 | silence_duration: 0.00229167", "[silencedetect @ 0x152c3e0] silence_start: 48.0214", "[silencedetect @ 0x152c3e0] silence_end: 48.0159 | silence_duration: -0.0055", "[silencedetect @ 0x152c3e0] silence_start: 51.0229", "[silencedetect @ 0x152c3e0] silence_end: 51.0145 | silence_duration: -0.00841667", "[silencedetect @ 0x152c3e0] silence_start: 54.0227", "[silencedetect @ 0x152c3e0] silence_end: 54.0253 | silence_duration: 0.00254167", "[silencedetect @ 0x152c3e0] silence_start: 54.026", "[silencedetect @ 0x152c3e0] silence_end: 54.0286 | silence_duration: 0.002625", "[silencedetect @ 0x152c3e0] silence_start: 54.0073", "[silencedetect @ 0x152c3e0] silence_end: 54.0141 | silence_duration: 0.0068125", "[silencedetect @ 0x152c3e0] silence_start: 60.0213", "[silencedetect @ 0x152c3e0] silence_end: 60.0293 | silence_duration: 0.008"]
```

ffmpegログ（全文）:
```
ffmpeg version 5.1.4 Copyright (c) 2000-2023 the FFmpeg developers
  built with emcc (Emscripten gcc/clang-like replacement + linker emulating GNU ld) 3.1.40 (5c27e79dd0a9c4e27ef2326841698cdd4f6b5784)
  configuration: --target-os=none --arch=x86_32 --enable-cross-compile --disable-asm --disable-stripping --disable-programs --disable-doc --disable-debug --disable-runtime-cpudetect --disable-autodetect --nm=emnm --ar=emar --ranlib=emranlib --cc=emcc --cxx=em++ --objcc=emcc --dep-cc=emcc --extra-cflags='-I/opt/include -O3 -msimd128' --extra-cxxflags='-I/opt/include -O3 -msimd128' --disable-pthreads --disable-w32threads --disable-os2threads --enable-gpl --enable-libx264 --enable-libx265 --enable-libvpx --enable-libmp3lame --enable-libtheora --enable-libvorbis --enable-libopus --enable-zlib --enable-libwebp --enable-libfreetype --enable-libfribidi --enable-libass --enable-libzimg
  libavutil      57. 28.100 / 57. 28.100
  libavcodec     59. 37.100 / 59. 37.100
  libavformat    59. 27.100 / 59. 27.100
  libavdevice    59.  7.100 / 59.  7.100
  libavfilter     8. 44.100 /  8. 44.100
  libswscale      6.  7.100 /  6.  7.100
  libswresample   4.  7.100 /  4.  7.100
  libpostproc    56.  6.100 / 56.  6.100
[mov,mp4,m4a,3gp,3g2,mj2 @ 0xebf6f0] Auto-inserting h264_mp4toannexb bitstream filter
Input #0, concat, from 'list.txt':
  Duration: N/A, start: -0.021333, bitrate: 8420 kb/s
  Stream #0:0(und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], 8291 kb/s, 30 fps, 30 tbr, 15360 tbn
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc60.31.102 libx264
  Stream #0:1(und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 128 kb/s
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
Output #0, mp4, to 'out_b.mp4':
  Metadata:
    encoder         : Lavf59.27.100
  Stream #0:0(und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], q=2-31, 8291 kb/s, 30 fps, 30 tbr, 15360 tbn
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc60.31.102 libx264
  Stream #0:1(und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 128 kb/s
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
Stream mapping:
  Stream #0:0 -> #0:0 (copy)
  Stream #0:1 -> #0:1 (copy)
[mov,mp4,m4a,3gp,3g2,mj2 @ 0xfe8300] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x14ff930] Non-monotonous DTS in output stream 0:1; previous: 144384, current: 144000; changing to 144385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0xebf8e0] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x14ff930] Non-monotonous DTS in output stream 0:1; previous: 288384, current: 288000; changing to 288385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x14cfab0] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x14ff930] Non-monotonous DTS in output stream 0:1; previous: 432384, current: 432000; changing to 432385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0xfe88e0] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x14ff930] Non-monotonous DTS in output stream 0:1; previous: 576384, current: 576000; changing to 576385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0xf9f170] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x14ff930] Non-monotonous DTS in output stream 0:1; previous: 720384, current: 720000; changing to 720385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0xf9f150] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x14ff930] Non-monotonous DTS in output stream 0:1; previous: 864384, current: 864000; changing to 864385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0xf9f130] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x14ff930] Non-monotonous DTS in output stream 0:1; previous: 1008384, current: 1008000; changing to 1008385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0xebf430] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x14ff930] Non-monotonous DTS in output stream 0:1; previous: 1152384, current: 1152000; changing to 1152385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0xebf430] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x14ff930] Non-monotonous DTS in output stream 0:1; previous: 1296384, current: 1296000; changing to 1296385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0xebf430] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x14ff930] Non-monotonous DTS in output stream 0:1; previous: 1440384, current: 1440000; changing to 1440385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0xebf430] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x14ff930] Non-monotonous DTS in output stream 0:1; previous: 1584384, current: 1584000; changing to 1584385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0xebf430] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x14ff930] Non-monotonous DTS in output stream 0:1; previous: 1728384, current: 1728000; changing to 1728385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0xebf430] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x14ff930] Non-monotonous DTS in output stream 0:1; previous: 1872384, current: 1872000; changing to 1872385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0xf9f570] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x14ff930] Non-monotonous DTS in output stream 0:1; previous: 2016384, current: 2016000; changing to 2016385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0xf9f570] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x14ff930] Non-monotonous DTS in output stream 0:1; previous: 2160384, current: 2160000; changing to 2160385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0xf9f570] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x14ff930] Non-monotonous DTS in output stream 0:1; previous: 2304384, current: 2304000; changing to 2304385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0xf9f570] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x14ff930] Non-monotonous DTS in output stream 0:1; previous: 2448384, current: 2448000; changing to 2448385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0xf9f570] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x14ff930] Non-monotonous DTS in output stream 0:1; previous: 2592384, current: 2592000; changing to 2592385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0xf4ddc0] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x14ff930] Non-monotonous DTS in output stream 0:1; previous: 2736384, current: 2736000; changing to 2736385. This may result in incorrect timestamps in the output file.
[mp4 @ 0x14ff930] Starting second pass: moving the moov atom to the beginning of the file
frame= 1800 fps=0.0 q=-1.0 Lsize=   59655kB time=00:01:00.02 bitrate=8140.9kbits/s speed= 169x    
video:58642kB audio:946kB subtitle:0kB other streams:0kB global headers:0kB muxing overhead: 0.111508%
Aborted()
ffmpeg version 5.1.4 Copyright (c) 2000-2023 the FFmpeg developers
  built with emcc (Emscripten gcc/clang-like replacement + linker emulating GNU ld) 3.1.40 (5c27e79dd0a9c4e27ef2326841698cdd4f6b5784)
  configuration: --target-os=none --arch=x86_32 --enable-cross-compile --disable-asm --disable-stripping --disable-programs --disable-doc --disable-debug --disable-runtime-cpudetect --disable-autodetect --nm=emnm --ar=emar --ranlib=emranlib --cc=emcc --cxx=em++ --objcc=emcc --dep-cc=emcc --extra-cflags='-I/opt/include -O3 -msimd128' --extra-cxxflags='-I/opt/include -O3 -msimd128' --disable-pthreads --disable-w32threads --disable-os2threads --enable-gpl --enable-libx264 --enable-libx265 --enable-libvpx --enable-libmp3lame --enable-libtheora --enable-libvorbis --enable-libopus --enable-zlib --enable-libwebp --enable-libfreetype --enable-libfribidi --enable-libass --enable-libzimg
  libavutil      57. 28.100 / 57. 28.100
  libavcodec     59. 37.100 / 59. 37.100
  libavformat    59. 27.100 / 59. 27.100
  libavdevice    59.  7.100 / 59.  7.100
  libavfilter     8. 44.100 /  8. 44.100
  libswscale      6.  7.100 /  6.  7.100
  libswresample   4.  7.100 /  4.  7.100
  libpostproc    56.  6.100 / 56.  6.100
Input #0, mov,mp4,m4a,3gp,3g2,mj2, from 'out_b.mp4':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Duration: 00:01:00.02, start: 0.000000, bitrate: 8141 kb/s
  Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], 8006 kb/s, 30 fps, 30 tbr, 15360 tbn (default)
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc60.31.102 libx264
  Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 129 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
Stream mapping:
  Stream #0:1 -> #0:0 (aac (native) -> pcm_s16le (native))
[silencedetect @ 0x152c3e0] silence_start: 0
[silencedetect @ 0x152c3e0] silence_end: 0.00695833 | silence_duration: 0.00695833
Output #0, null, to 'pipe:':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Stream #0:0(und): Audio: pcm_s16le, 48000 Hz, stereo, s16, 1536 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc59.37.100 pcm_s16le
[silencedetect @ 0x152c3e0] silence_start: 3.02133
[silencedetect @ 0x152c3e0] silence_end: 3.01587 | silence_duration: -0.00545833
[silencedetect @ 0x152c3e0] silence_start: 6.0241
[silencedetect @ 0x152c3e0] silence_end: 6.01335 | silence_duration: -0.01075
[silencedetect @ 0x152c3e0] silence_start: 12.0214
[silencedetect @ 0x152c3e0] silence_end: 12.0145 | silence_duration: -0.006875
[silencedetect @ 0x152c3e0] silence_start: 15.022
[silencedetect @ 0x152c3e0] silence_end: 15.0146 | silence_duration: -0.00733333
[silencedetect @ 0x152c3e0] silence_start: 18.0244
[silencedetect @ 0x152c3e0] silence_end: 18.009 | silence_duration: -0.0154583
[silencedetect @ 0x152c3e0] silence_start: 18.0121
[silencedetect @ 0x152c3e0] silence_end: 18.0149 | silence_duration: 0.00279167
[silencedetect @ 0x152c3e0] silence_start: 24.0213
[silencedetect @ 0x152c3e0] silence_end: 24.0174 | silence_duration: -0.0039375
[silencedetect @ 0x152c3e0] silence_start: 27.0222
[silencedetect @ 0x152c3e0] silence_end: 27.0161 | silence_duration: -0.00602083
size=N/A time=00:00:29.13 bitrate=N/A speed= 940x    
[silencedetect @ 0x152c3e0] silence_start: 30.0065
[silencedetect @ 0x152c3e0] silence_end: 30.0099 | silence_duration: 0.0033125
[silencedetect @ 0x152c3e0] silence_start: 36.0213
[silencedetect @ 0x152c3e0] silence_end: 36.0172 | silence_duration: -0.00408333
[silencedetect @ 0x152c3e0] silence_start: 39.0213
[silencedetect @ 0x152c3e0] silence_end: 39.0142 | silence_duration: -0.00710417
[silencedetect @ 0x152c3e0] silence_start: 42.0237
[silencedetect @ 0x152c3e0] silence_end: 42.0268 | silence_duration: 0.0030625
[silencedetect @ 0x152c3e0] silence_start: 42.0273
[silencedetect @ 0x152c3e0] silence_end: 42.0121 | silence_duration: -0.0151875
[silencedetect @ 0x152c3e0] silence_start: 45.0105
[silencedetect @ 0x152c3e0] silence_end: 45.0129 | silence_duration: 0.00239583
[silencedetect @ 0x152c3e0] silence_start: 45.0132
[silencedetect @ 0x152c3e0] silence_end: 45.0155 | silence_duration: 0.00229167
[silencedetect @ 0x152c3e0] silence_start: 48.0214
[silencedetect @ 0x152c3e0] silence_end: 48.0159 | silence_duration: -0.0055
[silencedetect @ 0x152c3e0] silence_start: 51.0229
[silencedetect @ 0x152c3e0] silence_end: 51.0145 | silence_duration: -0.00841667
[silencedetect @ 0x152c3e0] silence_start: 54.0227
[silencedetect @ 0x152c3e0] silence_end: 54.0253 | silence_duration: 0.00254167
[silencedetect @ 0x152c3e0] silence_start: 54.026
[silencedetect @ 0x152c3e0] silence_end: 54.0286 | silence_duration: 0.002625
[silencedetect @ 0x152c3e0] silence_start: 54.0073
[silencedetect @ 0x152c3e0] silence_end: 54.0141 | silence_duration: 0.0068125
[silencedetect @ 0x152c3e0] silence_start: 60.0213
size=N/A time=00:01:00.02 bitrate=N/A speed=1.05e+03x    
video:0kB audio:11360kB subtitle:0kB other streams:0kB global headers:0kB muxing overhead: unknown
[silencedetect @ 0x152c3e0] silence_end: 60.0293 | silence_duration: 0.008
Aborted()
```

#### b / PWA / 回3 / 成功 / 417 ms

```json
{
 "item": "b",
 "mode": "PWA",
 "run": 3,
 "startedAt": "2026-12-05T14:24:05.519Z",
 "ok": true,
 "ms": 417,
 "args": "-f concat -safe 0 -i list.txt -map 0 -c copy -movflags +faststart out_b.mp4",
 "streamCopy": {
  "video": true,
  "audio": true
 },
 "expectedTotalMs": 60000,
 "segments": 20,
 "outBytes": 61086735,
 "durationError": {
  "video": {
   "ms": 0,
   "frames": 0
  },
  "videoByFrames": {
   "ms": 0,
   "frames": 0
  },
  "videoPresentedExclEmptyEdit": {
   "ms": 0,
   "frames": 0
  },
  "audioPresented": {
   "ms": 22,
   "frames": 0.66
  },
  "audioMediaRaw": {
   "ms": 21.33,
   "frames": 0.64
  },
  "movie": {
   "ms": 22,
   "frames": 0.66
  }
 },
 "judgedOn": "映像トラック（mdhd尺＝フレーム数×フレーム間隔）。音声・movie尺は記録のみ（指示書更新版6章b）",
 "avOffset": {
  "videoLeadingEmptyMs": 21,
  "audioLeadingEmptyMs": 0
 },
 "videoCfr": true,
 "videoFps": 30,
 "summary": "copy(v/a)=true/true 映像1800f 映像尺誤差=0ms(0f) 音声尺誤差=22ms 映像頭の空き=21ms 境界無音max=12ms",
 "endedAt": "2026-12-05T14:24:06.037Z",
 "wentBackground": false
}
```

boundarySilence:
```json
[{"boundary": "1|2", "atMs": 3000, "silenceMs": 0, "intervals": [{"startMs": 3021.33, "endMs": 3015.87}]}, {"boundary": "2|3", "atMs": 6000, "silenceMs": 0, "intervals": [{"startMs": 6024.1, "endMs": 6013.35}]}, {"boundary": "3|4", "atMs": 9000, "silenceMs": 0, "intervals": []}, {"boundary": "4|5", "atMs": 12000, "silenceMs": 0, "intervals": [{"startMs": 12021.4, "endMs": 12014.5}]}, {"boundary": "5|6", "atMs": 15000, "silenceMs": 0, "intervals": [{"startMs": 15022, "endMs": 15014.6}]}, {"boundary": "6|7", "atMs": 18000, "silenceMs": 2.8, "intervals": [{"startMs": 18024.4, "endMs": 18009}, {"startMs": 18012.1, "endMs": 18014.9}]}, {"boundary": "7|8", "atMs": 21000, "silenceMs": 0, "intervals": []}, {"boundary": "8|9", "atMs": 24000, "silenceMs": 0, "intervals": [{"startMs": 24021.3, "endMs": 24017.4}]}, {"boundary": "9|10", "atMs": 27000, "silenceMs": 0, "intervals": [{"startMs": 27022.2, "endMs": 27016.1}]}, {"boundary": "10|11", "atMs": 30000, "silenceMs": 3.4, "intervals": [{"startMs": 30006.5, "endMs": 30009.9}]}, {"boundary": "11|12", "atMs": 33000, "silenceMs": 0, "intervals": []}, {"boundary": "12|13", "atMs": 36000, "silenceMs": 0, "intervals": [{"startMs": 36021.3, "endMs": 36017.2}]}, {"boundary": "13|14", "atMs": 39000, "silenceMs": 0, "intervals": [{"startMs": 39021.3, "endMs": 39014.2}]}, {"boundary": "14|15", "atMs": 42000, "silenceMs": 3.1, "intervals": [{"startMs": 42023.7, "endMs": 42026.8}, {"startMs": 42027.3, "endMs": 42012.1}]}, {"boundary": "15|16", "atMs": 45000, "silenceMs": 4.7, "intervals": [{"startMs": 45010.5, "endMs": 45012.9}, {"startMs": 45013.2, "endMs": 45015.5}]}, {"boundary": "16|17", "atMs": 48000, "silenceMs": 0, "intervals": [{"startMs": 48021.4, "endMs": 48015.9}]}, {"boundary": "17|18", "atMs": 51000, "silenceMs": 0, "intervals": [{"startMs": 51022.9, "endMs": 51014.5}]}, {"boundary": "18|19", "atMs": 54000, "silenceMs": 12, "intervals": [{"startMs": 54022.7, "endMs": 54025.3}, {"startMs": 54026, "endMs": 54028.6}, {"startMs": 54007.3, "endMs": 54014.1}]}, {"boundary": "19|20", "atMs": 57000, "silenceMs": 0, "intervals": []}]
```

silenceAll:
```json
[{"startMs": 0, "endMs": 6.96}, {"startMs": 3021.33, "endMs": 3015.87}, {"startMs": 6024.1, "endMs": 6013.35}, {"startMs": 12021.4, "endMs": 12014.5}, {"startMs": 15022, "endMs": 15014.6}, {"startMs": 18024.4, "endMs": 18009}, {"startMs": 18012.1, "endMs": 18014.9}, {"startMs": 24021.3, "endMs": 24017.4}, {"startMs": 27022.2, "endMs": 27016.1}, {"startMs": 30006.5, "endMs": 30009.9}, {"startMs": 36021.3, "endMs": 36017.2}, {"startMs": 39021.3, "endMs": 39014.2}, {"startMs": 42023.7, "endMs": 42026.8}, {"startMs": 42027.3, "endMs": 42012.1}, {"startMs": 45010.5, "endMs": 45012.9}, {"startMs": 45013.2, "endMs": 45015.5}, {"startMs": 48021.4, "endMs": 48015.9}, {"startMs": 51022.9, "endMs": 51014.5}, {"startMs": 54022.7, "endMs": 54025.3}, {"startMs": 54026, "endMs": 54028.6}, {"startMs": 54007.3, "endMs": 54014.1}, {"startMs": 60021.3, "endMs": 60029.3}]
```

silenceRaw:
```json
["[silencedetect @ 0x15cc4a0] silence_start: 0", "[silencedetect @ 0x15cc4a0] silence_end: 0.00695833 | silence_duration: 0.00695833", "[silencedetect @ 0x15cc4a0] silence_start: 3.02133", "[silencedetect @ 0x15cc4a0] silence_end: 3.01587 | silence_duration: -0.00545833", "[silencedetect @ 0x15cc4a0] silence_start: 6.0241", "[silencedetect @ 0x15cc4a0] silence_end: 6.01335 | silence_duration: -0.01075", "[silencedetect @ 0x15cc4a0] silence_start: 12.0214", "[silencedetect @ 0x15cc4a0] silence_end: 12.0145 | silence_duration: -0.006875", "[silencedetect @ 0x15cc4a0] silence_start: 15.022", "[silencedetect @ 0x15cc4a0] silence_end: 15.0146 | silence_duration: -0.00733333", "[silencedetect @ 0x15cc4a0] silence_start: 18.0244", "[silencedetect @ 0x15cc4a0] silence_end: 18.009 | silence_duration: -0.0154583", "[silencedetect @ 0x15cc4a0] silence_start: 18.0121", "[silencedetect @ 0x15cc4a0] silence_end: 18.0149 | silence_duration: 0.00279167", "[silencedetect @ 0x15cc4a0] silence_start: 24.0213", "[silencedetect @ 0x15cc4a0] silence_end: 24.0174 | silence_duration: -0.0039375", "[silencedetect @ 0x15cc4a0] silence_start: 27.0222", "[silencedetect @ 0x15cc4a0] silence_end: 27.0161 | silence_duration: -0.00602083", "[silencedetect @ 0x15cc4a0] silence_start: 30.0065", "[silencedetect @ 0x15cc4a0] silence_end: 30.0099 | silence_duration: 0.0033125", "[silencedetect @ 0x15cc4a0] silence_start: 36.0213", "[silencedetect @ 0x15cc4a0] silence_end: 36.0172 | silence_duration: -0.00408333", "[silencedetect @ 0x15cc4a0] silence_start: 39.0213", "[silencedetect @ 0x15cc4a0] silence_end: 39.0142 | silence_duration: -0.00710417", "[silencedetect @ 0x15cc4a0] silence_start: 42.0237", "[silencedetect @ 0x15cc4a0] silence_end: 42.0268 | silence_duration: 0.0030625", "[silencedetect @ 0x15cc4a0] silence_start: 42.0273", "[silencedetect @ 0x15cc4a0] silence_end: 42.0121 | silence_duration: -0.0151875", "[silencedetect @ 0x15cc4a0] silence_start: 45.0105", "[silencedetect @ 0x15cc4a0] silence_end: 45.0129 | silence_duration: 0.00239583", "[silencedetect @ 0x15cc4a0] silence_start: 45.0132", "[silencedetect @ 0x15cc4a0] silence_end: 45.0155 | silence_duration: 0.00229167", "[silencedetect @ 0x15cc4a0] silence_start: 48.0214", "[silencedetect @ 0x15cc4a0] silence_end: 48.0159 | silence_duration: -0.0055", "[silencedetect @ 0x15cc4a0] silence_start: 51.0229", "[silencedetect @ 0x15cc4a0] silence_end: 51.0145 | silence_duration: -0.00841667", "[silencedetect @ 0x15cc4a0] silence_start: 54.0227", "[silencedetect @ 0x15cc4a0] silence_end: 54.0253 | silence_duration: 0.00254167", "[silencedetect @ 0x15cc4a0] silence_start: 54.026", "[silencedetect @ 0x15cc4a0] silence_end: 54.0286 | silence_duration: 0.002625", "[silencedetect @ 0x15cc4a0] silence_start: 54.0073", "[silencedetect @ 0x15cc4a0] silence_end: 54.0141 | silence_duration: 0.0068125", "[silencedetect @ 0x15cc4a0] silence_start: 60.0213", "[silencedetect @ 0x15cc4a0] silence_end: 60.0293 | silence_duration: 0.008"]
```

ffmpegログ（全文）:
```
ffmpeg version 5.1.4 Copyright (c) 2000-2023 the FFmpeg developers
  built with emcc (Emscripten gcc/clang-like replacement + linker emulating GNU ld) 3.1.40 (5c27e79dd0a9c4e27ef2326841698cdd4f6b5784)
  configuration: --target-os=none --arch=x86_32 --enable-cross-compile --disable-asm --disable-stripping --disable-programs --disable-doc --disable-debug --disable-runtime-cpudetect --disable-autodetect --nm=emnm --ar=emar --ranlib=emranlib --cc=emcc --cxx=em++ --objcc=emcc --dep-cc=emcc --extra-cflags='-I/opt/include -O3 -msimd128' --extra-cxxflags='-I/opt/include -O3 -msimd128' --disable-pthreads --disable-w32threads --disable-os2threads --enable-gpl --enable-libx264 --enable-libx265 --enable-libvpx --enable-libmp3lame --enable-libtheora --enable-libvorbis --enable-libopus --enable-zlib --enable-libwebp --enable-libfreetype --enable-libfribidi --enable-libass --enable-libzimg
  libavutil      57. 28.100 / 57. 28.100
  libavcodec     59. 37.100 / 59. 37.100
  libavformat    59. 27.100 / 59. 27.100
  libavdevice    59.  7.100 / 59.  7.100
  libavfilter     8. 44.100 /  8. 44.100
  libswscale      6.  7.100 /  6.  7.100
  libswresample   4.  7.100 /  4.  7.100
  libpostproc    56.  6.100 / 56.  6.100
[mov,mp4,m4a,3gp,3g2,mj2 @ 0xebf6f0] Auto-inserting h264_mp4toannexb bitstream filter
Input #0, concat, from 'list.txt':
  Duration: N/A, start: -0.021333, bitrate: 8420 kb/s
  Stream #0:0(und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], 8291 kb/s, 30 fps, 30 tbr, 15360 tbn
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc60.31.102 libx264
  Stream #0:1(und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 128 kb/s
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
Output #0, mp4, to 'out_b.mp4':
  Metadata:
    encoder         : Lavf59.27.100
  Stream #0:0(und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], q=2-31, 8291 kb/s, 30 fps, 30 tbr, 15360 tbn
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc60.31.102 libx264
  Stream #0:1(und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 128 kb/s
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
Stream mapping:
  Stream #0:0 -> #0:0 (copy)
  Stream #0:1 -> #0:1 (copy)
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1518e80] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x151da30] Non-monotonous DTS in output stream 0:1; previous: 144384, current: 144000; changing to 144385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1518e80] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x151da30] Non-monotonous DTS in output stream 0:1; previous: 288384, current: 288000; changing to 288385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1518e80] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x151da30] Non-monotonous DTS in output stream 0:1; previous: 432384, current: 432000; changing to 432385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0xedee90] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x151da30] Non-monotonous DTS in output stream 0:1; previous: 576384, current: 576000; changing to 576385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1518e80] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x151da30] Non-monotonous DTS in output stream 0:1; previous: 720384, current: 720000; changing to 720385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1518e80] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x151da30] Non-monotonous DTS in output stream 0:1; previous: 864384, current: 864000; changing to 864385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1518e80] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x151da30] Non-monotonous DTS in output stream 0:1; previous: 1008384, current: 1008000; changing to 1008385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1518e80] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x151da30] Non-monotonous DTS in output stream 0:1; previous: 1152384, current: 1152000; changing to 1152385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1518e80] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x151da30] Non-monotonous DTS in output stream 0:1; previous: 1296384, current: 1296000; changing to 1296385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1518e80] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x151da30] Non-monotonous DTS in output stream 0:1; previous: 1440384, current: 1440000; changing to 1440385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1518e80] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x151da30] Non-monotonous DTS in output stream 0:1; previous: 1584384, current: 1584000; changing to 1584385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1518e80] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x151da30] Non-monotonous DTS in output stream 0:1; previous: 1728384, current: 1728000; changing to 1728385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1518e80] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x151da30] Non-monotonous DTS in output stream 0:1; previous: 1872384, current: 1872000; changing to 1872385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x151c2b0] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x151da30] Non-monotonous DTS in output stream 0:1; previous: 2016384, current: 2016000; changing to 2016385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1518e80] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x151da30] Non-monotonous DTS in output stream 0:1; previous: 2160384, current: 2160000; changing to 2160385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1518e80] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x151da30] Non-monotonous DTS in output stream 0:1; previous: 2304384, current: 2304000; changing to 2304385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1518e80] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x151da30] Non-monotonous DTS in output stream 0:1; previous: 2448384, current: 2448000; changing to 2448385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0xf9d030] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x151da30] Non-monotonous DTS in output stream 0:1; previous: 2592384, current: 2592000; changing to 2592385. This may result in incorrect timestamps in the output file.
[mov,mp4,m4a,3gp,3g2,mj2 @ 0x1518e80] Auto-inserting h264_mp4toannexb bitstream filter
[mp4 @ 0x151da30] Non-monotonous DTS in output stream 0:1; previous: 2736384, current: 2736000; changing to 2736385. This may result in incorrect timestamps in the output file.
[mp4 @ 0x151da30] Starting second pass: moving the moov atom to the beginning of the file
frame= 1800 fps=0.0 q=-1.0 Lsize=   59655kB time=00:01:00.02 bitrate=8140.9kbits/s speed= 159x    
video:58642kB audio:946kB subtitle:0kB other streams:0kB global headers:0kB muxing overhead: 0.111508%
Aborted()
ffmpeg version 5.1.4 Copyright (c) 2000-2023 the FFmpeg developers
  built with emcc (Emscripten gcc/clang-like replacement + linker emulating GNU ld) 3.1.40 (5c27e79dd0a9c4e27ef2326841698cdd4f6b5784)
  configuration: --target-os=none --arch=x86_32 --enable-cross-compile --disable-asm --disable-stripping --disable-programs --disable-doc --disable-debug --disable-runtime-cpudetect --disable-autodetect --nm=emnm --ar=emar --ranlib=emranlib --cc=emcc --cxx=em++ --objcc=emcc --dep-cc=emcc --extra-cflags='-I/opt/include -O3 -msimd128' --extra-cxxflags='-I/opt/include -O3 -msimd128' --disable-pthreads --disable-w32threads --disable-os2threads --enable-gpl --enable-libx264 --enable-libx265 --enable-libvpx --enable-libmp3lame --enable-libtheora --enable-libvorbis --enable-libopus --enable-zlib --enable-libwebp --enable-libfreetype --enable-libfribidi --enable-libass --enable-libzimg
  libavutil      57. 28.100 / 57. 28.100
  libavcodec     59. 37.100 / 59. 37.100
  libavformat    59. 27.100 / 59. 27.100
  libavdevice    59.  7.100 / 59.  7.100
  libavfilter     8. 44.100 /  8. 44.100
  libswscale      6.  7.100 /  6.  7.100
  libswresample   4.  7.100 /  4.  7.100
  libpostproc    56.  6.100 / 56.  6.100
Input #0, mov,mp4,m4a,3gp,3g2,mj2, from 'out_b.mp4':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Duration: 00:01:00.02, start: 0.000000, bitrate: 8141 kb/s
  Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], 8006 kb/s, 30 fps, 30 tbr, 15360 tbn (default)
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc60.31.102 libx264
  Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 129 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
Stream mapping:
  Stream #0:1 -> #0:0 (aac (native) -> pcm_s16le (native))
[silencedetect @ 0x15cc4a0] silence_start: 0
[silencedetect @ 0x15cc4a0] silence_end: 0.00695833 | silence_duration: 0.00695833
Output #0, null, to 'pipe:':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Stream #0:0(und): Audio: pcm_s16le, 48000 Hz, stereo, s16, 1536 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc59.37.100 pcm_s16le
[silencedetect @ 0x15cc4a0] silence_start: 3.02133
[silencedetect @ 0x15cc4a0] silence_end: 3.01587 | silence_duration: -0.00545833
[silencedetect @ 0x15cc4a0] silence_start: 6.0241
[silencedetect @ 0x15cc4a0] silence_end: 6.01335 | silence_duration: -0.01075
[silencedetect @ 0x15cc4a0] silence_start: 12.0214
[silencedetect @ 0x15cc4a0] silence_end: 12.0145 | silence_duration: -0.006875
[silencedetect @ 0x15cc4a0] silence_start: 15.022
[silencedetect @ 0x15cc4a0] silence_end: 15.0146 | silence_duration: -0.00733333
[silencedetect @ 0x15cc4a0] silence_start: 18.0244
[silencedetect @ 0x15cc4a0] silence_end: 18.009 | silence_duration: -0.0154583
[silencedetect @ 0x15cc4a0] silence_start: 18.0121
[silencedetect @ 0x15cc4a0] silence_end: 18.0149 | silence_duration: 0.00279167
size=N/A time=00:00:20.47 bitrate=N/A speed=1.08e+03x    
[silencedetect @ 0x15cc4a0] silence_start: 24.0213
[silencedetect @ 0x15cc4a0] silence_end: 24.0174 | silence_duration: -0.0039375
[silencedetect @ 0x15cc4a0] silence_start: 27.0222
[silencedetect @ 0x15cc4a0] silence_end: 27.0161 | silence_duration: -0.00602083
[silencedetect @ 0x15cc4a0] silence_start: 30.0065
[silencedetect @ 0x15cc4a0] silence_end: 30.0099 | silence_duration: 0.0033125
[silencedetect @ 0x15cc4a0] silence_start: 36.0213
[silencedetect @ 0x15cc4a0] silence_end: 36.0172 | silence_duration: -0.00408333
[silencedetect @ 0x15cc4a0] silence_start: 39.0213
[silencedetect @ 0x15cc4a0] silence_end: 39.0142 | silence_duration: -0.00710417
[silencedetect @ 0x15cc4a0] silence_start: 42.0237
[silencedetect @ 0x15cc4a0] silence_end: 42.0268 | silence_duration: 0.0030625
[silencedetect @ 0x15cc4a0] silence_start: 42.0273
[silencedetect @ 0x15cc4a0] silence_end: 42.0121 | silence_duration: -0.0151875
[silencedetect @ 0x15cc4a0] silence_start: 45.0105
[silencedetect @ 0x15cc4a0] silence_end: 45.0129 | silence_duration: 0.00239583
[silencedetect @ 0x15cc4a0] silence_start: 45.0132
[silencedetect @ 0x15cc4a0] silence_end: 45.0155 | silence_duration: 0.00229167
[silencedetect @ 0x15cc4a0] silence_start: 48.0214
[silencedetect @ 0x15cc4a0] silence_end: 48.0159 | silence_duration: -0.0055
[silencedetect @ 0x15cc4a0] silence_start: 51.0229
[silencedetect @ 0x15cc4a0] silence_end: 51.0145 | silence_duration: -0.00841667
[silencedetect @ 0x15cc4a0] silence_start: 54.0227
[silencedetect @ 0x15cc4a0] silence_end: 54.0253 | silence_duration: 0.00254167
[silencedetect @ 0x15cc4a0] silence_start: 54.026
[silencedetect @ 0x15cc4a0] silence_end: 54.0286 | silence_duration: 0.002625
[silencedetect @ 0x15cc4a0] silence_start: 54.0073
[silencedetect @ 0x15cc4a0] silence_end: 54.0141 | silence_duration: 0.0068125
[silencedetect @ 0x15cc4a0] silence_start: 60.0213
size=N/A time=00:01:00.02 bitrate=N/A speed=1.13e+03x    
video:0kB audio:11360kB subtitle:0kB other streams:0kB global headers:0kB muxing overhead: unknown
[silencedetect @ 0x15cc4a0] silence_end: 60.0293 | silence_duration: 0.008
Aborted()
```

#### c / PWA / 回1 / 成功 / 1889 ms

```json
{
 "item": "c",
 "mode": "PWA",
 "run": 1,
 "startedAt": "2026-12-05T14:25:14.513Z",
 "ms": 1889,
 "pass1Ms": 1161,
 "pass2Ms": 728,
 "afterLufs": -16.02,
 "videoCopy": true,
 "args": "-i out_b.mp4 -map 0:v -map 0:a -c:v copy -af loudnorm=I=-16:TP=-1.5:LRA=11:measured_I=-18.97:measured_TP=-11.56:measured_LRA=7.80:measured_thresh=-28.97:offset=-0.25:linear=true:print_format=summary -c:a aac -b:a 128k -ar 48000 -ac 2 -movflags +faststart out_c.mp4",
 "ok": true,
 "summary": "前-18.97 → 後-16.02 LUFS（2パス: 1161+728ms）",
 "endedAt": "2026-12-05T14:25:17.540Z",
 "wentBackground": false
}
```

before:
```json
{"input_i": "-18.97", "input_tp": "-11.56", "input_lra": "7.80", "input_thresh": "-28.97", "output_i": "-15.75", "output_tp": "-8.61", "output_lra": "6.70", "output_thresh": "-25.75", "normalization_type": "dynamic", "target_offset": "-0.25"}
```

after:
```json
{"input_i": "-16.02", "input_tp": "-8.48", "input_lra": "7.90", "input_thresh": "-26.02", "output_i": "-15.75", "output_tp": "-8.70", "output_lra": "6.70", "output_thresh": "-25.75", "normalization_type": "dynamic", "target_offset": "-0.25"}
```

ffmpegログ（全文）:
```
ffmpeg version 5.1.4 Copyright (c) 2000-2023 the FFmpeg developers
  built with emcc (Emscripten gcc/clang-like replacement + linker emulating GNU ld) 3.1.40 (5c27e79dd0a9c4e27ef2326841698cdd4f6b5784)
  configuration: --target-os=none --arch=x86_32 --enable-cross-compile --disable-asm --disable-stripping --disable-programs --disable-doc --disable-debug --disable-runtime-cpudetect --disable-autodetect --nm=emnm --ar=emar --ranlib=emranlib --cc=emcc --cxx=em++ --objcc=emcc --dep-cc=emcc --extra-cflags='-I/opt/include -O3 -msimd128' --extra-cxxflags='-I/opt/include -O3 -msimd128' --disable-pthreads --disable-w32threads --disable-os2threads --enable-gpl --enable-libx264 --enable-libx265 --enable-libvpx --enable-libmp3lame --enable-libtheora --enable-libvorbis --enable-libopus --enable-zlib --enable-libwebp --enable-libfreetype --enable-libfribidi --enable-libass --enable-libzimg
  libavutil      57. 28.100 / 57. 28.100
  libavcodec     59. 37.100 / 59. 37.100
  libavformat    59. 27.100 / 59. 27.100
  libavdevice    59.  7.100 / 59.  7.100
  libavfilter     8. 44.100 /  8. 44.100
  libswscale      6.  7.100 /  6.  7.100
  libswresample   4.  7.100 /  4.  7.100
  libpostproc    56.  6.100 / 56.  6.100
Input #0, mov,mp4,m4a,3gp,3g2,mj2, from 'out_b.mp4':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Duration: 00:01:00.02, start: 0.000000, bitrate: 8141 kb/s
  Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], 8006 kb/s, 30 fps, 30 tbr, 15360 tbn (default)
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc60.31.102 libx264
  Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 129 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
Stream mapping:
  Stream #0:1 -> #0:0 (aac (native) -> pcm_s16le (native))
size=N/A time=-577014:32:22.77 bitrate=N/A speed=N/A    
Output #0, null, to 'pipe:':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Stream #0:0(und): Audio: pcm_s16le, 192000 Hz, stereo, s16, 6144 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc59.37.100 pcm_s16le
size=N/A time=00:00:25.40 bitrate=N/A speed=50.8x    
size=N/A time=00:00:52.30 bitrate=N/A speed=52.3x    
size=N/A time=00:01:00.58 bitrate=N/A speed=53.8x    
video:0kB audio:45440kB subtitle:0kB other streams:0kB global headers:0kB muxing overhead: unknown
[Parsed_loudnorm_0 @ 0x15f2ac0] 
{
	"input_i" : "-18.97",
	"input_tp" : "-11.56",
	"input_lra" : "7.80",
	"input_thresh" : "-28.97",
	"output_i" : "-15.75",
	"output_tp" : "-8.61",
	"output_lra" : "6.70",
	"output_thresh" : "-25.75",
	"normalization_type" : "dynamic",
	"target_offset" : "-0.25"
}
Aborted()
ffmpeg version 5.1.4 Copyright (c) 2000-2023 the FFmpeg developers
  built with emcc (Emscripten gcc/clang-like replacement + linker emulating GNU ld) 3.1.40 (5c27e79dd0a9c4e27ef2326841698cdd4f6b5784)
  configuration: --target-os=none --arch=x86_32 --enable-cross-compile --disable-asm --disable-stripping --disable-programs --disable-doc --disable-debug --disable-runtime-cpudetect --disable-autodetect --nm=emnm --ar=emar --ranlib=emranlib --cc=emcc --cxx=em++ --objcc=emcc --dep-cc=emcc --extra-cflags='-I/opt/include -O3 -msimd128' --extra-cxxflags='-I/opt/include -O3 -msimd128' --disable-pthreads --disable-w32threads --disable-os2threads --enable-gpl --enable-libx264 --enable-libx265 --enable-libvpx --enable-libmp3lame --enable-libtheora --enable-libvorbis --enable-libopus --enable-zlib --enable-libwebp --enable-libfreetype --enable-libfribidi --enable-libass --enable-libzimg
  libavutil      57. 28.100 / 57. 28.100
  libavcodec     59. 37.100 / 59. 37.100
  libavformat    59. 27.100 / 59. 27.100
  libavdevice    59.  7.100 / 59.  7.100
  libavfilter     8. 44.100 /  8. 44.100
  libswscale      6.  7.100 /  6.  7.100
  libswresample   4.  7.100 /  4.  7.100
  libpostproc    56.  6.100 / 56.  6.100
Input #0, mov,mp4,m4a,3gp,3g2,mj2, from 'out_b.mp4':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Duration: 00:01:00.02, start: 0.000000, bitrate: 8141 kb/s
  Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], 8006 kb/s, 30 fps, 30 tbr, 15360 tbn (default)
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc60.31.102 libx264
  Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 129 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
Stream mapping:
  Stream #0:0 -> #0:0 (copy)
  Stream #0:1 -> #0:1 (aac (native) -> aac (native))
Output #0, mp4, to 'out_c.mp4':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Stream #0:0(und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], q=2-31, 8006 kb/s, 30 fps, 30 tbr, 15360 tbn (default)
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc60.31.102 libx264
  Stream #0:1(und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 128 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc59.37.100 aac
frame=  845 fps=0.0 q=-1.0 size=   28160kB time=00:00:28.33 bitrate=8142.7kbits/s speed=79.4x    
[mp4 @ 0x155aaf0] Starting second pass: moving the moov atom to the beginning of the file
frame= 1800 fps=0.0 q=-1.0 Lsize=   59657kB time=00:01:00.58 bitrate=8066.4kbits/s speed=85.2x    
video:58642kB audio:949kB subtitle:0kB other streams:0kB global headers:0kB muxing overhead: 0.110526%
[Parsed_loudnorm_0 @ 0x15f3480] 
Input Integrated:    -18.8 LUFS
Input True Peak:     -11.6 dBTP
Input LRA:             6.9 LU
Input Threshold:     -28.8 LUFS

Output Integrated:   -15.8 LUFS
Output True Peak:     -8.7 dBTP
Output LRA:            6.8 LU
Output Threshold:    -25.8 LUFS

Normalization Type:   Linear
Target Offset:        -0.2 LU
[aac @ 0xebcaa0] Qavg: 799.829
Aborted()
ffmpeg version 5.1.4 Copyright (c) 2000-2023 the FFmpeg developers
  built with emcc (Emscripten gcc/clang-like replacement + linker emulating GNU ld) 3.1.40 (5c27e79dd0a9c4e27ef2326841698cdd4f6b5784)
  configuration: --target-os=none --arch=x86_32 --enable-cross-compile --disable-asm --disable-stripping --disable-programs --disable-doc --disable-debug --disable-runtime-cpudetect --disable-autodetect --nm=emnm --ar=emar --ranlib=emranlib --cc=emcc --cxx=em++ --objcc=emcc --dep-cc=emcc --extra-cflags='-I/opt/include -O3 -msimd128' --extra-cxxflags='-I/opt/include -O3 -msimd128' --disable-pthreads --disable-w32threads --disable-os2threads --enable-gpl --enable-libx264 --enable-libx265 --enable-libvpx --enable-libmp3lame --enable-libtheora --enable-libvorbis --enable-libopus --enable-zlib --enable-libwebp --enable-libfreetype --enable-libfribidi --enable-libass --enable-libzimg
  libavutil      57. 28.100 / 57. 28.100
  libavcodec     59. 37.100 / 59. 37.100
  libavformat    59. 27.100 / 59. 27.100
  libavdevice    59.  7.100 / 59.  7.100
  libavfilter     8. 44.100 /  8. 44.100
  libswscale      6.  7.100 /  6.  7.100
  libswresample   4.  7.100 /  4.  7.100
  libpostproc    56.  6.100 / 56.  6.100
Input #0, mov,mp4,m4a,3gp,3g2,mj2, from 'out_c.mp4':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Duration: 00:01:00.59, start: 0.000000, bitrate: 8066 kb/s
  Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], 8006 kb/s, 30 fps, 30 tbr, 15360 tbn (default)
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc60.31.102 libx264
  Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 128 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
Stream mapping:
  Stream #0:1 -> #0:0 (aac (native) -> pcm_s16le (native))
Output #0, null, to 'pipe:':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Stream #0:0(und): Audio: pcm_s16le, 192000 Hz, stereo, s16, 6144 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc59.37.100 pcm_s16le
size=N/A time=00:00:06.00 bitrate=N/A speed=45.8x    
size=N/A time=00:00:33.00 bitrate=N/A speed=52.2x    
size=N/A time=00:01:00.58 bitrate=N/A speed=54.2x    
video:0kB audio:45440kB subtitle:0kB other streams:0kB global headers:0kB muxing overhead: unknown
[Parsed_loudnorm_0 @ 0x14cf930] 
{
	"input_i" : "-16.02",
	"input_tp" : "-8.48",
	"input_lra" : "7.90",
	"input_thresh" : "-26.02",
	"output_i" : "-15.75",
	"output_tp" : "-8.70",
	"output_lra" : "6.70",
	"output_thresh" : "-25.75",
	"normalization_type" : "dynamic",
	"target_offset" : "-0.25"
}
Aborted()
```

#### c / PWA / 回2 / 成功 / 1866 ms

```json
{
 "item": "c",
 "mode": "PWA",
 "run": 2,
 "startedAt": "2026-12-05T14:25:17.540Z",
 "ms": 1866,
 "pass1Ms": 1143,
 "pass2Ms": 723,
 "afterLufs": -16.02,
 "videoCopy": true,
 "args": "-i out_b.mp4 -map 0:v -map 0:a -c:v copy -af loudnorm=I=-16:TP=-1.5:LRA=11:measured_I=-18.97:measured_TP=-11.56:measured_LRA=7.80:measured_thresh=-28.97:offset=-0.25:linear=true:print_format=summary -c:a aac -b:a 128k -ar 48000 -ac 2 -movflags +faststart out_c.mp4",
 "ok": true,
 "summary": "前-18.97 → 後-16.02 LUFS（2パス: 1143+723ms）",
 "endedAt": "2026-12-05T14:25:20.578Z",
 "wentBackground": false
}
```

before:
```json
{"input_i": "-18.97", "input_tp": "-11.56", "input_lra": "7.80", "input_thresh": "-28.97", "output_i": "-15.75", "output_tp": "-8.61", "output_lra": "6.70", "output_thresh": "-25.75", "normalization_type": "dynamic", "target_offset": "-0.25"}
```

after:
```json
{"input_i": "-16.02", "input_tp": "-8.48", "input_lra": "7.90", "input_thresh": "-26.02", "output_i": "-15.75", "output_tp": "-8.70", "output_lra": "6.70", "output_thresh": "-25.75", "normalization_type": "dynamic", "target_offset": "-0.25"}
```

ffmpegログ（全文）:
```
ffmpeg version 5.1.4 Copyright (c) 2000-2023 the FFmpeg developers
  built with emcc (Emscripten gcc/clang-like replacement + linker emulating GNU ld) 3.1.40 (5c27e79dd0a9c4e27ef2326841698cdd4f6b5784)
  configuration: --target-os=none --arch=x86_32 --enable-cross-compile --disable-asm --disable-stripping --disable-programs --disable-doc --disable-debug --disable-runtime-cpudetect --disable-autodetect --nm=emnm --ar=emar --ranlib=emranlib --cc=emcc --cxx=em++ --objcc=emcc --dep-cc=emcc --extra-cflags='-I/opt/include -O3 -msimd128' --extra-cxxflags='-I/opt/include -O3 -msimd128' --disable-pthreads --disable-w32threads --disable-os2threads --enable-gpl --enable-libx264 --enable-libx265 --enable-libvpx --enable-libmp3lame --enable-libtheora --enable-libvorbis --enable-libopus --enable-zlib --enable-libwebp --enable-libfreetype --enable-libfribidi --enable-libass --enable-libzimg
  libavutil      57. 28.100 / 57. 28.100
  libavcodec     59. 37.100 / 59. 37.100
  libavformat    59. 27.100 / 59. 27.100
  libavdevice    59.  7.100 / 59.  7.100
  libavfilter     8. 44.100 /  8. 44.100
  libswscale      6.  7.100 /  6.  7.100
  libswresample   4.  7.100 /  4.  7.100
  libpostproc    56.  6.100 / 56.  6.100
Input #0, mov,mp4,m4a,3gp,3g2,mj2, from 'out_b.mp4':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Duration: 00:01:00.02, start: 0.000000, bitrate: 8141 kb/s
  Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], 8006 kb/s, 30 fps, 30 tbr, 15360 tbn (default)
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc60.31.102 libx264
  Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 129 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
Stream mapping:
  Stream #0:1 -> #0:0 (aac (native) -> pcm_s16le (native))
size=N/A time=-577014:32:22.77 bitrate=N/A speed=N/A    
Output #0, null, to 'pipe:':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Stream #0:0(und): Audio: pcm_s16le, 192000 Hz, stereo, s16, 6144 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc59.37.100 pcm_s16le
size=N/A time=00:00:25.70 bitrate=N/A speed=51.4x    
size=N/A time=00:00:52.40 bitrate=N/A speed=52.4x    
size=N/A time=00:01:00.58 bitrate=N/A speed=53.8x    
video:0kB audio:45440kB subtitle:0kB other streams:0kB global headers:0kB muxing overhead: unknown
[Parsed_loudnorm_0 @ 0x1520200] 
{
	"input_i" : "-18.97",
	"input_tp" : "-11.56",
	"input_lra" : "7.80",
	"input_thresh" : "-28.97",
	"output_i" : "-15.75",
	"output_tp" : "-8.61",
	"output_lra" : "6.70",
	"output_thresh" : "-25.75",
	"normalization_type" : "dynamic",
	"target_offset" : "-0.25"
}
Aborted()
ffmpeg version 5.1.4 Copyright (c) 2000-2023 the FFmpeg developers
  built with emcc (Emscripten gcc/clang-like replacement + linker emulating GNU ld) 3.1.40 (5c27e79dd0a9c4e27ef2326841698cdd4f6b5784)
  configuration: --target-os=none --arch=x86_32 --enable-cross-compile --disable-asm --disable-stripping --disable-programs --disable-doc --disable-debug --disable-runtime-cpudetect --disable-autodetect --nm=emnm --ar=emar --ranlib=emranlib --cc=emcc --cxx=em++ --objcc=emcc --dep-cc=emcc --extra-cflags='-I/opt/include -O3 -msimd128' --extra-cxxflags='-I/opt/include -O3 -msimd128' --disable-pthreads --disable-w32threads --disable-os2threads --enable-gpl --enable-libx264 --enable-libx265 --enable-libvpx --enable-libmp3lame --enable-libtheora --enable-libvorbis --enable-libopus --enable-zlib --enable-libwebp --enable-libfreetype --enable-libfribidi --enable-libass --enable-libzimg
  libavutil      57. 28.100 / 57. 28.100
  libavcodec     59. 37.100 / 59. 37.100
  libavformat    59. 27.100 / 59. 27.100
  libavdevice    59.  7.100 / 59.  7.100
  libavfilter     8. 44.100 /  8. 44.100
  libswscale      6.  7.100 /  6.  7.100
  libswresample   4.  7.100 /  4.  7.100
  libpostproc    56.  6.100 / 56.  6.100
Input #0, mov,mp4,m4a,3gp,3g2,mj2, from 'out_b.mp4':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Duration: 00:01:00.02, start: 0.000000, bitrate: 8141 kb/s
  Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], 8006 kb/s, 30 fps, 30 tbr, 15360 tbn (default)
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc60.31.102 libx264
  Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 129 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
Stream mapping:
  Stream #0:0 -> #0:0 (copy)
  Stream #0:1 -> #0:1 (aac (native) -> aac (native))
Output #0, mp4, to 'out_c.mp4':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Stream #0:0(und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], q=2-31, 8006 kb/s, 30 fps, 30 tbr, 15360 tbn (default)
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc60.31.102 libx264
  Stream #0:1(und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 128 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc59.37.100 aac
frame=  882 fps=0.0 q=-1.0 size=   29440kB time=00:00:29.58 bitrate=8150.7kbits/s speed=82.9x    
[mp4 @ 0xebf390] Starting second pass: moving the moov atom to the beginning of the file
frame= 1800 fps=0.0 q=-1.0 Lsize=   59657kB time=00:01:00.58 bitrate=8066.4kbits/s speed=85.8x    
video:58642kB audio:949kB subtitle:0kB other streams:0kB global headers:0kB muxing overhead: 0.110526%
[Parsed_loudnorm_0 @ 0x152c9a0] 
Input Integrated:    -18.8 LUFS
Input True Peak:     -11.6 dBTP
Input LRA:             6.9 LU
Input Threshold:     -28.8 LUFS

Output Integrated:   -15.8 LUFS
Output True Peak:     -8.7 dBTP
Output LRA:            6.8 LU
Output Threshold:    -25.8 LUFS

Normalization Type:   Linear
Target Offset:        -0.2 LU
[aac @ 0x14f2f20] Qavg: 799.829
Aborted()
ffmpeg version 5.1.4 Copyright (c) 2000-2023 the FFmpeg developers
  built with emcc (Emscripten gcc/clang-like replacement + linker emulating GNU ld) 3.1.40 (5c27e79dd0a9c4e27ef2326841698cdd4f6b5784)
  configuration: --target-os=none --arch=x86_32 --enable-cross-compile --disable-asm --disable-stripping --disable-programs --disable-doc --disable-debug --disable-runtime-cpudetect --disable-autodetect --nm=emnm --ar=emar --ranlib=emranlib --cc=emcc --cxx=em++ --objcc=emcc --dep-cc=emcc --extra-cflags='-I/opt/include -O3 -msimd128' --extra-cxxflags='-I/opt/include -O3 -msimd128' --disable-pthreads --disable-w32threads --disable-os2threads --enable-gpl --enable-libx264 --enable-libx265 --enable-libvpx --enable-libmp3lame --enable-libtheora --enable-libvorbis --enable-libopus --enable-zlib --enable-libwebp --enable-libfreetype --enable-libfribidi --enable-libass --enable-libzimg
  libavutil      57. 28.100 / 57. 28.100
  libavcodec     59. 37.100 / 59. 37.100
  libavformat    59. 27.100 / 59. 27.100
  libavdevice    59.  7.100 / 59.  7.100
  libavfilter     8. 44.100 /  8. 44.100
  libswscale      6.  7.100 /  6.  7.100
  libswresample   4.  7.100 /  4.  7.100
  libpostproc    56.  6.100 / 56.  6.100
Input #0, mov,mp4,m4a,3gp,3g2,mj2, from 'out_c.mp4':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Duration: 00:01:00.59, start: 0.000000, bitrate: 8066 kb/s
  Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], 8006 kb/s, 30 fps, 30 tbr, 15360 tbn (default)
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc60.31.102 libx264
  Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 128 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
Stream mapping:
  Stream #0:1 -> #0:0 (aac (native) -> pcm_s16le (native))
Output #0, null, to 'pipe:':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Stream #0:0(und): Audio: pcm_s16le, 192000 Hz, stereo, s16, 6144 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc59.37.100 pcm_s16le
size=N/A time=00:00:05.90 bitrate=N/A speed=  44x    
size=N/A time=00:00:31.90 bitrate=N/A speed=50.3x    
size=N/A time=00:01:00.58 bitrate=N/A speed=52.5x    
size=N/A time=00:01:00.58 bitrate=N/A speed=52.5x    
video:0kB audio:45440kB subtitle:0kB other streams:0kB global headers:0kB muxing overhead: unknown
[Parsed_loudnorm_0 @ 0x15dc6a0] 
{
	"input_i" : "-16.02",
	"input_tp" : "-8.48",
	"input_lra" : "7.90",
	"input_thresh" : "-26.02",
	"output_i" : "-15.75",
	"output_tp" : "-8.70",
	"output_lra" : "6.70",
	"output_thresh" : "-25.75",
	"normalization_type" : "dynamic",
	"target_offset" : "-0.25"
}
Aborted()
```

#### c / PWA / 回3 / 成功 / 1905 ms

```json
{
 "item": "c",
 "mode": "PWA",
 "run": 3,
 "startedAt": "2026-12-05T14:25:20.579Z",
 "ms": 1905,
 "pass1Ms": 1173,
 "pass2Ms": 732,
 "afterLufs": -16.02,
 "videoCopy": true,
 "args": "-i out_b.mp4 -map 0:v -map 0:a -c:v copy -af loudnorm=I=-16:TP=-1.5:LRA=11:measured_I=-18.97:measured_TP=-11.56:measured_LRA=7.80:measured_thresh=-28.97:offset=-0.25:linear=true:print_format=summary -c:a aac -b:a 128k -ar 48000 -ac 2 -movflags +faststart out_c.mp4",
 "ok": true,
 "summary": "前-18.97 → 後-16.02 LUFS（2パス: 1173+732ms）",
 "endedAt": "2026-12-05T14:25:23.697Z",
 "wentBackground": false
}
```

before:
```json
{"input_i": "-18.97", "input_tp": "-11.56", "input_lra": "7.80", "input_thresh": "-28.97", "output_i": "-15.75", "output_tp": "-8.61", "output_lra": "6.70", "output_thresh": "-25.75", "normalization_type": "dynamic", "target_offset": "-0.25"}
```

after:
```json
{"input_i": "-16.02", "input_tp": "-8.48", "input_lra": "7.90", "input_thresh": "-26.02", "output_i": "-15.75", "output_tp": "-8.70", "output_lra": "6.70", "output_thresh": "-25.75", "normalization_type": "dynamic", "target_offset": "-0.25"}
```

ffmpegログ（全文）:
```
ffmpeg version 5.1.4 Copyright (c) 2000-2023 the FFmpeg developers
  built with emcc (Emscripten gcc/clang-like replacement + linker emulating GNU ld) 3.1.40 (5c27e79dd0a9c4e27ef2326841698cdd4f6b5784)
  configuration: --target-os=none --arch=x86_32 --enable-cross-compile --disable-asm --disable-stripping --disable-programs --disable-doc --disable-debug --disable-runtime-cpudetect --disable-autodetect --nm=emnm --ar=emar --ranlib=emranlib --cc=emcc --cxx=em++ --objcc=emcc --dep-cc=emcc --extra-cflags='-I/opt/include -O3 -msimd128' --extra-cxxflags='-I/opt/include -O3 -msimd128' --disable-pthreads --disable-w32threads --disable-os2threads --enable-gpl --enable-libx264 --enable-libx265 --enable-libvpx --enable-libmp3lame --enable-libtheora --enable-libvorbis --enable-libopus --enable-zlib --enable-libwebp --enable-libfreetype --enable-libfribidi --enable-libass --enable-libzimg
  libavutil      57. 28.100 / 57. 28.100
  libavcodec     59. 37.100 / 59. 37.100
  libavformat    59. 27.100 / 59. 27.100
  libavdevice    59.  7.100 / 59.  7.100
  libavfilter     8. 44.100 /  8. 44.100
  libswscale      6.  7.100 /  6.  7.100
  libswresample   4.  7.100 /  4.  7.100
  libpostproc    56.  6.100 / 56.  6.100
Input #0, mov,mp4,m4a,3gp,3g2,mj2, from 'out_b.mp4':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Duration: 00:01:00.02, start: 0.000000, bitrate: 8141 kb/s
  Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], 8006 kb/s, 30 fps, 30 tbr, 15360 tbn (default)
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc60.31.102 libx264
  Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 129 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
Stream mapping:
  Stream #0:1 -> #0:0 (aac (native) -> pcm_s16le (native))
Output #0, null, to 'pipe:':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Stream #0:0(und): Audio: pcm_s16le, 192000 Hz, stereo, s16, 6144 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc59.37.100 pcm_s16le
size=N/A time=00:00:24.00 bitrate=N/A speed=49.7x    
size=N/A time=00:00:50.10 bitrate=N/A speed=50.9x    
size=N/A time=00:01:00.58 bitrate=N/A speed=52.4x    
video:0kB audio:45440kB subtitle:0kB other streams:0kB global headers:0kB muxing overhead: unknown
[Parsed_loudnorm_0 @ 0x15f3060] 
{
	"input_i" : "-18.97",
	"input_tp" : "-11.56",
	"input_lra" : "7.80",
	"input_thresh" : "-28.97",
	"output_i" : "-15.75",
	"output_tp" : "-8.61",
	"output_lra" : "6.70",
	"output_thresh" : "-25.75",
	"normalization_type" : "dynamic",
	"target_offset" : "-0.25"
}
Aborted()
ffmpeg version 5.1.4 Copyright (c) 2000-2023 the FFmpeg developers
  built with emcc (Emscripten gcc/clang-like replacement + linker emulating GNU ld) 3.1.40 (5c27e79dd0a9c4e27ef2326841698cdd4f6b5784)
  configuration: --target-os=none --arch=x86_32 --enable-cross-compile --disable-asm --disable-stripping --disable-programs --disable-doc --disable-debug --disable-runtime-cpudetect --disable-autodetect --nm=emnm --ar=emar --ranlib=emranlib --cc=emcc --cxx=em++ --objcc=emcc --dep-cc=emcc --extra-cflags='-I/opt/include -O3 -msimd128' --extra-cxxflags='-I/opt/include -O3 -msimd128' --disable-pthreads --disable-w32threads --disable-os2threads --enable-gpl --enable-libx264 --enable-libx265 --enable-libvpx --enable-libmp3lame --enable-libtheora --enable-libvorbis --enable-libopus --enable-zlib --enable-libwebp --enable-libfreetype --enable-libfribidi --enable-libass --enable-libzimg
  libavutil      57. 28.100 / 57. 28.100
  libavcodec     59. 37.100 / 59. 37.100
  libavformat    59. 27.100 / 59. 27.100
  libavdevice    59.  7.100 / 59.  7.100
  libavfilter     8. 44.100 /  8. 44.100
  libswscale      6.  7.100 /  6.  7.100
  libswresample   4.  7.100 /  4.  7.100
  libpostproc    56.  6.100 / 56.  6.100
Input #0, mov,mp4,m4a,3gp,3g2,mj2, from 'out_b.mp4':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Duration: 00:01:00.02, start: 0.000000, bitrate: 8141 kb/s
  Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], 8006 kb/s, 30 fps, 30 tbr, 15360 tbn (default)
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc60.31.102 libx264
  Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 129 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
Stream mapping:
  Stream #0:0 -> #0:0 (copy)
  Stream #0:1 -> #0:1 (aac (native) -> aac (native))
Output #0, mp4, to 'out_c.mp4':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Stream #0:0(und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], q=2-31, 8006 kb/s, 30 fps, 30 tbr, 15360 tbn (default)
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc60.31.102 libx264
  Stream #0:1(und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 128 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc59.37.100 aac
frame=  749 fps=0.0 q=-1.0 size=   24576kB time=00:00:25.13 bitrate=8011.2kbits/s speed=80.8x    
[mp4 @ 0x155b440] Starting second pass: moving the moov atom to the beginning of the file
frame= 1800 fps=0.0 q=-1.0 Lsize=   59657kB time=00:01:00.58 bitrate=8066.4kbits/s speed=84.7x    
video:58642kB audio:949kB subtitle:0kB other streams:0kB global headers:0kB muxing overhead: 0.110526%
[Parsed_loudnorm_0 @ 0x15f3bf0] 
Input Integrated:    -18.8 LUFS
Input True Peak:     -11.6 dBTP
Input LRA:             6.9 LU
Input Threshold:     -28.8 LUFS

Output Integrated:   -15.8 LUFS
Output True Peak:     -8.7 dBTP
Output LRA:            6.8 LU
Output Threshold:    -25.8 LUFS

Normalization Type:   Linear
Target Offset:        -0.2 LU
[aac @ 0x14ff500] Qavg: 799.829
Aborted()
ffmpeg version 5.1.4 Copyright (c) 2000-2023 the FFmpeg developers
  built with emcc (Emscripten gcc/clang-like replacement + linker emulating GNU ld) 3.1.40 (5c27e79dd0a9c4e27ef2326841698cdd4f6b5784)
  configuration: --target-os=none --arch=x86_32 --enable-cross-compile --disable-asm --disable-stripping --disable-programs --disable-doc --disable-debug --disable-runtime-cpudetect --disable-autodetect --nm=emnm --ar=emar --ranlib=emranlib --cc=emcc --cxx=em++ --objcc=emcc --dep-cc=emcc --extra-cflags='-I/opt/include -O3 -msimd128' --extra-cxxflags='-I/opt/include -O3 -msimd128' --disable-pthreads --disable-w32threads --disable-os2threads --enable-gpl --enable-libx264 --enable-libx265 --enable-libvpx --enable-libmp3lame --enable-libtheora --enable-libvorbis --enable-libopus --enable-zlib --enable-libwebp --enable-libfreetype --enable-libfribidi --enable-libass --enable-libzimg
  libavutil      57. 28.100 / 57. 28.100
  libavcodec     59. 37.100 / 59. 37.100
  libavformat    59. 27.100 / 59. 27.100
  libavdevice    59.  7.100 / 59.  7.100
  libavfilter     8. 44.100 /  8. 44.100
  libswscale      6.  7.100 /  6.  7.100
  libswresample   4.  7.100 /  4.  7.100
  libpostproc    56.  6.100 / 56.  6.100
Input #0, mov,mp4,m4a,3gp,3g2,mj2, from 'out_c.mp4':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Duration: 00:01:00.59, start: 0.000000, bitrate: 8066 kb/s
  Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], 8006 kb/s, 30 fps, 30 tbr, 15360 tbn (default)
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc60.31.102 libx264
  Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 128 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
Stream mapping:
  Stream #0:1 -> #0:0 (aac (native) -> pcm_s16le (native))
Output #0, null, to 'pipe:':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Stream #0:0(und): Audio: pcm_s16le, 192000 Hz, stereo, s16, 6144 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc59.37.100 pcm_s16le
size=N/A time=00:00:02.50 bitrate=N/A speed=31.6x    
size=N/A time=00:00:27.30 bitrate=N/A speed=47.1x    
size=N/A time=00:00:53.20 bitrate=N/A speed=49.2x    
size=N/A time=00:01:00.58 bitrate=N/A speed=50.7x    
video:0kB audio:45440kB subtitle:0kB other streams:0kB global headers:0kB muxing overhead: unknown
[Parsed_loudnorm_0 @ 0x15dccd0] 
{
	"input_i" : "-16.02",
	"input_tp" : "-8.48",
	"input_lra" : "7.90",
	"input_thresh" : "-26.02",
	"output_i" : "-15.75",
	"output_tp" : "-8.70",
	"output_lra" : "6.70",
	"output_thresh" : "-25.75",
	"normalization_type" : "dynamic",
	"target_offset" : "-0.25"
}
Aborted()
```

#### d / PWA / 回1 / 成功 / 180 ms

```json
{
 "item": "d",
 "mode": "PWA",
 "run": 1,
 "startedAt": "2026-12-05T14:25:29.113Z",
 "ms": 180,
 "ok": true,
 "source": "server",
 "zipBytes": 61070118,
 "downloadMs": 4110,
 "fileCount": 21,
 "expectedCount": 21,
 "unzippedBytes": 61121689,
 "summary": "ZIP 61070118 bytes → 21/21 files, 61121689 bytes",
 "endedAt": "2026-12-05T14:25:29.293Z",
 "wentBackground": false
}
```

ffmpegログ（全文）:
```

```

#### d / PWA / 回2 / 成功 / 167 ms

```json
{
 "item": "d",
 "mode": "PWA",
 "run": 2,
 "startedAt": "2026-12-05T14:25:29.293Z",
 "ms": 167,
 "ok": true,
 "source": "server",
 "zipBytes": 61070118,
 "downloadMs": 4110,
 "fileCount": 21,
 "expectedCount": 21,
 "unzippedBytes": 61121689,
 "summary": "ZIP 61070118 bytes → 21/21 files, 61121689 bytes",
 "endedAt": "2026-12-05T14:25:29.461Z",
 "wentBackground": false
}
```

ffmpegログ（全文）:
```

```

#### d / PWA / 回3 / 成功 / 168 ms

```json
{
 "item": "d",
 "mode": "PWA",
 "run": 3,
 "startedAt": "2026-12-05T14:25:29.462Z",
 "ms": 168,
 "ok": true,
 "source": "server",
 "zipBytes": 61070118,
 "downloadMs": 4110,
 "fileCount": 21,
 "expectedCount": 21,
 "unzippedBytes": 61121689,
 "summary": "ZIP 61070118 bytes → 21/21 files, 61121689 bytes",
 "endedAt": "2026-12-05T14:25:29.629Z",
 "wentBackground": false
}
```

ffmpegログ（全文）:
```

```

#### e / PWA / 回1 / 成功 / 5492 ms

```json
{
 "item": "e",
 "mode": "PWA",
 "run": 1,
 "startedAt": "2026-12-05T14:25:33.476Z",
 "ms": 5492,
 "args": "-i seg01.mp4 -filter_complex [0:v]trim=start_frame=15:end_frame=75,setpts=PTS-STARTPTS,format=yuv420p[v];[0:a]atrim=start=0.5:end=2.5,asetpts=PTS-STARTPTS[a] -map [v] -map [a] -c:v libx264 -profile:v high -level:v 4.2 -pix_fmt yuv420p -preset veryfast -crf 20 -r 30 -g 30 -keyint_min 30 -sc_threshold 0 -video_track_timescale 15360 -c:a aac -profile:a aac_low -b:a 128k -ar 48000 -ac 2 -movflags +faststart out_e.mp4",
 "trim": {
  "inFrame": 15,
  "outFrame": 75,
  "fps": 30
 },
 "outBytes": 1475403,
 "frames": 60,
 "wantFrames": 60,
 "frameDiff": 0,
 "videoDurationMs": 2000,
 "videoDurationDiffMs": 0,
 "audioDurationMs": 2000,
 "videoCfr": true,
 "videoFps": 30,
 "summary": "出力60f（指定60f, 差0）映像尺2000.0ms（差0.0ms） High L42 CFR=true",
 "ok": true,
 "endedAt": "2026-12-05T14:25:38.975Z",
 "wentBackground": false
}
```

ffmpegログ（全文）:
```
ffmpeg version 5.1.4 Copyright (c) 2000-2023 the FFmpeg developers
  built with emcc (Emscripten gcc/clang-like replacement + linker emulating GNU ld) 3.1.40 (5c27e79dd0a9c4e27ef2326841698cdd4f6b5784)
  configuration: --target-os=none --arch=x86_32 --enable-cross-compile --disable-asm --disable-stripping --disable-programs --disable-doc --disable-debug --disable-runtime-cpudetect --disable-autodetect --nm=emnm --ar=emar --ranlib=emranlib --cc=emcc --cxx=em++ --objcc=emcc --dep-cc=emcc --extra-cflags='-I/opt/include -O3 -msimd128' --extra-cxxflags='-I/opt/include -O3 -msimd128' --disable-pthreads --disable-w32threads --disable-os2threads --enable-gpl --enable-libx264 --enable-libx265 --enable-libvpx --enable-libmp3lame --enable-libtheora --enable-libvorbis --enable-libopus --enable-zlib --enable-libwebp --enable-libfreetype --enable-libfribidi --enable-libass --enable-libzimg
  libavutil      57. 28.100 / 57. 28.100
  libavcodec     59. 37.100 / 59. 37.100
  libavformat    59. 27.100 / 59. 27.100
  libavdevice    59.  7.100 / 59.  7.100
  libavfilter     8. 44.100 /  8. 44.100
  libswscale      6.  7.100 /  6.  7.100
  libswresample   4.  7.100 /  4.  7.100
  libpostproc    56.  6.100 / 56.  6.100
Input #0, mov,mp4,m4a,3gp,3g2,mj2, from 'seg01.mp4':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf60.16.100
  Duration: 00:00:03.00, start: 0.000000, bitrate: 8433 kb/s
  Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], 8291 kb/s, 30 fps, 30 tbr, 15360 tbn (default)
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc60.31.102 libx264
  Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 128 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
Stream mapping:
  Stream #0:0 (h264) -> trim:default
  Stream #0:1 (aac) -> atrim:default
  format:default -> Stream #0:0 (libx264)
  asetpts:default -> Stream #0:1 (aac)
frame=    0 fps=0.0 q=0.0 size=       0kB time=-577014:32:22.77 bitrate=  -0.0kbits/s speed=N/A    
[libx264 @ 0x15c5780] using SAR=1/1
[libx264 @ 0x15c5780] using cpu capabilities: none!
[libx264 @ 0x15c5780] profile High, level 4.2, 4:2:0, 8-bit
[libx264 @ 0x15c5780] 264 - core 164 - H.264/MPEG-4 AVC codec - Copyleft 2003-2022 - http://www.videolan.org/x264.html - options: cabac=1 ref=1 deblock=1:0:0 analyse=0x3:0x113 me=hex subme=2 psy=1 psy_rd=1.00:0.00 mixed_ref=0 me_range=16 chroma_me=1 trellis=0 8x8dct=1 cqm=0 deadzone=21,11 fast_pskip=1 chroma_qp_offset=0 threads=1 lookahead_threads=1 sliced_threads=0 nr=0 decimate=1 interlaced=0 bluray_compat=0 constrained_intra=0 bframes=3 b_pyramid=2 b_adapt=1 b_bias=0 direct=1 weightb=1 open_gop=0 weightp=1 keyint=30 keyint_min=16 scenecut=0 intra_refresh=0 rc_lookahead=10 rc=crf mbtree=1 crf=20.0 qcomp=0.60 qpmin=0 qpmax=69 qpstep=4 ip_ratio=1.40 aq=1:1.00
Output #0, mp4, to 'out_e.mp4':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Stream #0:0: Video: h264 (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], q=2-31, 30 fps, 15360 tbn
    Metadata:
      encoder         : Lavc59.37.100 libx264
    Side data:
      cpb: bitrate max/min/avg: 0/0/0 buffer size: 0 vbv_delay: N/A
  Stream #0:1: Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 128 kb/s
    Metadata:
      encoder         : Lavc59.37.100 aac
frame=   13 fps=0.0 q=26.0 size=       0kB time=00:00:00.38 bitrate=   1.0kbits/s speed=0.756x    
frame=   20 fps= 19 q=26.0 size=       0kB time=00:00:00.61 bitrate=   0.6kbits/s speed=0.598x    
frame=   26 fps= 16 q=26.0 size=     256kB time=00:00:00.81 bitrate=2587.4kbits/s speed=0.502x    
frame=   33 fps= 15 q=26.0 size=     256kB time=00:00:01.04 bitrate=2006.6kbits/s speed=0.463x    
frame=   40 fps= 14 q=26.0 size=     512kB time=00:00:01.28 bitrate=3277.1kbits/s speed=0.457x    
frame=   44 fps= 13 q=26.0 size=     768kB time=00:00:01.40 bitrate=4468.6kbits/s speed=0.426x    
frame=   50 fps= 13 q=26.0 size=     768kB time=00:00:01.60 bitrate=3932.4kbits/s speed=0.418x    
frame=   55 fps= 13 q=26.0 size=    1024kB time=00:00:01.77 bitrate=4737.8kbits/s speed=0.408x    
[mp4 @ 0x15c6060] Starting second pass: moving the moov atom to the beginning of the file
frame=   60 fps= 11 q=26.0 Lsize=    1441kB time=00:00:02.00 bitrate=5885.9kbits/s speed=0.368x    
video:1406kB audio:32kB subtitle:0kB other streams:0kB global headers:0kB muxing overhead: 0.244734%
[libx264 @ 0x15c5780] frame I:2     Avg QP:16.94  size: 97052
[libx264 @ 0x15c5780] frame P:18    Avg QP:18.44  size: 34535
[libx264 @ 0x15c5780] frame B:40    Avg QP:19.53  size: 15574
[libx264 @ 0x15c5780] consecutive B-frames:  6.7% 10.0% 10.0% 73.3%
[libx264 @ 0x15c5780] mb I  I16..4: 72.7% 25.0%  2.3%
[libx264 @ 0x15c5780] mb P  I16..4: 29.9% 14.1%  0.1%  P16..4: 17.0%  0.2%  0.1%  0.0%  0.0%    skip:38.6%
[libx264 @ 0x15c5780] mb B  I16..4:  4.8%  3.7%  0.0%  B16..8: 13.0%  0.5%  0.1%  direct:18.6%  skip:59.3%  L0:41.3% L1:58.2% BI: 0.5%
[libx264 @ 0x15c5780] 8x8 transform intra:33.9% inter:26.3%
[libx264 @ 0x15c5780] coded y,uvDC,uvAC intra: 43.7% 95.6% 85.6% inter: 2.1% 27.2% 2.3%
[libx264 @ 0x15c5780] i16 v,h,dc,p: 60% 21% 18%  1%
[libx264 @ 0x15c5780] i8 v,h,dc,ddl,ddr,vr,hd,vl,hu:  6% 11% 80%  1%  1%  1%  1%  0%  0%
[libx264 @ 0x15c5780] i4 v,h,dc,ddl,ddr,vr,hd,vl,hu: 34% 19% 21%  3%  6%  4%  3%  7%  4%
[libx264 @ 0x15c5780] i8c dc,h,v,p: 70% 14% 14%  2%
[libx264 @ 0x15c5780] Weighted P-Frames: Y:0.0% UV:0.0%
[libx264 @ 0x15c5780] kb/s:5754.86
[aac @ 0x14f41b0] Qavg: 320.558
Aborted()
```

#### e / PWA / 回2 / 成功 / 5641 ms

```json
{
 "item": "e",
 "mode": "PWA",
 "run": 2,
 "startedAt": "2026-12-05T14:25:38.975Z",
 "ms": 5641,
 "args": "-i seg01.mp4 -filter_complex [0:v]trim=start_frame=15:end_frame=75,setpts=PTS-STARTPTS,format=yuv420p[v];[0:a]atrim=start=0.5:end=2.5,asetpts=PTS-STARTPTS[a] -map [v] -map [a] -c:v libx264 -profile:v high -level:v 4.2 -pix_fmt yuv420p -preset veryfast -crf 20 -r 30 -g 30 -keyint_min 30 -sc_threshold 0 -video_track_timescale 15360 -c:a aac -profile:a aac_low -b:a 128k -ar 48000 -ac 2 -movflags +faststart out_e.mp4",
 "trim": {
  "inFrame": 15,
  "outFrame": 75,
  "fps": 30
 },
 "outBytes": 1475403,
 "frames": 60,
 "wantFrames": 60,
 "frameDiff": 0,
 "videoDurationMs": 2000,
 "videoDurationDiffMs": 0,
 "audioDurationMs": 2000,
 "videoCfr": true,
 "videoFps": 30,
 "summary": "出力60f（指定60f, 差0）映像尺2000.0ms（差0.0ms） High L42 CFR=true",
 "ok": true,
 "endedAt": "2026-12-05T14:25:44.618Z",
 "wentBackground": false
}
```

ffmpegログ（全文）:
```
ffmpeg version 5.1.4 Copyright (c) 2000-2023 the FFmpeg developers
  built with emcc (Emscripten gcc/clang-like replacement + linker emulating GNU ld) 3.1.40 (5c27e79dd0a9c4e27ef2326841698cdd4f6b5784)
  configuration: --target-os=none --arch=x86_32 --enable-cross-compile --disable-asm --disable-stripping --disable-programs --disable-doc --disable-debug --disable-runtime-cpudetect --disable-autodetect --nm=emnm --ar=emar --ranlib=emranlib --cc=emcc --cxx=em++ --objcc=emcc --dep-cc=emcc --extra-cflags='-I/opt/include -O3 -msimd128' --extra-cxxflags='-I/opt/include -O3 -msimd128' --disable-pthreads --disable-w32threads --disable-os2threads --enable-gpl --enable-libx264 --enable-libx265 --enable-libvpx --enable-libmp3lame --enable-libtheora --enable-libvorbis --enable-libopus --enable-zlib --enable-libwebp --enable-libfreetype --enable-libfribidi --enable-libass --enable-libzimg
  libavutil      57. 28.100 / 57. 28.100
  libavcodec     59. 37.100 / 59. 37.100
  libavformat    59. 27.100 / 59. 27.100
  libavdevice    59.  7.100 / 59.  7.100
  libavfilter     8. 44.100 /  8. 44.100
  libswscale      6.  7.100 /  6.  7.100
  libswresample   4.  7.100 /  4.  7.100
  libpostproc    56.  6.100 / 56.  6.100
Input #0, mov,mp4,m4a,3gp,3g2,mj2, from 'seg01.mp4':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf60.16.100
  Duration: 00:00:03.00, start: 0.000000, bitrate: 8433 kb/s
  Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], 8291 kb/s, 30 fps, 30 tbr, 15360 tbn (default)
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc60.31.102 libx264
  Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 128 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
Stream mapping:
  Stream #0:0 (h264) -> trim:default
  Stream #0:1 (aac) -> atrim:default
  format:default -> Stream #0:0 (libx264)
  asetpts:default -> Stream #0:1 (aac)
frame=    0 fps=0.0 q=0.0 size=       0kB time=-577014:32:22.77 bitrate=  -0.0kbits/s speed=N/A    
[libx264 @ 0x152ec80] using SAR=1/1
[libx264 @ 0x152ec80] using cpu capabilities: none!
[libx264 @ 0x152ec80] profile High, level 4.2, 4:2:0, 8-bit
[libx264 @ 0x152ec80] 264 - core 164 - H.264/MPEG-4 AVC codec - Copyleft 2003-2022 - http://www.videolan.org/x264.html - options: cabac=1 ref=1 deblock=1:0:0 analyse=0x3:0x113 me=hex subme=2 psy=1 psy_rd=1.00:0.00 mixed_ref=0 me_range=16 chroma_me=1 trellis=0 8x8dct=1 cqm=0 deadzone=21,11 fast_pskip=1 chroma_qp_offset=0 threads=1 lookahead_threads=1 sliced_threads=0 nr=0 decimate=1 interlaced=0 bluray_compat=0 constrained_intra=0 bframes=3 b_pyramid=2 b_adapt=1 b_bias=0 direct=1 weightb=1 open_gop=0 weightp=1 keyint=30 keyint_min=16 scenecut=0 intra_refresh=0 rc_lookahead=10 rc=crf mbtree=1 crf=20.0 qcomp=0.60 qpmin=0 qpmax=69 qpstep=4 ip_ratio=1.40 aq=1:1.00
Output #0, mp4, to 'out_e.mp4':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Stream #0:0: Video: h264 (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], q=2-31, 30 fps, 15360 tbn
    Metadata:
      encoder         : Lavc59.37.100 libx264
    Side data:
      cpb: bitrate max/min/avg: 0/0/0 buffer size: 0 vbv_delay: N/A
  Stream #0:1: Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 128 kb/s
    Metadata:
      encoder         : Lavc59.37.100 aac
frame=   13 fps=0.0 q=26.0 size=       0kB time=00:00:00.38 bitrate=   1.0kbits/s speed=0.703x    
frame=   19 fps= 18 q=26.0 size=       0kB time=00:00:00.57 bitrate=   0.7kbits/s speed=0.546x    
frame=   25 fps= 16 q=26.0 size=     256kB time=00:00:00.76 bitrate=2731.2kbits/s speed=0.477x    
frame=   31 fps= 15 q=26.0 size=     256kB time=00:00:00.98 bitrate=2137.4kbits/s speed=0.462x    
frame=   37 fps= 14 q=26.0 size=     512kB time=00:00:01.17 bitrate=3575.0kbits/s speed=0.432x    
frame=   42 fps= 13 q=23.0 size=     512kB time=00:00:01.34 bitrate=3121.0kbits/s speed=0.417x    
frame=   47 fps= 13 q=26.0 size=     768kB time=00:00:01.51 bitrate=4153.9kbits/s speed=0.403x    
frame=   53 fps= 12 q=26.0 size=     768kB time=00:00:01.70 bitrate=3686.6kbits/s speed=0.399x    
frame=   59 fps= 12 q=26.0 size=    1024kB time=00:00:01.92 bitrate=4369.3kbits/s speed=0.395x    
[mp4 @ 0x14e36a0] Starting second pass: moving the moov atom to the beginning of the file
frame=   60 fps= 11 q=26.0 Lsize=    1441kB time=00:00:02.00 bitrate=5885.9kbits/s speed=0.357x    
video:1406kB audio:32kB subtitle:0kB other streams:0kB global headers:0kB muxing overhead: 0.244734%
[libx264 @ 0x152ec80] frame I:2     Avg QP:16.94  size: 97052
[libx264 @ 0x152ec80] frame P:18    Avg QP:18.44  size: 34535
[libx264 @ 0x152ec80] frame B:40    Avg QP:19.53  size: 15574
[libx264 @ 0x152ec80] consecutive B-frames:  6.7% 10.0% 10.0% 73.3%
[libx264 @ 0x152ec80] mb I  I16..4: 72.7% 25.0%  2.3%
[libx264 @ 0x152ec80] mb P  I16..4: 29.9% 14.1%  0.1%  P16..4: 17.0%  0.2%  0.1%  0.0%  0.0%    skip:38.6%
[libx264 @ 0x152ec80] mb B  I16..4:  4.8%  3.7%  0.0%  B16..8: 13.0%  0.5%  0.1%  direct:18.6%  skip:59.3%  L0:41.3% L1:58.2% BI: 0.5%
[libx264 @ 0x152ec80] 8x8 transform intra:33.9% inter:26.3%
[libx264 @ 0x152ec80] coded y,uvDC,uvAC intra: 43.7% 95.6% 85.6% inter: 2.1% 27.2% 2.3%
[libx264 @ 0x152ec80] i16 v,h,dc,p: 60% 21% 18%  1%
[libx264 @ 0x152ec80] i8 v,h,dc,ddl,ddr,vr,hd,vl,hu:  6% 11% 80%  1%  1%  1%  1%  0%  0%
[libx264 @ 0x152ec80] i4 v,h,dc,ddl,ddr,vr,hd,vl,hu: 34% 19% 21%  3%  6%  4%  3%  7%  4%
[libx264 @ 0x152ec80] i8c dc,h,v,p: 70% 14% 14%  2%
[libx264 @ 0x152ec80] Weighted P-Frames: Y:0.0% UV:0.0%
[libx264 @ 0x152ec80] kb/s:5754.86
[aac @ 0xed0660] Qavg: 320.558
Aborted()
```

#### e / PWA / 回3 / 成功 / 5738 ms

```json
{
 "item": "e",
 "mode": "PWA",
 "run": 3,
 "startedAt": "2026-12-05T14:25:44.619Z",
 "ms": 5738,
 "args": "-i seg01.mp4 -filter_complex [0:v]trim=start_frame=15:end_frame=75,setpts=PTS-STARTPTS,format=yuv420p[v];[0:a]atrim=start=0.5:end=2.5,asetpts=PTS-STARTPTS[a] -map [v] -map [a] -c:v libx264 -profile:v high -level:v 4.2 -pix_fmt yuv420p -preset veryfast -crf 20 -r 30 -g 30 -keyint_min 30 -sc_threshold 0 -video_track_timescale 15360 -c:a aac -profile:a aac_low -b:a 128k -ar 48000 -ac 2 -movflags +faststart out_e.mp4",
 "trim": {
  "inFrame": 15,
  "outFrame": 75,
  "fps": 30
 },
 "outBytes": 1475403,
 "frames": 60,
 "wantFrames": 60,
 "frameDiff": 0,
 "videoDurationMs": 2000,
 "videoDurationDiffMs": 0,
 "audioDurationMs": 2000,
 "videoCfr": true,
 "videoFps": 30,
 "summary": "出力60f（指定60f, 差0）映像尺2000.0ms（差0.0ms） High L42 CFR=true",
 "ok": true,
 "endedAt": "2026-12-05T14:25:50.358Z",
 "wentBackground": false
}
```

ffmpegログ（全文）:
```
ffmpeg version 5.1.4 Copyright (c) 2000-2023 the FFmpeg developers
  built with emcc (Emscripten gcc/clang-like replacement + linker emulating GNU ld) 3.1.40 (5c27e79dd0a9c4e27ef2326841698cdd4f6b5784)
  configuration: --target-os=none --arch=x86_32 --enable-cross-compile --disable-asm --disable-stripping --disable-programs --disable-doc --disable-debug --disable-runtime-cpudetect --disable-autodetect --nm=emnm --ar=emar --ranlib=emranlib --cc=emcc --cxx=em++ --objcc=emcc --dep-cc=emcc --extra-cflags='-I/opt/include -O3 -msimd128' --extra-cxxflags='-I/opt/include -O3 -msimd128' --disable-pthreads --disable-w32threads --disable-os2threads --enable-gpl --enable-libx264 --enable-libx265 --enable-libvpx --enable-libmp3lame --enable-libtheora --enable-libvorbis --enable-libopus --enable-zlib --enable-libwebp --enable-libfreetype --enable-libfribidi --enable-libass --enable-libzimg
  libavutil      57. 28.100 / 57. 28.100
  libavcodec     59. 37.100 / 59. 37.100
  libavformat    59. 27.100 / 59. 27.100
  libavdevice    59.  7.100 / 59.  7.100
  libavfilter     8. 44.100 /  8. 44.100
  libswscale      6.  7.100 /  6.  7.100
  libswresample   4.  7.100 /  4.  7.100
  libpostproc    56.  6.100 / 56.  6.100
Input #0, mov,mp4,m4a,3gp,3g2,mj2, from 'seg01.mp4':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf60.16.100
  Duration: 00:00:03.00, start: 0.000000, bitrate: 8433 kb/s
  Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], 8291 kb/s, 30 fps, 30 tbr, 15360 tbn (default)
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : [0][0][0][0]
      encoder         : Lavc60.31.102 libx264
  Stream #0:1[0x2](und): Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 128 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
Stream mapping:
  Stream #0:0 (h264) -> trim:default
  Stream #0:1 (aac) -> atrim:default
  format:default -> Stream #0:0 (libx264)
  asetpts:default -> Stream #0:1 (aac)
frame=    0 fps=0.0 q=0.0 size=       0kB time=-577014:32:22.77 bitrate=  -0.0kbits/s speed=N/A    
[libx264 @ 0xedf990] using SAR=1/1
[libx264 @ 0xedf990] using cpu capabilities: none!
[libx264 @ 0xedf990] profile High, level 4.2, 4:2:0, 8-bit
[libx264 @ 0xedf990] 264 - core 164 - H.264/MPEG-4 AVC codec - Copyleft 2003-2022 - http://www.videolan.org/x264.html - options: cabac=1 ref=1 deblock=1:0:0 analyse=0x3:0x113 me=hex subme=2 psy=1 psy_rd=1.00:0.00 mixed_ref=0 me_range=16 chroma_me=1 trellis=0 8x8dct=1 cqm=0 deadzone=21,11 fast_pskip=1 chroma_qp_offset=0 threads=1 lookahead_threads=1 sliced_threads=0 nr=0 decimate=1 interlaced=0 bluray_compat=0 constrained_intra=0 bframes=3 b_pyramid=2 b_adapt=1 b_bias=0 direct=1 weightb=1 open_gop=0 weightp=1 keyint=30 keyint_min=16 scenecut=0 intra_refresh=0 rc_lookahead=10 rc=crf mbtree=1 crf=20.0 qcomp=0.60 qpmin=0 qpmax=69 qpstep=4 ip_ratio=1.40 aq=1:1.00
Output #0, mp4, to 'out_e.mp4':
  Metadata:
    major_brand     : isom
    minor_version   : 512
    compatible_brands: isomiso2avc1mp41
    encoder         : Lavf59.27.100
  Stream #0:0: Video: h264 (avc1 / 0x31637661), yuv420p(progressive), 1080x1920 [SAR 1:1 DAR 9:16], q=2-31, 30 fps, 15360 tbn
    Metadata:
      encoder         : Lavc59.37.100 libx264
    Side data:
      cpb: bitrate max/min/avg: 0/0/0 buffer size: 0 vbv_delay: N/A
  Stream #0:1: Audio: aac (LC) (mp4a / 0x6134706D), 48000 Hz, stereo, fltp, 128 kb/s
    Metadata:
      encoder         : Lavc59.37.100 aac
frame=   13 fps=0.0 q=26.0 size=       0kB time=00:00:00.38 bitrate=   1.0kbits/s speed=0.693x    
frame=   19 fps= 18 q=26.0 size=       0kB time=00:00:00.57 bitrate=   0.7kbits/s speed=0.534x    
frame=   25 fps= 15 q=26.0 size=     256kB time=00:00:00.76 bitrate=2731.2kbits/s speed=0.467x    
frame=   31 fps= 14 q=26.0 size=     256kB time=00:00:00.98 bitrate=2137.4kbits/s speed=0.454x    
frame=   37 fps= 13 q=26.0 size=     512kB time=00:00:01.17 bitrate=3575.0kbits/s speed=0.423x    
frame=   42 fps= 13 q=23.0 size=     512kB time=00:00:01.34 bitrate=3121.0kbits/s speed=0.409x    
frame=   47 fps= 12 q=26.0 size=     768kB time=00:00:01.51 bitrate=4153.9kbits/s speed=0.396x    
frame=   53 fps= 12 q=26.0 size=     768kB time=00:00:01.70 bitrate=3686.6kbits/s speed=0.393x    
frame=   58 fps= 12 q=26.0 size=    1024kB time=00:00:01.87 bitrate=4468.6kbits/s speed=0.387x    
[mp4 @ 0x152d020] Starting second pass: moving the moov atom to the beginning of the file
frame=   60 fps= 10 q=26.0 Lsize=    1441kB time=00:00:02.00 bitrate=5885.9kbits/s speed=0.35x    
video:1406kB audio:32kB subtitle:0kB other streams:0kB global headers:0kB muxing overhead: 0.244734%
[libx264 @ 0xedf990] frame I:2     Avg QP:16.94  size: 97052
[libx264 @ 0xedf990] frame P:18    Avg QP:18.44  size: 34535
[libx264 @ 0xedf990] frame B:40    Avg QP:19.53  size: 15574
[libx264 @ 0xedf990] consecutive B-frames:  6.7% 10.0% 10.0% 73.3%
[libx264 @ 0xedf990] mb I  I16..4: 72.7% 25.0%  2.3%
[libx264 @ 0xedf990] mb P  I16..4: 29.9% 14.1%  0.1%  P16..4: 17.0%  0.2%  0.1%  0.0%  0.0%    skip:38.6%
[libx264 @ 0xedf990] mb B  I16..4:  4.8%  3.7%  0.0%  B16..8: 13.0%  0.5%  0.1%  direct:18.6%  skip:59.3%  L0:41.3% L1:58.2% BI: 0.5%
[libx264 @ 0xedf990] 8x8 transform intra:33.9% inter:26.3%
[libx264 @ 0xedf990] coded y,uvDC,uvAC intra: 43.7% 95.6% 85.6% inter: 2.1% 27.2% 2.3%
[libx264 @ 0xedf990] i16 v,h,dc,p: 60% 21% 18%  1%
[libx264 @ 0xedf990] i8 v,h,dc,ddl,ddr,vr,hd,vl,hu:  6% 11% 80%  1%  1%  1%  1%  0%  0%
[libx264 @ 0xedf990] i4 v,h,dc,ddl,ddr,vr,hd,vl,hu: 34% 19% 21%  3%  6%  4%  3%  7%  4%
[libx264 @ 0xedf990] i8c dc,h,v,p: 70% 14% 14%  2%
[libx264 @ 0xedf990] Weighted P-Frames: Y:0.0% UV:0.0%
[libx264 @ 0xedf990] kb/s:5754.86
[aac @ 0x152f4a0] Qavg: 320.558
Aborted()
```


## 付録A：ZIP（handoff.zip）の内訳

ZIP全体 61,070,118 バイト（deflate）。展開後は21ファイル、61,121,689 バイト。

| ファイル | バイト |
|---|---|
| project.json | 10,835 |
| segments/seg01.mp4 | 3,162,640 |
| segments/seg02.mp4 | 3,189,374 |
| segments/seg03.mp4 | 2,707,883 |
| segments/seg04.mp4 | 3,218,485 |
| segments/seg05.mp4 | 3,257,821 |
| segments/seg06.mp4 | 2,917,927 |
| segments/seg07.mp4 | 2,856,079 |
| segments/seg08.mp4 | 3,088,871 |
| segments/seg09.mp4 | 3,094,484 |
| segments/seg10.mp4 | 3,059,926 |
| segments/seg11.mp4 | 3,214,063 |
| segments/seg12.mp4 | 3,073,444 |
| segments/seg13.mp4 | 2,896,996 |
| segments/seg14.mp4 | 2,345,676 |
| segments/seg15.mp4 | 2,963,625 |
| segments/seg16.mp4 | 3,440,605 |
| segments/seg17.mp4 | 3,067,361 |
| segments/seg18.mp4 | 2,785,128 |
| segments/seg19.mp4 | 3,293,953 |
| segments/seg20.mp4 | 3,476,513 |
