# Criterion local annotation workbench

Open the static page in a browser, choose a local rights-cleared CSV, label comments as Spam / Benign / Unsure, and explicitly download the annotations.

- No backend, fetch, analytics, telemetry, auto-save, localStorage or IndexedDB.
- The source file stays in the current tab's memory until cleared or the tab closes.
- Extra columns such as author/channel fields are ignored. Do not import identifying fields unnecessarily.
- Only comment text, source/video group and optional language are retained.
- Export contains no comment IDs or author fields. Comment text is UTF-8 Base64 encoded to prevent spreadsheet formula execution.
- Maximum 10 MB and 20,000 rows per import.
- Labels are human decisions. Emoji count and duplicate counts are context, never automatic spam labels.

Source CSV requires a comment-text column and a source-group column. Supported names are text/comment/comment_text/Input_Text and video_id/video_name/source_group/source_id. Language is optional.

Export columns are row_index, source_group, language, label, reasons and comment_text_base64. The offline classifier accepts this format and decodes exact UTF-8 text before training.

Run tests from the repository root: node --test site/research-lab/logic.test.mjs
