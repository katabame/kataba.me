#!/bin/sh
# 配信用のフォント(woff2)を、元の TTF から必要な文字だけ抜き出して作る。
# index.pug の日本語を書き換えたら実行する(入っていない漢字は、閲覧環境のフォントで表示される)。
#
#   pip install 'fonttools[woff]' のあと: sh scripts/subset-fonts.sh
set -eu
cd "$(dirname "$0")/../src"

# 英数字など。範囲は font/Mulish/_apply.styl の unicode-range と同じ
pyftsubset font/Mulish/Mulish-VariableFont_wght.ttf --flavor=woff2 --output-file=font/Mulish/latin.woff2 \
	--unicodes=U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+2074,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD

# 日本語。かなと句読点は全部、漢字は index.pug にあるものだけ(全部入りだと1ウェイトで3MBを超える)
for weight in Regular Bold; do
	pyftsubset "font/M_PLUS_Rounded_1c/MPLUSRounded1c-$weight.ttf" --flavor=woff2 \
		--output-file="font/M_PLUS_Rounded_1c/japanese-$weight.woff2" \
		--text-file=index.pug --unicodes=U+3000-30FF
done
