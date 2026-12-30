![eyecatch image](https://user-images.githubusercontent.com/9818101/79817116-a943b380-83bf-11ea-9e7a-6d59ba75f5a6.png "Art by kuropapu")

## Used Technologies
* [Parcel](https://parceljs.org) for build / optimize asset
* [Stylus](https://stylus-lang.com) ([@katabame/stylus](https://github.com/katabame/stylus) fork) for CSS preprocessor
* [Pug](https://pugjs.org) for HTML preprocessor
* [Cloudflare Pages](https://www.cloudflare.com/products/pages) for hosting / edge CDN / Functions (terminal view for `curl kataba.me`)
* [ImageMagick](https://imagemagick.org) for optimize / convert image
* `scripts/optimize-css-art.mjs` for optimize CSS art
* [Smooth shadow generator](https://smoothshadows.com) for calculate layered shadow
* [Mulish](https://github.com/googlefonts/mulish) for font (SIL Open Font License 1.1, see `src/font/Mulish/OFL.txt`)
* [M PLUS Rounded 1c](https://fonts.google.com/specimen/M+PLUS+Rounded+1c) for Japanese font (SIL Open Font License 1.1, see `src/font/M_PLUS_Rounded_1c/OFL.txt`)
* [Font Awesome Free](https://fontawesome.com) for social icons (CC BY 4.0)
* [Can I use...](https://caniuse.com) for browser support check
* Chrome / Firefox / [Ladybird](https://ladybird.org) / Safari for browser testing
* [Zed](https://zed.dev) for code editor
* [PageSpeed Insights](https://pagespeed.web.dev) for measure performance
* Claude / Muse for manage project
* Me for code
* You for visit

## Terminal view
`curl kataba.me` などのコマンドラインのクライアント(curl / Wget / HTTPie / xh / PowerShell)でアクセスすると、
`functions/_middleware.js` がアイコンとリンクを色付きのテキストで返します。
`curl kataba.me/?plain` のように `?plain` を付けると、色(ANSIエスケープ)なしのテキストになります(アイコンの代わりにカタバミのロゴを出します)。

アイコンは、1文字を縦2×横2に分けたブロック文字(▘▞▙ など)を文字色と背景色(24ビットカラー)で塗り、1文字に4ドットを描いています。
1文字に使える色は2色だけなので、4ドットの2色への分け方は、誤差が一番小さくなるものを前もって選んでいます。
24ビットカラーに対応していない端末では色が正しく出ません。また、文字幅が曖昧な文字(East Asian Ambiguous)を全角として扱う設定の端末では、
一部の文字(▀▄▌█)だけが2文字分の幅になり、絵が崩れます。そのときは `?plain` を使ってください。

アイコンのデータ(`src/image/avatar-terminal.json`)は、CSS アートのアバター(`src/image/avatar-art.svg`)を Chrome で描いて 80×40 ドットに縮小し、円形に切り抜いたものです。
アバターの絵を差し替えたら、`node scripts/terminal-icon.mjs` で作り直してください(ImageMagick と Google Chrome が必要です)。

## CSS art
`src/image/avatar-art.svg`(アバター)と `src/image/header.svg`(拡大表示)は、1px高の `linear-gradient` を縦に並べたCSSアートです。
どちらもSVGの `foreignObject` に入れて背景画像として読み込んでいます(ハッシュ付きのファイル名で長期キャッシュされる)。
拡大表示のほう(約3MB)はモーダルの背景なので、モーダルを開くまで取得されません。
元データは写真由来のノイズで巨大になりがちなので、`scripts/optimize-css-art.mjs` で軽量化しています
(各行の色を、許容誤差つきの折れ線で近似。`linear-gradient` が停止点の間を補間します)。

```sh
npm run optimize:art -- header.orig.svg src/image/header.svg --tolerance=6
npm run optimize:art -- avatar.orig.svg src/image/avatar-art.svg --tolerance=6
```

`*.orig.svg` は、Git履歴にある元データ(高精度版)の div を、現在のファイルと同じSVGで包んだものです。
現在の許容誤差はどちらも 6 です(既定は 4)。8 以上にすると肌に横すじが出始めます。

最適化済みのファイルを再入力すると補間が失われて画質が落ちるため、スクリプトは止まります。
Git履歴にある元データ(高精度版)から作り直してください。

## Deploy files
`static/` の中身(`_headers`、`_routes.json`、`robots.txt`、`favicon.ico`、`ogp.jpg`)は、ビルド時に `dist/` 直下へコピーされます。
ハッシュが付かないので、`_headers` の長期キャッシュ(`immutable`)の対象にしないでください。
`npm run build` は `dist/` を空にしてからビルドします(`npm run build -- --dist-dir <dir>` で出力先を変えられます)。

404 ページは `src/404.pug` から `dist/404.html` としてビルドされ、トップページと同じCSSを使います。
`404.html` が無いと、Cloudflare Pages は存在しないURLにもトップページを 200 で返す(SPA扱い)ので、消さないでください。

SNSリンクは `src/links.json` にあり、トップページ(`.pugrc.cjs` 経由)と curl 向けの表示(`functions/_middleware.js`)の両方で使います。

## License
- Code: [MIT License](LICENCE)
- Illustration (art by kuropapu) and every file derived from it are **not** covered by the MIT License.
  All rights belong to the artist. Do not reuse, modify or redistribute them without permission.
  - `src/image/avatar-art.svg`, `src/image/header.svg`(CSS art)
  - `src/image/avatar.png`, `src/image/apple-touch-icon.png`, `static/favicon.ico`, `static/ogp.jpg`
  - `src/image/avatar-terminal.json`(terminal icon data)
- Font: Mulish — SIL Open Font License 1.1 (`src/font/Mulish/OFL.txt`)
- Font: M PLUS Rounded 1c — SIL Open Font License 1.1 (`src/font/M_PLUS_Rounded_1c/OFL.txt`)
- Icons: Font Awesome Free — CC BY 4.0

コードは MIT ライセンスです。イラスト(kuropapu さん作)と、それをもとに作った画像・CSSアート・curl 向けのアイコンのデータは MIT の対象外で、権利は作者に帰属します。
