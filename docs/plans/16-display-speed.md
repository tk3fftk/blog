# 表示速度の改善（モバイル LCP を 100% 以上向上）

トップページの表示速度を 2 倍以上（100% 以上の改善）にする。指標は Lighthouse モバイルの FCP / LCP とし、約 1.89 秒を 0.94 秒以下にすることを目標にした。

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

1. **Google Fonts の読み込みを削除し、システムフォントに切り替えた**
   - `src/components/PostListPage.astro`、`src/pages/index.astro`、`src/pages/profile.astro`、`src/pages/slide.astro`、`src/pages/diary/[...slug].astro` から preconnect と Google Fonts の stylesheet を削除。
   - `src/styles/global.css` の `font-family` を OS の日本語フォントを含むシステムフォントスタックに変更（Noto Sans JP は OS にインストールされている場合のみ使用）。
   - フォント 42 リクエスト・約 906 KB と描画ブロッキングがなくなり、ページは完全に自己完結する。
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

同じ条件で計測した結果（変更後は 3 回の中央値）。

| 指標                   | ベースライン | 変更後 | 変化                   |
| :--------------------- | -----------: | -----: | ---------------------- |
| FCP                    |     1,888 ms | 878 ms | −53.5%（2.15 倍速い）  |
| LCP                    |     1,888 ms | 878 ms | −53.5%（2.15 倍速い）  |
| Speed Index            |     1,888 ms | 878 ms | −53.5%                 |
| TBT                    |         0 ms |  83 ms | 3 回中 0 / 83 / 138 ms |
| TTI                    |     1,888 ms | 980 ms | −48.1%                 |
| CLS                    |       0.0008 |      0 | レイアウトシフトなし   |
| Lighthouse Performance |           98 |    100 | 3 回中 100 / 99 / 100  |
| リクエスト数           |           54 |      8 | −85%                   |
| うち第三者オリジン     |           49 |      0 | 第三者リクエストなし   |
| 転送量                 |     1,038 KB |  38 KB | −96%                   |

- LCP の改善率は 53.5% 削減（速度にして 2.15 倍、改善率 +115%）で、目標（50% 削減 = 100% 向上）を満たす。
- 変更後の個別値: FCP/LCP 756 / 878 / 980 ms。3 回の中央値で目標を満たす。
- `/article`: FCP 754 ms、Performance 99、6 リクエスト、22 KB。
- `/profile`: FCP 897 ms、Performance 100、4 リクエスト、24 KB。
- 出力 HTML から `fonts.googleapis.com` / `fonts.gstatic.com` / `google.com/s2/favicons` への参照が 0 件であること、画像の外部 URL が 0 件であることを確認した。
- ビルド成果物: `index.html` は 98,976 → 95,532 バイト、`avatar-200.jpg` は 11,283 バイト、CSS は従来どおり 23,153 バイトの単一ファイル。

機能確認（Playwright で Chrome を 390×844 表示で操作）:

- トップページ: カード 59 件中 24 件を表示、プロフィール画像は 200×200 で読み込み、リクエスト先は自オリジンのみ、失敗リクエストなし。
- `/article`: 初期 24 件表示。Zenn を選ぶと 16 件に絞り込まれ、表示はすべて Zenn。All に戻すと 24 件に戻る。LOAD MORE で 41 件（全件）表示。媒体フィルタと追加表示が従来どおり動作する。
- `/profile`: プロフィール画像が 200×200 で読み込まれる。
- 目視スクリーンショットでトップ・記事一覧・プロフィールのシステムフォント表示と favicon 表示に崩れがないことを確認した。

静的チェック:

- `pnpm build` 成功（7 ページ生成）。
- `pnpm check`（tsc）成功、`pnpm lint`（eslint）成功。
- `pnpm format:check` はこの Windows チェックアウトの既存ファイルが CRLF であるため 63 ファイルで失敗する（未変更ファイルも含む既存の環境要因）。今回追加した `src/utils/favicons.ts` など LF のファイルは Prettier を通っている。

## 検討したが採用しなかった案

- **CSS のインライン化（`build.inlineStylesheets: 'always'`）**: 描画ブロッキングの解消で FCP の中央値は 865 → 752 ms に短縮されたが、`index.html` が 118 KB（Brotli 18.2 KB）に増え、TBT が 102〜367 ms、TTI が 1,012〜1,219 ms と悪化した。共有 CSS のキャッシュも効かなくなるため、外部 CSS のままとした（設定変更は元に戻した）。
- **Google Fonts の非同期読み込み**: 転送量約 900 KB とフォント読み込み時のレイアウト変化が残るため見送った。
- **HTML からのカード数削減（24 件以降を JavaScript で生成）**: フィルタと LOAD MORE の実装が複雑になり、Lighthouse の DOM サイズ警告も出ていないため変更していない。
