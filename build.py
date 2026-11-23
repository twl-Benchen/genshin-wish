# 產生 GitHub Pages 用的單檔網頁
# - index.html：page.html + engine.js (期望抽數計算)
# - artifact.html：artifact-page.html + artifact-engine.js + enka-data.js (聖遺物重塑計算與角色展示)，共用樣式從 page.html 的 SHARED 區塊帶入
# - en/、ja/、ko/：同樣兩頁的英文、日文、韓文版，由 i18n/ 裡的對照表在建置時把繁中文字換掉 (繁中是預設，原始檔只寫繁中)
# page.html 同時是 Claude Artifact 的原始檔，所以本身不含 <!doctype>/<head>/<body>，由這裡補上
import json
import re
import sys
from pathlib import Path

here = Path(__file__).parent
sys.path.insert(0, str(here))
from i18n import LANGS, META, TABLE  # noqa: E402

# text-size-adjust：手機切成電腦版顯示時，Chrome 會自動放大長段落的字 (font boosting)，造成說明文字特別大，這裡關掉
RESET = """<style>
:root { color-scheme: light; -webkit-text-size-adjust: 100%; text-size-adjust: 100%;padding-top: env(safe-area-inset-top, 0px); padding-bottom: env(safe-area-inset-bottom, 0px); }
body { margin: 0; font-size: 14px; font-family: system-ui, sans-serif; }
img { max-width: 100%; }
[hidden] { display: none !important; }
</style>"""


# 內容安全政策：只允許自己網站、Google Fonts、Enka 圖片與自己的 Worker，萬一有內容被注入，也載不到外部腳本、送不出資料
CSP = ('<meta http-equiv="Content-Security-Policy" content="'
       "default-src 'self'; "
       "script-src 'self' 'unsafe-inline'; "
       "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
       "font-src 'self' https://fonts.gstatic.com data:; "
       "img-src 'self' data: blob: https://enka.network https://enka-proxy.twl-benchen.workers.dev; "
       "connect-src https://enka-proxy.twl-benchen.workers.dev; "
       "object-src 'none'; base-uri 'none'\">")

BASE = "https://twl-benchen.github.io/genshin-wish/"
ALL = ["zh"] + LANGS  # zh 放在網站根目錄，其他語言放在同名資料夾


def href(frm: str, to: str, file: str) -> str:
    # 從 frm 語言的頁面連到 to 語言的同一頁 (file 是 "" 或 "artifact.html")
    up = "" if frm == "zh" else "../"
    folder = "" if to == "zh" else to + "/"
    return (up + folder + file) or "./"


def alternates(file: str) -> str:
    out = [f'<link rel="alternate" hreflang="{META[lg]["hreflang"]}" href="{BASE}{"" if lg == "zh" else lg + "/"}{file}">' for lg in ALL]
    out.append(f'<link rel="alternate" hreflang="x-default" href="{BASE}{file}">')
    return "\n".join(out)


def switcher(lang: str, file: str) -> str:
    # 左上標題列右邊的語言選單：<details> 摺疊，點開列出四種語言；切換時保留網址的 #rules、#uid-… 這類 hash
    links = "".join(
        f'<a href="{href(lang, lg, file)}" hreflang="{META[lg]["hreflang"]}" lang="{META[lg]["hreflang"]}"'
        + (' aria-current="true"' if lg == lang else "") + f'>{META[lg]["name"]}</a>'
        for lg in ALL)
    return (f'<details class="lang-switch"><summary aria-label="{META[lang]["langLabel"]}"><svg viewBox="0 0 16 16" aria-hidden="true">'
            '<circle cx="8" cy="8" r="6.4" fill="none" stroke="currentColor" stroke-width="1.3"/>'
            '<path d="M1.8 8h12.4M8 1.6c-3.2 3.6-3.2 9.2 0 12.8M8 1.6c3.2 3.6 3.2 9.2 0 12.8" fill="none" stroke="currentColor" stroke-width="1.1"/></svg>'
            f'<span>{META[lang]["short"]}</span></summary><div class="lang-menu">{links}</div></details>'
            "<script>document.querySelectorAll('.lang-switch a').forEach(a => a.addEventListener('click', () => { a.href = a.getAttribute('href') + location.hash; }));"
            "document.addEventListener('click', e => { const d = document.querySelector('.lang-switch'); if (d && d.open && !d.contains(e.target)) d.open = false; });</script>")


