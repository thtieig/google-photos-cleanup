# Changelog

## v6
- Docs: unofficial notice, responsible-use and English-language requirement.
- Self-restarting mode: runs from `photos.google.com/robots.txt`, hosts Google Photos in an iframe and reloads it when stuck.
- Clears the Library, then the Archive.
- Single-page fallback mode when the iframe cannot be used.
- Pauses while the window is hidden instead of timing out.
- Only ever uses "Move to bin"; never deletes permanently.
