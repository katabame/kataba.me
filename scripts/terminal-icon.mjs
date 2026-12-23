#!/usr/bin/env node
// curl 向けの表示(functions/_middleware.js)に描くアイコンのデータを作る。
// src/image/avatar.png(ファビコンと同じ絵)を 40×40 ドットに縮小し、円形に切り抜いて
// src/image/avatar-terminal.json に書き出す。
//
//   node scripts/terminal-icon.mjs      (ImageMagick 7 の magick コマンドが必要)
//
// 出力の pixels は1行(横40ドット)ごとの文字列で、1ドットを rrggbb(16進6文字)で表す。透明なドットは ------。
// 生成物なので手で編集しない。avatar.png を差し替えたら作り直す。
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// 端末では「▀」1文字で縦2ドットを描くので、40ドットは幅40文字×高さ20行になる
const SIZE = 40;
const src = fileURLToPath(new URL("../src/image/avatar.png", import.meta.url));
const out = fileURLToPath(new URL("../src/image/avatar-terminal.json", import.meta.url));

// 縮小した画像を、1ドット4バイト(RGBA)の生データで受け取る
const rgba = execFileSync("magick", [src, "-resize", `${SIZE}x${SIZE}`, "-depth", "8", "rgba:-"]);
if (rgba.length !== SIZE * SIZE * 4) {
	console.error(`${SIZE}×${SIZE} になりませんでした。元の画像が正方形か確かめてください`);
	process.exit(1);
}

// ドットの中心が円の内側にあるものだけを描く。端末では半透明を表せないので、縁はぼかさない
// (元の画像に透明な部分があれば、不透明度が半分未満のドットも透明にする)
const r = SIZE / 2;
const pixels = [];
for (let y = 0; y < SIZE; y++) {
	let row = "";
	for (let x = 0; x < SIZE; x++) {
		const i = (y * SIZE + x) * 4;
		const inside = (x + 0.5 - r) ** 2 + (y + 0.5 - r) ** 2 <= r ** 2;
		row += inside && rgba[i + 3] >= 128 ? rgba.subarray(i, i + 3).toString("hex") : "------";
	}
	pixels.push(row);
}

writeFileSync(out, JSON.stringify({ size: SIZE, pixels }, null, "\t") + "\n");
console.log(`${out} を書き出しました`);
