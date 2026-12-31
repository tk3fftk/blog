# 表示速度の改善（モバイル LCP を約 2 倍に）

トップページの表示速度を 2 倍以上（100% 以上の改善）にする。指標は Lighthouse モバイルの FCP / LCP とし、約 1.89 秒を 0.94 秒以下にすることを目標にした。

2026-12-30 の初回対応では Google Fonts を廃止してシステムフォントに切り替え、FCP / LCP の中央値 878 ms（ベースライン比 −53.5%）を達成した。その後、PR #45 でフォントの見た目が変わっている原因を確認し、2026-12-31 に軽量な Noto Sans JP を自前配信する構成へ変更した。最終構成の LCP は同日のシステムフォント構成と同等（誤差範囲）で、Performance 100 を維持している。

## ベースライン

2026-12-30、同一マシン・同一条件で計測した。`pnpm build` の出力（`dist/client`）をローカルの静的サーバーから Brotli 配信し、Lighthouse 13.9.1 のデフォルトのモバイルエミュレーション（Slow 4G、CPU 4 倍スロットル、Chrome ヘッドレス）で計測した。数値は 2 回の中央値。

| 指標                   | ベースライン |
| :--------------------- | -----------: |
| FCP                    |     1,888 ms |
| LCP                    |     1,888 ms |
| Speed Index            |     1,888 ms |
| TBT                    |         0 ms |
| CLS                    |       0.0008 |
| Lighthouse Performance |           98 |
| リクエスト数           |           54 |
| うち第三者オリジン     |           49 |
| 転送量                 |     1,038 KB |

主な内訳とボトルネック:

- Google Fonts（Noto Sans JP の 400 / 500 / 700）の CSS が描画ブロッキングで、削減見込み 1,010 ms。フォントファイルは fonts.gstatic.com から 42 リクエスト・約 906 KB 取得していた。
- 記事カードの favicon を Google の favicon サービス（www.google.com、t0〜t3.gstatic.com）から取得していた（6 リクエスト）。
- プロフィール画像が 400×400・36,285 バイトで、100×100 表示には過剰だった（Lighthouse の image-delivery-insight の削減見込みは 31 KiB）。
- 自前の CSS（23 KB、Brotli 約 5 KB）も描画ブロッキングだった（削減見込み 153 ms）。

## 変更内容

1. **Google Fonts の読み込みを削除し、軽量な Noto Sans JP を自前配信した**
   - `src/components/PostListPage.astro`、`src/pages/index.astro`、`src/pages/profile.astro`、`src/pages/slide.astro`、`src/pages/diary/[...slug].astro` から preconnect と Google Fonts の stylesheet を削除した。
   - 当初はシステムフォントスタック（`ui-sans-serif, system-ui, ... 'Noto Sans JP', ...`）に切り替えたが、`ui-sans-serif` / `system-ui` が先頭にあるため、後続の日本語フォントと `Noto Sans JP` が使われず、OS の UI フォント（Windows の Chrome では Yu Gothic UI）で描画されていた。Chrome の `CSS.getPlatformFontsForNode` で、PR #45 のプレビューは Yu Gothic UI（カスタムフォントではない）、旧本番は Noto Sans JP（カスタムフォント）であることを確認した。
   - Noto Sans JP の公式可変フォント `NotoSansJP[wght].ttf`（Google Fonts）から、サイトの全ページとスナップショット・原稿で使う文字、ASCII、U+3000〜30FF、U+FF00〜FFEF を抽出し、デフォルトのレイアウト機能（`ccmp, locl, rlig, calt, clig, liga, rclt, kern, mark, mkmk`）だけを残して WOFF2 化した（237,240 バイト、ウェイト 100〜900）。`palt` / `vpal` / `vert` / `jp78` などの未使用機能を削ることで、全機能を残した同じ文字集合の 374 KB から約 37% 削減した。
   - 生成物を `src/assets/fonts/noto-sans-jp-subset.woff2` に置き、SIL Open Font License 1.1 の全文を `src/assets/fonts/NotoSansJP-OFL.txt` に同梱した。Vite が `/_astro/noto-sans-jp-subset.<hash>.woff2` として出力し、既存の `/_astro/*` immutable キャッシュの対象になる。
   - `src/styles/global.css` に `@font-face`（`font-family: 'Noto Sans JP'`、`font-weight: 100 900`、`font-display: swap`）を追加し、`body` の `font-family` を `'Noto Sans JP'` → OS の日本語フォント → システムフォントの順に変更した。サブセットに含まれない文字（将来追加された原稿の未知の漢字など）は OS のフォントにフォールバックする。
   - フォントファイルは 42 リクエスト・約 906 KB から 1 リクエスト・237 KB になり、第三者リクエストと描画ブロッキングはなくなった。
   - サブセットの再生成手順: Noto Sans JP の可変 TTF を取得し、`dist/client/**/*.html`・`src/data/posts-snapshot.json`・`src/content/**/*` の文字に ASCII・U+3000〜30FF・U+FF00〜FFEF を加えたテキストファイルを作り、`python -m fontTools.subset NotoSansJP-VF.ttf --text-file=chars.txt --flavor=woff2 --output-file=noto-sans-jp-subset.woff2 --layout-features=ccmp,locl,rlig,calt,clig,liga,rclt,kern,mark,mkmk` を実行して `src/assets/fonts/noto-sans-jp-subset.woff2` を差し替える（Python の `fonttools` と `brotli` が必要）。
