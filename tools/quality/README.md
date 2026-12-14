# Task quality and reporting

Run npm ci --ignore-scripts and npm run build here after changing panel.js or summary.schema.json. Commit the regenerated TaskCenter.html and NOTICE.txt. esbuild bundles Fuse.js, Lucide icons and the precompiled Ajv validator locally. There are no CDN requests. Tests run on the embedded code.

Search applies to the selected scope. Matching normalizes Persian/Arabic digits, kaf and yeh. Fuzzy matching is opt-in and disabled for numbers. Quality review always scans all rows already returned by mazarTaskCenter for the caller. It reports incomplete active tasks and ambiguous IDs without writing to registers. The counts preview is a manager UI convenience. It is not a server authorization control.

## Future municipal integration

The JSON schema describes only an internal daily snapshot of the caller's authorized tasks. It is not an approved national format. Overdue is a subset of nonclosed tasks. No personal data, IDs, documents, destination or network sender are included. Before enabling exchange with ریاست عمومی انسجام امور شاروالی‌ها, agree on municipality codes, reporting periods, calendar, definitions, retention, authorization and correction handling. Recompute approved totals on the server and require sender and recipient authentication, review, duplicate protection and an audit receipt. Never rely on client totals for publication.

For offline evidence work, scripts/municipal-ocr.py accepts --lang fas+pus+eng with the corresponding Tesseract models. Install Poppler and qpdf on the processing host for text extraction and structural checks. A text page with recognized labels skips OCR, so inspect mixed pages and verify every figure against the source. Extraction is a draft and still uses the existing Persian and English field dictionary. This CLI runs separately from Apps Script.
