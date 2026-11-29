// Parcel(@parcel/transformer-pug)が Pug に渡す設定。
// SNSリンクは functions/_middleware.js(curl 向けの表示)と共有するので、src/links.json から読み込む。
//   id: アイコン名(src/_pug/icons.pug) / name: curl 向けの表示名 / label: 読み上げ名 / url
// (.mjs だと Parcel が実験的な ES モジュール読み込みを使うので、CommonJS で書く)
module.exports = {
	locals: { links: require("./src/links.json") },
};