def wrap(page: str, lang: str, file: str) -> str:
    # <title>、字型連結與 <style> 放進 <head>，其餘放進 <body>
    cut = page.index("</style>") + len("</style>")
    head, body = page[:cut], page[cut:]
    return f"""<!doctype html>
<html lang="{META[lang]["hreflang"]}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
{CSP}
{RESET}
{alternates(file)}
{head.strip()}
</head>
<body>
{body.strip()}
</body>
</html>
"""


def read(name: str) -> str:
    return (here / name).read_text(encoding="utf-8")


# ---- 翻譯 ----
HAN = re.compile(r"[㐀-鿿豈-﫿]")


def strip_comments(s: str) -> str:
    # 只給檢查用：去掉 /* */、<!-- -->、前面是空白的 // 註解，剩下的中文就是還沒翻到的介面文字
    s = re.sub(r"/\*.*?\*/", "", s, flags=re.S)
    s = re.sub(r"<!--.*?-->", "", s, flags=re.S)
    return re.sub(r"(^|\s)//[^\n]*", r"\1", s)


# 這些程式碼裡的繁中是資料不是介面文字，不能翻 (祈願紀錄 API 用 lang=zh-tw 回傳的常駐名稱)
KEEP = ("STANDARD_5 = [", "STANDARD_5_WEAPONS = [")


# 專有名詞保留原文：影片作者與影片標題
IGNORE = ("一棵平衡樹", "原神武器池重大概率漏洞，5.0 後最優抽卡策略解析")


def leftovers(s: str) -> list:
    for w in IGNORE:
        s = s.replace(w, "")
    out = []
    for line in strip_comments(s).splitlines():
        if HAN.search(line) and not any(k in line for k in KEEP):
            out.append(line.strip())
    return out


def translate(text: str, lang: str, used: set) -> str:
    table = {zh: tr[lang] for zh, tr in TABLE.items()}
    if not table:
        return text
    keys = sorted(table, key=len, reverse=True)
    pat = re.compile("|".join(map(re.escape, keys)))

    def sub(m):
        used.add(m.group(0))
        return table[m.group(0)]
    return pat.sub(sub, text)


def lang_chars(lang: str) -> str:
    # 分享圖要先載入會用到的字 (Google Fonts 的中日韓字型分段載入)，直接用這個語言全部譯文裡出現的字
    text = "".join(tr[lang] for tr in TABLE.values())
    for w in IGNORE:
        text = text.replace(w, "")
    cs = sorted({c for c in text if ord(c) > 127})
    return "".join(cs).replace("\\", "").replace("'", "")


def localize(page: str, lang: str, file: str, used: set) -> str:
    m = META[lang]
    out = translate(page, lang, used)
    # 字型與數字格式
    for a, b in m["raw"]:
        out = out.replace(a, b)
    # 網址與 QR code 換成這個語言的頁面
    qr = json.loads(read("i18n/qr.json"))["%s/%s" % (lang, "artifact" if file else "index")]
    out = out.replace(f"const SITE = '{BASE}{file}';", f"const SITE = '{BASE}{lang}/{file}';")
    out = out.replace(f">twl-benchen.github.io/genshin-wish{'/' + file if file else ''}<", f">twl-benchen.github.io/genshin-wish/{lang}{'/' + file if file else ''}<")
    out = re.sub(r"const SITE_QR = \[.*?\];", lambda _: "const SITE_QR = " + json.dumps(qr).replace('"', "'").replace(" ", "") + ";", out, count=1)
    # 分享圖預先載入字型用的取樣文字
    sample = lang_chars(lang) + "0123456789+−%"
    out = re.sub(r"const sample = '[^']*'", lambda _: f"const sample = '{sample}'", out)
    out = re.sub(r"document\.fonts\.load\(f, '[^']*'\)", lambda _: f"document.fonts.load(f, '{sample}')", out)
    return out


