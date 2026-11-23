# 多語系對照表：build.py 建置 en/、ja/、ko/ 時，把原始檔裡的繁中片段換成這裡的譯文
# - 每一條是 (繁中原文, 英文, 日文, 韓文)。原文要跟 page.html / artifact-page.html (含內嵌的 engine) 裡的字串一字不差，
#   可以包含程式碼片段 (例如 '第 ' + r.n + ' 隻')，這樣語序不同的語言也能整句改寫。
# - 一次掃過原文，長的原文優先比對，譯文不會再被翻第二次。
# - 遊戲用詞照各語言官方遊戲內的叫法 (見 HANDOFF.md 的「多語系」)，不要直翻繁中。
from . import common, gacha, artifact

LANGS = ["en", "ja", "ko"]

_SERIF_TC = '"Noto Serif TC", "Songti TC", "PMingLiU", serif'
_SANS_TC = '"Noto Sans TC", "PingFang TC", "Microsoft JhengHei", system-ui, sans-serif'
_FONT_TC = "family=Noto+Serif+TC:wght@600;800&family=Noto+Sans+TC:wght@400;500;700"


def _raw(serif, sans, font, sans1, locale):
    return [
        (_FONT_TC, font),
        (_SERIF_TC, serif),
        (_SANS_TC, sans),
        ("'Noto Sans TC'", sans1),
        ("toLocaleString('zh-TW')", f"toLocaleString('{locale}')"),
    ]


META = {
    "zh": {"hreflang": "zh-Hant", "name": "繁體中文", "short": "繁中", "langLabel": "語言"},
    "en": {"hreflang": "en", "name": "English", "short": "EN", "langLabel": "Language",
           "raw": _raw('"Noto Serif", "Noto Serif TC", Georgia, serif', '"Noto Sans", "Noto Sans TC", system-ui, sans-serif',
                       "family=Noto+Serif:wght@600;800&family=Noto+Sans:wght@400;500;700", "'Noto Sans'", "en-US")},
    "ja": {"hreflang": "ja", "name": "日本語", "short": "日本語", "langLabel": "言語",
           "raw": _raw('"Noto Serif JP", "Hiragino Mincho ProN", "Yu Mincho", serif', '"Noto Sans JP", "Hiragino Sans", "Yu Gothic", "Meiryo", system-ui, sans-serif',
                       "family=Noto+Serif+JP:wght@600;800&family=Noto+Sans+JP:wght@400;500;700", "'Noto Sans JP'", "ja-JP")},
    "ko": {"hreflang": "ko", "name": "한국어", "short": "한국어", "langLabel": "언어",
           "raw": _raw('"Noto Serif KR", "AppleMyungjo", "Batang", serif', '"Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", system-ui, sans-serif',
                       "family=Noto+Serif+KR:wght@600;800&family=Noto+Sans+KR:wght@400;500;700", "'Noto Sans KR'", "ko-KR")},
}

TABLE = {}
for _mod in (common, gacha, artifact):
    for _row in _mod.T:
        assert len(_row) == 4 and all(_row), f"{_mod.__name__}: 每條要有繁中、英、日、韓四欄：{_row[:1]}"
        _zh, _en, _ja, _ko = _row
        _new = {"en": _en, "ja": _ja, "ko": _ko}
        if _zh in TABLE and TABLE[_zh] != _new:
            raise ValueError(f"同一句原文有兩種譯文：{_zh}")
        TABLE[_zh] = _new
