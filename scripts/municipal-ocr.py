"""Offline extraction on an authorized workstation. JSON to stdout only."""
import argparse
import hashlib
import json
from pathlib import Path
import re
from shutil import which
import subprocess
import tempfile

DIGITS = str.maketrans('۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩٫', '01234567890123456789.')
LABELS = {
    'contract': r'قرارداد|contract|مبلغ|amount',
    'boq': r'مقدار|حجم|qty|quantity|boq',
    'map': r'مقیاس|scale|عرض|طول|width|length',
    'letter': r'مکتوب|شماره|موضوع|subject|letter',
    'schedule': r'تاریخ|مهلت|شروع|ختم|start|finish|deadline',
}


def extract(text, page):
    for number, line in enumerate(text.splitlines(), 1):
        line = line.strip()[:450]
        for kind, pattern in LABELS.items():
            found = re.search(pattern, line, re.I)
            if found:
                value = line[found.end():].strip(' :#-').translate(DIGITS)
                quantity = re.fullmatch(r'(\d+(?:\.\d+)?)\s*([a-zA-Z²³%\u0621-\u06cc ]*)', value)
                yield dict(page=page, line=number, kind=kind, label=found.group(),
                           text=line, value=value, amount=quantity[1] if quantity else None,
                           unit=quantity[2].strip() if quantity else None)


def run(*args):
    return subprocess.check_output(args, timeout=90).decode('utf8')


def pages(path, language):
    if path.suffix.lower() == '.txt':
        yield path.read_text(encoding='utf8')
        return
    with tempfile.TemporaryDirectory() as directory:
        if path.suffix.lower() == '.pdf':
            if which('qpdf'):
                run('qpdf', '--check', str(path))
            info = run('pdfinfo', str(path))
            count = int(re.search(r'Pages:\s+(\d+)', info)[1])
            if count > 30:
                raise ValueError('Split into batches of up to 30 pages')
            for page in range(1, count + 1):
                native = run('pdftotext', '-f', str(page), '-l', str(page), '-layout', str(path), '-') if which('pdftotext') else ''
                if native.strip() and list(extract(native,page)):
                    yield native
                    continue
                run('pdftoppm', '-f', str(page), '-l', str(page), '-singlefile',
                    '-scale-to', '2600', '-png', str(path), directory + '/page')
                yield run('tesseract', directory + '/page.png', 'stdout', '-l', language)
        elif path.suffix.lower() in ('.png', '.jpg', '.jpeg'):
            yield run('tesseract', str(path), 'stdout', '-l', language)
        else:
            raise ValueError('Use PDF, PNG, JPEG or UTF-8 TXT')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('file', type=Path)
    parser.add_argument('--lang', choices=['fas+eng','pus+eng','fas+pus+eng','eng'], default='fas+eng')
    args = parser.parse_args()
    path = args.file.resolve(strict=True)
    if not path.is_file() or path.stat().st_size > 25000000:
        raise ValueError('Use a local file under 25 MB')
    if path.suffix.lower() != '.txt' and not set(args.lang.split('+')) <= set(run('tesseract', '--list-langs').splitlines()):
        raise ValueError('Install the required Tesseract language packs locally')
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    source_pages = [dict(page=i, text=text) for i, text in enumerate(pages(path, args.lang), 1)]
    rows = [row for page in source_pages for row in extract(page['text'], page['page'])]
    # Retain all original OCR or native-text output, not only keyword matches.
    # Empty/uncertain OCR is still a draft and must be checked against the scan.
    print(json.dumps(dict(draft=True, sha256=digest, page_count=len(source_pages), source_pages=source_pages, rows=rows), ensure_ascii=False))