2. **favicon を自前配信に変更した**
   - `public/favicons/` に主要な取得元（zenn.dev / note.com / qiita.com / speakerdeck.com / sre-magazine.net / findy-tools.io / sizu.me / cdcon2020.sched.com）の 64×64 PNG を配置。favicon が取得できなかった lounge.primenumber.com などは `default.svg`（地球アイコン）にフォールバックする。
   - `src/utils/favicons.ts` を追加し、`src/loaders/rssLoader.ts` の `getFaviconUrl` を `getHostFaviconUrl` に置き換えた。
   - `src/data/posts-snapshot.json` の全 57 件の `faviconUrl` をローカルパスに移行した。
   - 新しい取得元を追加する場合は `public/favicons/` に PNG を置き、`src/utils/favicons.ts` の `FAVICON_BY_HOSTNAME` に追記する。
3. **プロフィール画像を表示用と OGP 用に分けた**
   - 100×100 表示用に 200×200・JPEG 品質 82 の `public/avatar-200.jpg`（11,283 バイト）を生成し、`src/config/site.ts` の `avatarSrc` を変更。
   - OGP / Twitter カード用の `public/avatar.jpg`（400×400）はそのまま残した。
4. **静的アセットのキャッシュヘッダーを追加した**
   - `public/_headers` に `/favicons/*` と `/avatar-200.jpg` の `Cache-Control: public, max-age=604800` を追加。ビルド時に Cloudflare アダプターが `/_astro/*` の immutable ルールを追記することを確認済み。`dist/client/_headers` に 3 つのルールすべてが出力される。
5. **ブログのソートやフィルタ処理、ページ構成は変更していない**（表示ロジックの回帰なし）。

## 検証

同じ条件で計測した結果（最終構成は 2026-12-31 に 3 回の中央値）。最終構成は軽量な Noto Sans JP を自前配信した状態。

| 指標                   | ベースライン | 最終構成 | 変化                               |
| :--------------------- | -----------: | -------: | ---------------------------------- |
| FCP                    |     1,888 ms |   985 ms | −47.8%（1.92 倍速い）              |
| LCP                    |     1,888 ms |   985 ms | −47.8%（1.92 倍速い）              |
| Speed Index            |     1,888 ms |   985 ms | −47.8%                             |
| TBT                    |         0 ms |  70.5 ms | 3 回中 144.5 / 70.5 / 69.5 ms      |
| TTI                    |     1,888 ms | 1,106 ms | −41.4%                             |
| CLS                    |       0.0008 |   0.0182 | フォントスワップによる軽微なシフト |
| Lighthouse Performance |           98 |      100 | 3 回中 0.99 / 1 / 1                |
| リクエスト数           |           54 |        9 | −83%                               |
| うち第三者オリジン     |           49 |        0 | 第三者リクエストなし               |
| 転送量                 |     1,038 KB |   270 KB | −74%                               |

