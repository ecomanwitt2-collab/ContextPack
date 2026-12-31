# ContextPack: turn a project folder into one AI prompt

Drop in a folder, get one prompt with its file tree and code, ready to paste into an AI chat. Free, no account, and your files never leave your browser.

**[Open ContextPack](https://ecomanwitt2-collab.github.io/ContextPack/)**

[![ContextPack showing a file tree, the generated prompt, a token count and the secrets it kept out](public/screenshot.png)](https://ecomanwitt2-collab.github.io/ContextPack/)

## What it does

- Builds one Markdown or XML prompt from a whole folder, with your task added at the end
- Skips files your `.gitignore` rules exclude
- Shows an estimated token count, warns when you pass your limit and lists the biggest files
- Lets you untick files you don't want
- Leaves out common secret files and masks many secrets (best effort, see below)
- Copy to clipboard or download

## Privacy

Your files are read and processed on your device. There is no server and no analytics, and ContextPack sends no network requests with your files.

## Secret masking is best effort

ContextPack leaves out common secret files (such as `.env` and key files) and masks known token formats, URL passwords, quoted secret assignments, and unquoted `password: value` style lines in config files. It will miss some secrets. **Read the output before you paste it anywhere.**

## Develop

```sh
npm install
npm run dev
npm test
npm run build
```

## License

[MIT](LICENSE)
