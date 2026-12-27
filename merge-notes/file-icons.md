# file-icons

- Bilingual.
- Windows: `directory()` appends the folder to the PowerShell `-Command` script, quoted by `psQuote()` (doubles `'` and U+2018-U+201B). Never take back upstream's bare `path` argument: `-Command` joins trailing arguments into the script, so a folder name could inject code.
- Check: `ps-quote.check.mjs`.
