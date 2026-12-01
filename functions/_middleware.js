// SNSリンクはトップページ(src/index.pug)と共有する
import LINKS from "../src/links.json";

const E = "\x1b[";
const paint = (code, text) => `${E}${code}m${text}${E}0m`;
// OSC 8 のハイパーリンク。対応するターミナルでは text がクリックで url に飛ぶリンクになる
// (未対応のターミナルでは、たいてい text だけが表示される)
const hyperlink = (url, text) => `\x1b]8;;${url}\x1b\\${text}\x1b]8;;\x1b\\`;

// カタバミ(ハート形の3枚葉)のロゴ。「\」は JS 文字列用に「\\」と書いています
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
const LOGO_WIDTH = Math.max(...LOGO.map((line) => line.length)) + 2;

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

	const rows = Math.max(LOGO.length, info.length);
	const lines = [];
	for (let i = 0; i < rows; i++) {
		const logo = LOGO[i] ?? "";
		const right = info[i] ?? "";
		// 右側が空の行はロゴを桁揃えしない(行末に空白を残さない)
		lines.push(right ? `${paint("1;32", logo.padEnd(LOGO_WIDTH))}   ${right}` : paint("1;32", logo));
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
