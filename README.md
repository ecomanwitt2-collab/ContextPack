# ContextPack

Turn a project folder into one prompt for an AI model, with a token count and secret masking.

Live app: https://ecomanwitt2-collab.github.io/ContextPack/

## Privacy

Your files stay in your browser. They are read and processed on your device and are not uploaded.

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
