import json
from pathlib import Path
import subprocess
import tempfile
import unittest

class SourceRetention(unittest.TestCase):
    def test_full_text_with_nonmatching_lines_and_long_text(self):
        script = Path(__file__).resolve().parents[1] / "scripts/municipal-ocr.py"
        original = "متن اصلی بدون کلیدواژه\nشماره ۱۲۳\n" + "جمله کامل " * 120 + "\n"
        with tempfile.TemporaryDirectory() as d:
            source = Path(d) / "letter.txt"
            source.write_text(original, encoding="utf8")
            result = json.loads(subprocess.check_output(["python3", str(script), str(source)]))
        self.assertEqual(result["source_pages"], [{"page": 1, "text": original}])
        self.assertEqual(result["page_count"], 1)
        self.assertEqual(len(result["rows"]), 1)
        self.assertEqual(result["rows"][0]["page"], 1)
        self.assertTrue(result["draft"])

if __name__ == "__main__":
    unittest.main()