def check(out: str, lang: str, name: str):
    bad = leftovers(out)
    if bad:
        print(f"[{lang}/{name}] 還有 {len(bad)} 行沒翻：")
        for b in bad[:400]:
            print("   ", b[:220])
        return False
    return True


def enka_for(lang: str) -> str:
    # enka-data.js 換成這個語言的角色名、套裝名與 loc，拿掉其他語言
    src = read("enka-data.js")
    a = src.index("const data = ") + len("const data = ")
    b = src.index(";\n  if (typeof module")
    d = json.loads(src[a:b])
    i18n = d.pop("i18n", {})
    if lang != "zh":
        L = i18n[lang]
        for k, c in d["chars"].items():
            c["n"] = L["n"].get(k) or c["n"]
        d["sets"] = {k: v or d["sets"].get(k, "") for k, v in L["sets"].items()}
        d["loc"] = L["loc"]
    return src[:a] + json.dumps(d, ensure_ascii=False, separators=(",", ":")) + src[b:]


def name_map(lang: str) -> str:
    # 祈願紀錄的物品名稱 (繁中) → 這個語言的名稱
    if lang == "zh":
        return "{}"
    src = read("enka-data.js")
    d = json.loads(src[src.index("const data = ") + 13:src.index(";\n  if (typeof module")])
    zh, L = d["loc"], d["i18n"][lang]["loc"]
    m = {zh[k]: L[k] for k in zh if k.isdigit() and L.get(k) and zh[k] != L[k]}
    return json.dumps(m, ensure_ascii=False, separators=(",", ":"))


# 期望抽數計算
page = read("page.html")
assert "/*ENGINE*/" in page, "page.html 裡找不到 /*ENGINE*/ 佔位符"
a, b = page.index("/*SHARED-START*/"), page.index("/*SHARED-END*/")
shared = page[a + len("/*SHARED-START*/"):b].strip()
seg = read("seg-slide.js")  # 兩頁共用的分段按鈕滑動動畫
assert "/*SEG-SLIDE*/" in page, "page.html 裡找不到 /*SEG-SLIDE*/ 佔位符"
gacha = page.replace("/*ENGINE*/", read("engine.js")).replace("/*SEG-SLIDE*/", seg)

# 聖遺物重塑計算
art = read("artifact-page.html")
assert all(k in art for k in ("/*ENGINE*/", "/*SHARED*/", "/*ENKA-DATA*/", "/*SEG-SLIDE*/")), "artifact-page.html 缺少佔位符"
art = art.replace("/*SHARED*/", shared).replace("/*ENGINE*/", read("artifact-engine.js")).replace("/*SEG-SLIDE*/", seg)

ok = True
used: set = set()
for lang in ALL:
    folder = here if lang == "zh" else here / lang
    folder.mkdir(exist_ok=True)
    for src, file, out_name in ((gacha, "", "index.html"), (art, "artifact.html", "artifact.html")):
        out = src if lang == "zh" else localize(src, lang, file, used)
        if lang in ("en", "ko"):  # 日文譯文本身有漢字，用英文、韓文檢查有沒有漏翻就夠了 (每條都有四種語言)
            ok = check(out, lang, out_name) and ok
        out = out.replace("<!--LANG-SWITCH-->", switcher(lang, file))
        out = out.replace("/*NAME-MAP*/{}", name_map(lang))
        out = out.replace("/*ENKA-DATA*/", enka_for(lang))
        (folder / out_name).write_text(wrap(out, lang, file), encoding="utf-8")

unused = [k for k in TABLE if k not in used]
if unused:
    print(f"對照表有 {len(unused)} 條沒用到 (原文改過了？)：")
    for k in unused:
        print("   ", k[:160])
print("built index.html, artifact.html, " + ", ".join(f"{lg}/" for lg in LANGS) + ("" if ok else "  (有沒翻到的文字)"))
if not ok:
    sys.exit(1)
