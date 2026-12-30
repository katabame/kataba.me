# CLAUDE.md

kataba.me(katabame Ayame の個人サイト)。Pug + Stylus を Parcel でビルドし、Cloudflare Pages で配信する1ページのサイト。
コードのコメントとドキュメントは日本語で書く。インデントはタブ(`.editorconfig`)。

## 大前提

- **ページ側で JavaScript を使わない。** HTML と CSS だけで完結させる(テーマ切替は checkbox + `:has()`、モーダルは `<dialog>` + Invoker Commands)。
  - JS が必要な案(テーマ状態の保存、`theme-color` をトグルに追従させる、など)は提案しない。
  - CSP に `script-src` は無い。Cloudflare の Web Analytics や Speed Brain も、同じ理由で無効にしてある。
  - サーバー側の `functions/_middleware.js`(Cloudflare Pages Functions)は対象外。
- **インラインのスタイルも使わない。** CSP は `style-src 'self'`。`style` 属性や `<style>` を HTML に書くと、本番で効かなくなる。
  - 例外は CSS アートの SVG の中の `style` 属性。画像として読み込まれるので CSP の影響を受けない(Chrome・Firefox・Safari で確認済み)。
- 意図して据え置いているもの(改善案として挙げない):
  - HSTS の preload 条件(Cloudflare ダッシュボード側の設定)
  - OGP 画像の縦横比(1700×1080)

## コマンド

```sh
npm run develop                          # 開発サーバー(index と 404 の両方)
npm run build                            # dist/ を空にしてからビルドし、static/ をコピーする
npm run build -- --dist-dir <dir>        # 出力先を変える(確認用のビルドはスクラッチ領域などに出す)
npm run optimize:art -- <in> <out> --tolerance=6   # CSS アートの軽量化(README 参照)
sh scripts/subset-fonts.sh               # 配信用フォント(woff2)の作り直し(fonttools が必要)
node scripts/terminal-icon.mjs           # curl 向けアイコンのデータの作り直し(ImageMagick と Chrome が必要)
```

- Node は 22 以上(`.node-version` は Cloudflare Pages 用)。
- `npm run build` の追加の引数は Parcel に渡る(`scripts/build.mjs`)。出力先の消去は、プロジェクト内では `dist/` の中だけに制限している。

## 構成

- `src/index.pug`、`src/404.pug`: Parcel のエントリ。
  - `404.pug` は Cloudflare Pages が存在しない URL に 404 で返すページ。消すと、全パスがトップページを 200 で返す(SPA 扱い)。
- `src/_pug/`:
  - `head.pug`: 両ページで共通の `<head>`。
  - `icons.pug`: Font Awesome の SVG と `+social`。
  - `circles.pug`: `+circles`。
  - **`include` は中身をそのまま埋め込むので、中のパスは読み込む側のページ(`src/*.pug`)からの相対で書く。**
- `src/links.json`: SNS リンク。Pug(`.pugrc.cjs` の `locals`)と curl 向けの表示(`functions/_middleware.js`)の両方で使う。
- `static/llms.txt`: AI 向けのサイト概要。SNS リンクは手書きなので、`links.json` や自己紹介を変えたらここも直す。
- `src/font/`: フォントごとに、元の TTF・配信用の woff2・`@font-face` を書いた `_apply.styl`。
  - 使っていないウェイトや斜体の TTF も、今後のために残している(ユーザーの意向)。消すことを提案しない。
- `src/style/_apply.styl`: スタイルの入口。後述のカスケードレイヤーに、各ファイルを明示して割り当てる。
- `src/image/avatar-art.svg`、`header.svg`: CSS アート(1px 高の `linear-gradient` を縦に並べ、SVG の `foreignObject` に入れたもの)。
- `functions/_middleware.js`: curl / Wget / HTTPie / xh / PowerShell からの `/` に、色付きテキストを返す(`?plain` で色なし)。
  - 色付きではアイコン(1文字を 2×2 に分けたブロック文字を、24ビットカラーで塗った絵)、`?plain` ではカタバミの ASCII ロゴを左に置く。
  - アイコンのデータ `src/image/avatar-terminal.json` は、`scripts/terminal-icon.mjs` が `avatar-art.svg` から作る生成物(セルごとの文字・文字色・背景色)。手で編集しない。
- `static/`: そのまま `dist/` 直下にコピーされる(`_headers`、`_routes.json`、`robots.txt`、`llms.txt`、`favicon.ico`、`ogp.jpg`)。

## スタイルの決まりごと

