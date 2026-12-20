"""
build_vocab_json.py
Chuyển đổi file CSV, TXT hoặc Excel (.xlsx) chứa 6.000 từ vựng tiếng Anh thành
file JSON chuẩn để nạp (Import) trực tiếp vào ứng dụng LexiGram 6000 (IndexedDB).

Cách chạy:
  python build_vocab_json.py input_6000.csv output_lexigram.json
  python build_vocab_json.py input_6000.txt output_lexigram.json
  python build_vocab_json.py input_6000.xlsx output_lexigram.json
  python build_vocab_json.py input_6000.csv output_dir --split-by-level
"""

import csv
import json
import re
import sys
from collections import defaultdict
from pathlib import Path


def infer_cefr_level(index: int, raw_level: str = "") -> str:
    """Chuẩn hóa hoặc tự động gán cấp độ CEFR (A1-A2, B1-B2, C1-C2)."""
    level = (raw_level or "").strip().upper()
    if level.startswith(("A1", "A2")):
        return "A1-A2"
    if level.startswith(("B1", "B2")):
        return "B1-B2"
    if level.startswith(("C1", "C2")):
        return "C1-C2"

    # Nếu không có cột level, chia theo thứ tự phổ biến (Oxford/CEFR)
    if index < 1500:
        return "A1-A2"
    if index < 4000:
        return "B1-B2"
    return "C1-C2"


def make_id(word: str) -> str:
    """Tạo id ổn định theo từ vựng để tránh trùng lặp khi nạp lại."""
    slug = re.sub(r"[^a-z0-9]+", "_", word.lower()).strip("_")
    return f"imp_{slug}" if slug else "imp_word"


def normalize_entry(idx: int, norm: dict) -> dict | None:
    word = (norm.get("word") or norm.get("tu") or norm.get("từ") or "").strip()
    if not word:
        return None

    meaning = (
        norm.get("meaning")
        or norm.get("nghia")
        or norm.get("nghĩa")
        or norm.get("vietnamese")
        or "(Chưa cập nhật nghĩa)"
    ).strip()

    example_en = (
        norm.get("exampleen")
        or norm.get("example_en")
        or norm.get("example")
        or f'Try to use "{word}" in a real sentence.'
    ).strip()

    return {
        "id": norm.get("id") or make_id(word),
        "word": word,
        "ipa": (norm.get("ipa") or "").strip(),
        "pos": (norm.get("pos") or norm.get("type") or "n/v").strip(),
        "level": infer_cefr_level(idx, norm.get("level", "")),
        "topic": (norm.get("topic") or "6000 Từ").strip(),
        "meaning": meaning,
        "collocation": (norm.get("collocation") or "—").strip(),
        "exampleEn": example_en,
        "exampleVi": (norm.get("examplevi") or norm.get("example_vi") or "").strip(),
        "syn": (norm.get("syn") or "—").strip(),
        "ant": (norm.get("ant") or "—").strip(),
    }


def read_csv_words(input_path: Path) -> list[dict]:
    words = []
    seen = set()
    with input_path.open("r", encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        for idx, row in enumerate(reader):
            norm = {k.strip().lower().replace(" ", ""): (v or "").strip() for k, v in row.items() if k}
            entry = normalize_entry(idx, norm)
            if not entry or entry["word"].lower() in seen:
                continue
            seen.add(entry["word"].lower())
            words.append(entry)
    return words


def read_txt_words(input_path: Path) -> list[dict]:
    """
    Mỗi dòng có dạng:
      word | meaning | ipa | pos | level | exampleEn | exampleVi | collocation | topic
    (tối thiểu: word | meaning)
    """
    words = []
    seen = set()
    with input_path.open("r", encoding="utf-8-sig") as f:
        for idx, line in enumerate(f):
            line = line.strip()
            if not line or line.startswith("#"):
                continue
            parts = [p.strip() for p in line.split("|")]
            norm = {
                "word": parts[0] if len(parts) > 0 else "",
                "meaning": parts[1] if len(parts) > 1 else "",
                "ipa": parts[2] if len(parts) > 2 else "",
                "pos": parts[3] if len(parts) > 3 else "",
                "level": parts[4] if len(parts) > 4 else "",
                "exampleen": parts[5] if len(parts) > 5 else "",
                "examplevi": parts[6] if len(parts) > 6 else "",
                "collocation": parts[7] if len(parts) > 7 else "",
                "topic": parts[8] if len(parts) > 8 else "",
            }
            entry = normalize_entry(idx, norm)
            if not entry or entry["word"].lower() in seen:
                continue
            seen.add(entry["word"].lower())
            words.append(entry)
    return words


def read_xlsx_words(input_path: Path) -> list[dict]:
    try:
        import openpyxl  # type: ignore
    except ImportError:
        print("Can cai openpyxl de doc file .xlsx: pip install openpyxl")
        sys.exit(1)

    wb = openpyxl.load_workbook(input_path, read_only=True, data_only=True)
    ws = wb.active
    rows = list(ws.iter_rows(values_only=True))
    if len(rows) < 2:
        return []

    headers = [str(h or "").strip().lower().replace(" ", "") for h in rows[0]]
    words = []
    seen = set()
    for idx, row in enumerate(rows[1:]):
        norm = {headers[i]: str(row[i] or "").strip() for i in range(min(len(headers), len(row))) if headers[i]}
        entry = normalize_entry(idx, norm)
        if not entry or entry["word"].lower() in seen:
            continue
        seen.add(entry["word"].lower())
        words.append(entry)
    return words


def write_output(words: list[dict], output_path: Path, split_by_level: bool) -> None:
    if split_by_level:
        output_path.mkdir(parents=True, exist_ok=True)
        grouped = defaultdict(list)
        for w in words:
            grouped[w["level"]].append(w)
        for lv, items in sorted(grouped.items()):
            out_file = output_path / f"lexigram_{lv.replace('-', '_')}.json"
            out_file.write_text(json.dumps(items, ensure_ascii=False, indent=2), encoding="utf-8")
            print(f"  - {lv}: {len(items)} tu -> {out_file}")
        print(f"Hoan tat! Tong cong {len(words)} tu (da tach theo cap do CEFR).")
    else:
        output_path.parent.mkdir(parents=True, exist_ok=True)
        output_path.write_text(json.dumps(words, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"Hoan tat! Da chuyen doi {len(words)} tu sang: {output_path}")


def main() -> None:
    args = [a for a in sys.argv[1:] if a != "--split-by-level"]
    split_by_level = "--split-by-level" in sys.argv[1:]

    if len(args) < 2:
        print("Cach dung:")
        print("  python build_vocab_json.py <input.csv|txt|xlsx> <output.json>")
        print("  python build_vocab_json.py <input.csv|txt|xlsx> <output_folder> --split-by-level")
        sys.exit(1)

    input_path = Path(args[0])
    output_path = Path(args[1])

    if not input_path.exists():
        print(f"Khong tim thay file: {input_path}")
        sys.exit(1)

    ext = input_path.suffix.lower()
    if ext == ".csv":
        words = read_csv_words(input_path)
    elif ext == ".xlsx":
        words = read_xlsx_words(input_path)
    else:
        words = read_txt_words(input_path)

    write_output(words, output_path, split_by_level)


if __name__ == "__main__":
    main()
