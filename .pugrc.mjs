// Parcel(@parcel/transformer-pug)が Pug に渡す設定。
// SNSリンクは functions/_middleware.js(curl 向けの表示)と共有するので、src/links.json から読み込む。
//   id: アイコン名(src/_pug/icons.pug) / name: curl 向けの表示名 / label: 読み上げ名 / url
import links from "./src/links.json" with { type: "json" };

export default {
	locals: { links },
};