- **カスケードレイヤー:** `_apply.styl` で、`reset → base → utility → components → print` の順に割り当てている。
  - 新しい `.styl` を作ったら `_apply.styl` に追記する。`*.styl` でまとめて読み込むと、ファイル名の順で優先順位が決まってしまう。
  - 印刷用は最後の `print` レイヤーにあるので、詳細度を上げたり `!important` を使ったりしなくても画面用の指定に勝つ。
  - `!important` は、`@reset.styl` の「視差効果を減らす」設定だけ。前のレイヤーの `!important` ほど強いので、これが最優先になる。
  - 最終的な CSS には `@layer reset, base, …;` の宣言行が出ないが、正常。lightningcss が、ブロックの並びが宣言と同じなので省いている。
- **論理プロパティを使う:** `inset-block-start`、`inline-size`、`margin-block-start` など。`top`、`width`、`margin-top` などの物理プロパティは使わない。
- **新しい CSS 構文をそのまま書く。** @katabame/stylus なら通る。`unquote()` や文字列での組み立てで回避しない。
  - 例: `rgb(0 0 0 / .5)`、`rgb(from var(--c) r g b / …)`、`min(92vw, 92dvh * a / b)`、`conic-gradient(in oklch, …)`、`@media not (…)`、`:is([open], :popover-open)`
- **色の定義は `@color.styl` に集める。** ライト/ダークは `light-dark()` で書く。
- **テーマ切替:** トグルのオンは「OS の設定と反対のテーマ」を意味する(`color-scheme` を反転)。アイコンは太陽と月を重ね、`light-dark()` で合わない方を透明にしている。
- **言語切替:** 英語と日本語の文言を両方 HTML に入れ(`index.pug` の `+t(en, ja)`)、`#lang-toggle` の状態で片方を `display: none` にする(`toggle.styl`)。ページは分けない(ユーザーの意向)。
  - `aria-label` は切り替えられないので、読み上げ名は `.visually-hidden` の中に `+t` で書く。
- **フォント:** 英数字は Mulish、日本語は M PLUS Rounded 1c。配信するのは、`scripts/subset-fonts.sh` で TTF から必要な文字だけ抜き出した woff2。
  - `index.pug` の日本語を変えたら作り直す。入っていない漢字は、閲覧環境のフォントで表示される。
- **アクセシビリティ:**
  - 絵(アバター、リング、拡大表示の枠)には `forced-color-adjust: none` を付ける。強制カラーモードではグラデーションが取り除かれ、CSS アートが消えるため。
  - ボタンには `border: 1px solid transparent` を付ける(強制カラーモードでだけ枠線として見える)。
  - フォーカス枠は `base.styl` の `:focus-visible` に1つだけ書き、部品側では違い(`outline-offset` など)だけを上書きする。右上の切替ボタンは、透明なチェックボックスではなくラベルに枠を描くので、別に指定している。
  - `<button>` の既定の見た目(余白・枠線・背景・文字色・カーソル)は `@reset.styl` で打ち消してある。部品側で繰り返さない。
  - `<label>` に `aria-label` を付けるのは ARIA で禁止されているので、読み上げ名はチェックボックスに付けるか、ラベルの中に文字で入れる。
- **モーダル:** `<dialog popover closedby="any">` を、Invoker Commands(`commandfor` / `command`)で開く。未対応のブラウザでは `popovertarget` によりポップオーバーとして開くので、スタイルは `[open]` と `:popover-open` の両方に当てる(`:is()` は寛容なセレクタリストなので1つにまとめられる)。
- **拡大表示の絵(`header.svg`、約3MB):** 背景画像にして、モーダルを開くまで取得させない。`<img loading="lazy">` は、Chrome だと閉じたダイアログの中でもすぐに取得される。
- **アニメーション:** 再描画の要らない `rotate` / `translate` / `opacity` を優先する。
  - 背景の丸の `border-radius`(四角→丸の演出)だけは、ユーザーの意向で残している。

## CSS アート

- `scripts/optimize-css-art.mjs` で軽量化する。今の許容誤差はどちらも 6。
- 最適化済みのファイルを再入力すると画質が落ちるので、スクリプトは止まる。作り直すときは Git 履歴の元データから。
- 出力には必ず `forced-color-adjust:none` が付く。SVG の中身にも必要なため。

## 依存関係(@katabame/stylus)

- Stylus はユーザーがメンテナンスしているフォーク。`package.json` では npm のエイリアス(`"stylus": "npm:@katabame/stylus@^x"`)で入れ、`overrides` の `"stylus": "$stylus"` で Parcel の transformer が持つ本家 Stylus も置き換えている。
- Dependabot はエイリアスの範囲指定を書き換えないので、フォークの更新は手動で行う(`npm install --save-dev stylus@npm:@katabame/stylus@^x.y.z`)。
- Parcel 経由でだけ出る不具合がある。Parcel は描画の前に依存関係の解析(deps-resolver)を行うので、CLI で通っても Parcel で止まることがある。
  - 過去の例: 0.5.0 のパースキャッシュの不具合、0.5.1 のブロックのない `@layer` の不具合。
  - フォークの不具合を見つけたら、kataba.me 側では回避策を入れ、ユーザーに修正用のハンドオフ(再現手順・原因・修正方針・テスト・完了条件)を渡す。
