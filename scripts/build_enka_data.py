# 從 Enka.Network 官方 API-docs 的 store/gi 產生 enka-data.js (角色、技能圖示、繁中名稱、五星副詞條 ID 對照，另附英日韓名稱給多語系網頁)
# 用法：
#   git clone --depth 1 https://github.com/EnkaNetwork/API-docs /tmp/enka-docs
#   python3 scripts/build_enka_data.py /tmp/enka-docs
# 遊戲改版有新角色時重跑一次，再執行 python3 build.py
import json
import sys
from pathlib import Path

src = Path(sys.argv[1] if len(sys.argv) > 1 else "/tmp/enka-docs") / "store" / "gi"
out = Path(__file__).resolve().parent.parent / "enka-data.js"

avatars = json.loads((src / "avatars.json").read_text(encoding="utf-8"))
locs = json.loads((src / "locs.json").read_text(encoding="utf-8"))
loc = locs["zh-tw"]
# 其他語言的網頁 (build.py 產生 en/、ja/、ko/) 用的名稱：角色名、套裝名、整份 loc，建置時換掉繁中
LANGS = ["en", "ja", "ko"]
affixes = json.loads((src / "affixes.json").read_text(encoding="utf-8"))
relics = json.loads((src / "relics.json").read_text(encoding="utf-8"))


def base(path, prefix):
    # "/ui/UI_AvatarIcon_Side_Xiao.png" → "Xiao"
    name = path.rsplit("/", 1)[-1].removesuffix(".png")
    return name.removeprefix(prefix)


chars = {}
for key, a in avatars.items():
    if "NameTextMapHash" not in a or not a.get("SideIconName"):
        continue
    order = a.get("SkillOrder", [])
    chars[key] = {
        "n": loc.get(str(a["NameTextMapHash"]), ""),
        "e": a.get("Element", "None"),
        "q": 5 if a.get("QualityType", "").startswith("QUALITY_ORANGE") else 4,
        "i": base(a["SideIconName"], "UI_AvatarIcon_Side_"),
        "s": order,
        "k": [base(a["Skills"].get(str(s), ""), "") for s in order],
        "p": [a.get("ProudMap", {}).get(str(s)) for s in order],
        "c": {cid: base(c.get("SideIcon", ""), "UI_AvatarIcon_Side_") for cid, c in (a.get("Costumes") or {}).items()},
    }

# 五星副詞條：ID → [PropType, 第幾檔 1..4, 數值]，給測試核對 ID 解碼用
affix5 = {k: [v["PropType"], v["Position"], v["Value"]] for k, v in affixes.items() if k.startswith("501")}

# 聖遺物套裝：套裝 ID → 繁中名稱。API 回應的聖遺物圖示名 UI_RelicIcon_{套裝ID}_{部位} 帶有套裝 ID
sets = {sid: loc.get(str(v.get("Name")), "") for sid, v in relics.get("Sets", {}).items()}

i18n = {}
for lg in LANGS:
    L = locs[lg]
    i18n[lg] = {
        "n": {key: L.get(str(a["NameTextMapHash"]), "") for key, a in avatars.items() if key in chars},
        "sets": {sid: L.get(str(v.get("Name")), "") for sid, v in relics.get("Sets", {}).items()},
        "loc": L,
    }

data = {"chars": chars, "loc": loc, "affix5": affix5, "sets": sets, "i18n": i18n}
js = (
    "/* Enka.Network 資料 (由 scripts/build_enka_data.py 產生，不要手改) */\n"
    "(function (root) {\n  const data = "
    + json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    + ";\n  if (typeof module !== 'undefined' && module.exports) module.exports = data;\n"
    "  else root.EnkaData = data;\n})(typeof window !== 'undefined' ? window : this);\n"
)
out.write_text(js, encoding="utf-8")
print(f"wrote {out.name}: {len(chars)} chars, {len(loc)} loc, {len(affix5)} affixes, {len(js) // 1024} KB")