- 最終構成の個別値: FCP/LCP 992 / 985 / 950 ms。
- 2026-12-31 に再計測したシステムフォント構成（直前のコミット）は FCP/LCP 中央値 996 ms（766 / 1,023 / 996 ms）、TBT 0 ms、CLS 0、8 リクエスト、38 KB、Performance 100 だった。自前配信 Noto Sans JP は FCP/LCP が誤差範囲（985 ms 対 996 ms）で、転送量 +232 KB、TBT +70.5 ms、CLS +0.018 の差。フォントは `font-display: swap` で非ブロッキングに読み込むため、描画開始は遅くならない。
- 2026-12-30 のシステムフォント構成の計測は 878 ms（756 / 878 / 980 ms）で、実行間の変動は約 ±100 ms ある。参考として、全レイアウト機能を残した 374 KB のサブセットは FCP/LCP 中央値 979 ms、TBT 中央値 146 ms、CLS 0.018、9 リクエスト、403 KB、Performance 99 だった。
- `/article`: FCP 958 ms、Performance 100、TBT 75 ms、CLS 0.0004、7 リクエスト、254 KB。
- `/profile`: FCP 875 ms、Performance 100、TBT 37.5 ms、CLS 0.0002、5 リクエスト、256 KB。
- 出力 HTML から `fonts.googleapis.com` / `fonts.gstatic.com` / `google.com/s2/favicons` への参照が 0 件であること、画像の外部 URL が 0 件であることを確認した。フォントはすべて自オリジン（`/_astro/noto-sans-jp-subset.<hash>.woff2`）から取得する。
- ビルド成果物: `index.html` 95,532 バイト、`avatar-200.jpg` 11,283 バイト、CSS 23,323 バイト、フォント 237,240 バイト。

機能確認（Playwright で Chrome を 390×844 表示で操作）:

- トップページ: カード 59 件中 24 件を表示、プロフィール画像は 200×200 で読み込み、リクエスト先は自オリジンのみ、失敗リクエストなし。
- `/article`: 初期 24 件表示。Zenn を選ぶと 16 件に絞り込まれ、表示はすべて Zenn。All に戻すと 24 件に戻る。LOAD MORE で 41 件（全件）表示。媒体フィルタと追加表示が従来どおり動作する。
- `/profile`: プロフィール画像が 200×200 で読み込まれる。
- Chrome の `CSS.getPlatformFontsForNode` で、ヘッダー・見出し・カードタイトル・本文が自前配信の Noto Sans JP（`isCustomFont: true`）で描画され、絵文字は OS の Segoe UI Emoji にフォールバックすることを確認した。
- 目視スクリーンショットでトップ・記事一覧・プロフィールの Noto Sans JP 表示と favicon 表示に崩れがないことを確認した。

静的チェック:

- `pnpm build` 成功（7 ページ生成）。
- `pnpm check`（tsc）成功、`pnpm lint`（eslint）成功。
- `pnpm format:check` はこの Windows チェックアウトの既存ファイルが CRLF であるため 63 ファイルで失敗する（未変更ファイルも含む既存の環境要因）。今回追加・変更した LF のファイル（`src/utils/favicons.ts`・`docs/plans/16-display-speed.md`・`src/styles/global.css`）は Prettier を通っている。

## 検討したが採用しなかった案

- **CSS のインライン化（`build.inlineStylesheets: 'always'`）**: 描画ブロッキングの解消で FCP の中央値は 865 → 752 ms に短縮されたが、`index.html` が 118 KB（Brotli 18.2 KB）に増え、TBT が 102〜367 ms、TTI が 1,012〜1,219 ms と悪化した。共有 CSS のキャッシュも効かなくなるため、外部 CSS のままとした（設定変更は元に戻した）。
- **Google Fonts の非同期読み込み**: 転送量約 900 KB とフォント読み込み時のレイアウト変化が残るため見送った。
- **Noto Sans JP の全レイアウト機能を含むサブセット（374 KB）**: 描画は同等だが TBT が中央値 146 ms、転送量 403 KB と大きいため、未使用機能を削った 237 KB のサブセットを採用した。
- **ウェイトごとの静的フォント（400 / 500 / 700）**: 1 ウェイトあたり約 191〜195 KB で合計約 578 KB になり、可変フォント 1 ファイル（237 KB）より大きいため採用しなかった。
- **HTML からのカード数削減（24 件以降を JavaScript で生成）**: フィルタと LOAD MORE の実装が複雑になり、Lighthouse の DOM サイズ警告も出ていないため変更していない。