- `for` の行にハッシュを直接書くと(`for k, v in { a: 1 }`)構文エラーになる。本家 Stylus でも同じなので、いったん変数に入れる。
- `.pugrc.cjs` は CommonJS で書く。`.mjs` だと Parcel が実験的な ES モジュール読み込みを使う。

## Cloudflare Pages

- push すると main がデプロイされる。ビルドの成否は `gh api repos/katabame/kataba.me/commits/<sha>/check-runs` の「Cloudflare Pages」で確認できる。
- **Functions は wrangler 3.114 でバンドルされる。** その esbuild は `import … with { type: "json" }` を解釈できないので、JSON は属性なしで `import` する。
- Functions が動くのは `/` だけ(`static/_routes.json`)。ほかのパスは静的ファイルがそのまま返る。
- `_headers` は Functions が生成したレスポンスには付かない。必要なヘッダーは `_middleware.js` で付ける。
- `static/` のファイルはハッシュが付かないので、`_headers` の長期キャッシュ(`immutable`)の対象にしない。
- `ogp.jpg` は他サイトから表示されるので、`Cross-Origin-Resource-Policy` を外している。

## 確認の手順

変更したら、ビルドして **Chrome・Firefox・Ladybird** の3つで確認する。Safari は手元に無いので、必要ならユーザーに頼む。

- 確認用のビルドは `npm run build -- --dist-dir <スクラッチ領域>` で出す。
- `python3 -m http.server <port> --directory <dist>` で配信する。HTML が `/xxx.css` の絶対パスを使うので、サブディレクトリに置くと CSS が読めない。
- 各ブラウザのヘッドレス実行:
  - Chrome: `google-chrome --headless --screenshot=<png> --window-size=W,H --virtual-time-budget=3000 <url>`
    - 強制カラーや印刷などは、CDP(`--remote-debugging-port`)で `Emulation.setEmulatedMedia` / `Page.printToPDF` を使う。
  - Firefox: `firefox --headless --no-remote --profile <空のディレクトリ> --window-size=W,H --screenshot <png> <url>`
    - 動きを止めるには、プロフィールの `user.js` に `user_pref("ui.prefersReducedMotion", 1);` を書く。
  - Ladybird: `ladybird --headless=screenshot --temporary-profile --window-width W --window-height H --screenshot-delay 3 --screenshot-path <png> <url>`
    - 操作が必要なときは、`/opt/ladybird/bin/ladybird-driver --headless --port 9515` を起動し、W3C WebDriver で操作する。
- ヘッドレスでの注意:
  - Chrome はホバーできない端末として動く(`(hover: hover)` に当たらない)。ホバーを確かめるときは `--blink-settings=primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4` を付ける。
  - Firefox はキー入力が届かず、フォーカス枠も描かれない。フォーカスの見た目は Chrome(CDP の `Input.dispatchKeyEvent`)と Ladybird で確かめる。クリックは `--remote-debugging-port` の WebDriver BiDi で操作できる。
- 見た目を変えないつもりの変更は、「視差効果を減らす」設定で動きを止め、本番(https://kataba.me)と手元のビルドのスクリーンショットを画素単位で比べる(`magick compare -metric AE`)。
  - 比べる状態: 通常 / ダーク / テーマ切替オン / 言語切替オン(日本語) / モーダル表示中 / 404 / 印刷
  - CSS のファイル名は、本番では `repo.<hash>.css`、手元では `kataba.me.<hash>.css` になる(Parcel がプロジェクトのフォルダ名を使う。Cloudflare Pages では `repo`)。名前ではなく中身で比べる。
- ヘッドレス Chrome の仮想時間ではトランジションが進まない。途中の値で止まるので、状態を比べるときは注入した CSS で `transition: none` にする。
- curl 向けの表示(`functions/_middleware.js`)は、ビルドの対象外。JSON の import に `with { type: "json" }` を付けたコピーを Node で読み込み、UA を `curl/…` にした `Request` を `onRequest` に渡して確かめる。
  - 端末での見え方は、専用のソケットの tmux(`tmux -u -L <名前> -f /dev/null`)の中で応答を `cat` し、`capture-pane -e -p` で取り込んで確かめる。

## Git

- コミットとプッシュは、ユーザーに頼まれたときだけ行う。main に直接コミットする。
- コミットメッセージは英語で、`Update:` / `Fix:` などの接頭辞を付ける。
