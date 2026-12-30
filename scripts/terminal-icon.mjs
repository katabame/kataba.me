#!/usr/bin/env node
// curl 向けの表示(functions/_middleware.js)に描くアイコンのデータを作る。
// CSS アートのアバター(src/image/avatar-art.svg)を描いて縮小し、円形に切り抜いて
// src/image/avatar-terminal.json に書き出す。
//
//   node scripts/terminal-icon.mjs      (ImageMagick 7 と Google Chrome が必要。Chrome は環境変数 CHROME でも指定できる)
//
// 端末では、1文字を縦2×横2に分けた文字(▘▝▀▖▌▞▛▗▚▐▜▄▙▟█)で、1文字に4ドットを描く。
// 1文字に使える色は文字色と背景色の2色だけなので、4ドットの2色への分け方はここで決めておく。
// 出力の cells は行ごとのセルの配列で、各セルは [文字, 文字色, 背景色](色は rrggbb、null は端末の既定)。
// 生成物なので手で編集しない。アバターの絵を差し替えたら作り直す。
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

// 幅40文字×高さ20行。端末の1文字は縦横がおよそ 1:2 なので、これでほぼ正方形になる
const COLS = 40;
const ROWS = 20;
// ドットの数。1ドットは縦長(1文字の 1/2 × 1/2)なので、正方形の絵を 80×40 に縮める
const W = COLS * 2;
const H = ROWS * 2;
const src = fileURLToPath(new URL("../src/image/avatar-art.svg", import.meta.url));
const out = fileURLToPath(new URL("../src/image/avatar-terminal.json", import.meta.url));

// CSS アートは SVG の foreignObject の中身なので、ImageMagick では描けない。Chrome で 400px の PNG にする
const work = mkdtempSync(join(tmpdir(), "terminal-icon-"));
let rgb;
try {
	const html = join(work, "avatar.html");
	const png = join(work, "avatar.png");
	writeFileSync(html, `<!doctype html><style>body{margin:0}img{display:block;width:400px;height:400px}</style><img src="${pathToFileURL(src).href}">`);
	execFileSync(process.env.CHROME || "google-chrome", [
		"--headless", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files",
		`--screenshot=${png}`, "--window-size=400,400", "--virtual-time-budget=3000", pathToFileURL(html).href,
	], { stdio: "ignore" });
	rgb = execFileSync("magick", [png, "-alpha", "off", "-resize", `${W}x${H}!`, "-depth", "8", "rgb:-"]);
} finally {
	rmSync(work, { recursive: true, force: true });
}
if (rgb.length !== W * H * 3) {
	console.error("画像を読み取れませんでした");
	process.exit(1);
}

// ドットの中心が円の内側にあるものだけを描く。端末では半透明を表せないので、縁はぼかさない
const inside = (x, y) => ((x + 0.5) / W - 0.5) ** 2 + ((y + 0.5) / H - 0.5) ** 2 <= 0.25;
const dot = (x, y) => (inside(x, y) ? [...rgb.subarray((y * W + x) * 3, (y * W + x) * 3 + 3)] : null);

// 文字の表。添字は、塗る部分のビット(左上 1、右上 2、左下 4、右下 8)
const QUAD = " ▘▝▀▖▌▞▛▗▚▐▜▄▙▟█";
const hex = (c) => c.map((v) => v.toString(16).padStart(2, "0")).join("");
const mean = (cs) => [0, 1, 2].map((i) => Math.round(cs.reduce((s, c) => s + c[i], 0) / cs.length));
const error = (cs, m) => cs.reduce((s, c) => s + (c[0] - m[0]) ** 2 + (c[1] - m[1]) ** 2 + (c[2] - m[2]) ** 2, 0);

function cell(cx, cy) {
	const q = [dot(cx * 2, cy * 2), dot(cx * 2 + 1, cy * 2), dot(cx * 2, cy * 2 + 1), dot(cx * 2 + 1, cy * 2 + 1)];
	const colored = [0, 1, 2, 3].filter((i) => q[i]);
	if (!colored.length) return [" ", null, null];
	// 透明なドットを含むセル(円の縁)は、色のあるドットを1色にまとめ、残りを端末の背景色にする
	if (colored.length < 4) {
		const mask = colored.reduce((m, i) => m | (1 << i), 0);
		return [QUAD[mask], hex(mean(colored.map((i) => q[i]))), null];
	}
	// 4ドットとも色があるときは、2色への分け方を全部試し、誤差が一番小さいものを選ぶ
	let best;
	for (let mask = 1; mask < 16; mask++) {
		const fg = q.filter((_, i) => mask & (1 << i));
		const bg = q.filter((_, i) => !(mask & (1 << i)));
		const mf = mean(fg);
		const mb = bg.length ? mean(bg) : null;
		const e = error(fg, mf) + (bg.length ? error(bg, mb) : 0);
		if (!best || e < best.e) best = { e, cell: [QUAD[mask], hex(mf), mb && hex(mb)] };
	}
	return best.cell;
}

const cells = [];
for (let cy = 0; cy < ROWS; cy++) {
	const row = [];
	for (let cx = 0; cx < COLS; cx++) row.push(cell(cx, cy));
	cells.push(row);
}
// 1行を1行に書く(セルごとに改行すると、800行を超えて読みにくい)
const body = cells.map((row) => `\t\t${JSON.stringify(row)}`).join(",\n");
writeFileSync(out, `{\n\t"cols": ${COLS},\n\t"cells": [\n${body}\n\t]\n}\n`);
console.log(`${out} を書き出しました`);
