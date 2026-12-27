# Dependabot の間接依存更新

- pnpm 11.22.0 で `pnpm dedupe --lockfile-only` を実行し、Vite と Zod の古い解決結果を除去する。
- `pnpm update --depth Infinity cross-spawn minimatch postcss-selector-parser svgo css-select hast-util-from-html hast-util-raw --lockfile-only` で parse5 の親を含めて更新する。
- Cloudflare 関連の固定依存 ws と、SVGO が利用する css-what、domutils は pnpm-workspace.yaml で親のバージョンを限定して上書きする。親の更新時に上書きを外して監査を再実行する。
- pnpm 本体のセキュリティ修正を取り込むため、package.json の packageManager を 11.29.1 に固定する。
- Node.js 24 で `pnpm -v` が 11.29.1 であることを確認し、`pnpm install --frozen-lockfile`、`pnpm audit`、`pnpm run check`、`pnpm run lint`、`pnpm run build` を実行する。
- css-what と domutils はメジャー更新のため、SVGO の optimize で SVG 内の `g > .a` に指定した赤い塗りが最適化後の path に残ることも確認する。
