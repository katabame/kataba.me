// SNSリンクはトップページ(src/index.pug)と共有する
import LINKS from "../src/links.json";
// アイコン(avatar.png を 40×40 ドットに縮小し、円形に切り抜いたもの)。scripts/terminal-icon.mjs で作る
import ICON from "../src/image/avatar-terminal.json";

const E = "\x1b[";
const paint = (code, text) => `${E}${code}m${text}${E}0m`;
// OSC 8 のハイパーリンク。対応するターミナルでは text がクリックで url に飛ぶリンクになる
// (未対応のターミナルでは、たいてい text だけが表示される)
const hyperlink = (url, text) => `\x1b]8;;${url}\x1b\\${text}\x1b]8;;\x1b\\`;

// アイコンを、行ごとの { text: 出力する文字列, width: 表示上の幅 } の配列にする。
// 「▀」の上半分を文字色、下半分を背景色(24ビットカラー)で塗り、1文字で縦2ドットを描く。
// 下のドットだけに色があるときは「▄」を文字色で描き、透明なドットは端末の背景色のまま残す
function drawIcon({ pixels }) {
	// 色は SGR の「2;r;g;b」の形で持つ(透明は null)
	const dots = pixels.map((row) =>
		row.match(/.{6}/g).map((hex) => (hex === "------" ? null : "2;" + hex.match(/../g).map((c) => parseInt(c, 16)).join(";"))),
	);
	const rows = [];
	for (let y = 0; y < dots.length; y += 2) {
		const top = dots[y];
		const bottom = dots[y + 1] ?? [];
		let text = "";
		let end = 0; // 最後に色があるセルまでの text の長さ(行末の透明なセルは出さない)
		let width = 0;
		let fg = null; // 今の文字色と背景色(null は端末の既定)
		let bg = null;
		for (let x = 0; x < top.length; x++) {
			const t = top[x];
			const b = bottom[x] ?? null;
			// 透明なセルは空白なので、文字色は今のまま変えない
			const [char, nextFg, nextBg] = t ? ["▀", t, b] : b ? ["▄", b, null] : [" ", fg, null];
			// 前のセルと色が同じなら、エスケープシーケンスを出し直さない
			const codes = [];
			if (nextFg !== fg) codes.push(`38;${nextFg}`);
			if (nextBg !== bg) codes.push(nextBg ? `48;${nextBg}` : "49");
			fg = nextFg;
			bg = nextBg;
			text += (codes.length ? `${E}${codes.join(";")}m` : "") + char;
			if (t || b) {
				end = text.length;
				width = x + 1;
			}
		}
		rows.push({ text: text.slice(0, end) + `${E}0m`, width });
	}
	return rows;
}

// カタバミ(ハート形の3枚葉)のロゴ。?plain ではアイコンを描けないので、代わりにこれを出す。
// 「\」は JS 文字列用に「\\」と書いています
const LOGO = [
	"         .-.   .-.",
	"        (   '-'   )",
	"         \\       /",
	"   .--.   \\     /   .--.",
	"  (    `-. \\   / ,-'    )",
	"   >      > \\ / <      <",
	"  (    ,-'   V   `-.    )",
	"   `--'      |      `--'",
	"             |",
];

// 左側に置く絵。rows は行ごとの { text, width }、width は右側の情報との間をそろえる幅。
// 色付きではアイコンを描き、右側の情報を縦の中央に置く。?plain ではロゴを出し、上にそろえる
const ICON_ART = { rows: drawIcon(ICON), width: ICON.size, center: true };
const LOGO_ART = {
	rows: LOGO.map((line) => ({ text: line, width: line.length })),
	width: Math.max(...LOGO.map((line) => line.length)) + 2,
	center: false,
};

function render(plain) {
	const labelWidth = Math.max(...LINKS.map(({ name }) => name.length));
	const colorBar =
		[40, 41, 42, 43, 44, 45, 46, 47].map((n) => `${E}${n}m  `).join("") + `${E}0m`;

	const info = [
		paint("1;32", "kataba.me"),
		"-".repeat("kataba.me".length),
		// 色付きではハンドル名だけをリンクにして出す。?plain はリンクにできないので URL をそのまま出す
		...LINKS.map(({ name, handle, url }) =>
			`${paint("1;32", name.padEnd(labelWidth))} ${plain ? url : hyperlink(url, paint("4", handle))}`,
		),
		// カラーバーは色が無いと空白になるだけなので、?plain では出さない
		...(plain ? [] : ["", colorBar]),
	];

	const art = plain ? LOGO_ART : ICON_ART;
	// 右側の情報を置き始める行
	const start = art.center ? Math.max(0, Math.floor((art.rows.length - info.length) / 2)) : 0;
	const rows = Math.max(art.rows.length, start + info.length);
	const lines = [];
	for (let i = 0; i < rows; i++) {
		const { text, width } = art.rows[i] ?? { text: "", width: 0 };
		const right = info[i - start] ?? "";
		// 右側が空の行は絵を桁揃えしない(行末に空白を残さない)
		lines.push(right ? `${text}${" ".repeat(art.width - width)}   ${right}` : text);
	}

	const text = "\n" + lines.join("\n") + "\n\n";
	// ?plain のときはANSIエスケープを除去
	return plain ? text.replace(/\x1b\[[0-9;]*m/g, "") : text;
}

export async function onRequest(context) {
	const { request } = context;
	const url = new URL(request.url);
	const ua = request.headers.get("User-Agent") || "";
	// PowerShell の Invoke-WebRequest は「Mozilla/5.0 (...) PowerShell/7.x」(5.1は WindowsPowerShell/5.1)を名乗る
	const isCli = /^(curl|Wget|HTTPie|xh)\b/i.test(ua) || /PowerShell\//.test(ua);

	if (isCli && url.pathname === "/") {
		return new Response(render(url.searchParams.has("plain")), {
			headers: {
				"Content-Type": "text/plain; charset=utf-8",
				"Vary": "User-Agent",
				// Functionsが生成したレスポンスには _headers が適用されないので、ここで付ける
				"Cache-Control": "public, max-age=0, must-revalidate",
				"X-Content-Type-Options": "nosniff",
				"Referrer-Policy": "strict-origin-when-cross-origin",
			},
		});
	}

	// 同じURLでもUAによって中身が変わる(curl向け/ブラウザ向け)ので、キャッシュを分ける
	const res = await context.next();
	const out = new Response(res.body, res);
	out.headers.append("Vary", "User-Agent");
	return out;
}
