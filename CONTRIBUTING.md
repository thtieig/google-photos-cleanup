# Contributing

- Keep it a single dependency-free file: `src/google-photos-cleanup.js`.
- The script must only ever click "Move to bin". Changes that could trigger permanent deletion will not be accepted.
- Google changes its page often. When fixing a broken selector, say which browser and date you tested.
- Run `node --check src/google-photos-cleanup.js` before sending a change.
- Never include real account data, console logs with photo names, or screenshots of a personal library in issues or pull requests.
