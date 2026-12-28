# Tachyon Node ML AI

A desktop app for Windows, macOS and Linux that trains AI models on your own files, saves them as
GGUF, downloads other GGUF models, and lets you chat with any of them on your own computer.

It grew out of the IPRPS Model Loader and keeps its chat template check: a model whose template is
missing or made for a different tokenizer gets the right one automatically.

## What it does

- **Chat** with a local model. Load a second one to compare replies side by side, or add a trained adapter.
- **Models**: search and download GGUF files from Hugging Face (with resume and checksum checks), or add your own files.
- **Train**: choose a base model, add training and evaluation files, and follow the loss as it learns. The result
  is saved as GGUF and appears in Chat. LoRA, 4-bit LoRA (NVIDIA) and full training are available.
- **Settings**: sampling, context size, GPU layers, chat template, folders, light or dark appearance.

Chats and training data stay on your computer. The app goes online only to search and download models, and to
install the training tools.

## What you need

| | Chat | Train |
|---|---|---|
| Windows 10/11, 64-bit | yes | yes; an NVIDIA card is best, otherwise the processor |
| macOS, Apple Silicon | yes | yes |
| macOS, Intel | yes, with an older engine | no (PyTorch no longer supports Intel Macs) |
| Linux, 64-bit Intel/AMD | yes | yes; an NVIDIA card is best, otherwise the processor |

Training needs a one-time download of about 1 to 6 GB, started from the Train page. The installers are not signed
with a paid certificate, so Windows SmartScreen and macOS ask for confirmation the first time:

- **Windows:** More info → Run anyway.
- **macOS:** open the app once, then System Settings → Privacy & Security → Open Anyway.
- **Linux AppImage:** `chmod +x Tachyon-Node-ML-AI-*.AppImage`, then run it.

## Training files

`.jsonl`, `.json`, `.csv`, `.tsv`, `.txt` and `.md`. These shapes are recognised:

| Shape | Fields |
|---|---|
| Chats | `messages` (role, content) or `conversations` (from, value) |
| Pairs | `prompt` + `completion`/`response`, `question` + `answer`, `input` + `output` |
| Instructions | `instruction`, optional `input`, `output` or `response`, optional `system` |
| Plain text | `text`, or a whole `.txt`/`.md` file |

Without an evaluation file, 10% of the training examples are held back to measure progress.

## Development

Needs Node.js 22.

```
npm install
npm run fetch-engine     # llama.cpp, its GGUF converter and uv, all pinned versions
npm start
npm test                 # quick checks
npm run test:train       # real training, GGUF export and chat with a tiny model
npm run dist             # installers for this system, in dist/
```

`node test/train.e2e.js HuggingFaceTB/SmolLM2-135M-Instruct` runs the same check on a real model.
The workflow `.github/workflows/ml-ai.yml` builds and tests all systems; pushing a tag `ml-ai-v0.1.0` publishes a release.

| Path | Contents |
|---|---|
| `main.js`, `preload.js` | Electron main process and the bridge to the window |
| `renderer/` | The pages |
| `lib/` | GGUF reader, llama-server control, downloads, data files, training jobs |
| `trainer/` | Python: fine-tuning, GGUF export, adapter merging |

## Licence

GPL-2.0-only, © 2026 Mythical Legends Publishing, LLC. Installers include [llama.cpp](https://github.com/ggml-org/llama.cpp) (MIT) and
[uv](https://github.com/astral-sh/uv) (MIT or Apache-2.0). Models have their own licences; check them before sharing a trained model.
