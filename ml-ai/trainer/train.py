# SPDX-License-Identifier: GPL-2.0-only
# Copyright (C) 2026 Mythical Legends Publishing, LLC
"""Fine-tune a language model and save it as GGUF.

Usage: train.py job.json      (written by lib/trainer.js)
       train.py --check       (report the available hardware)

Progress goes to stdout as lines starting with "@@" followed by one JSON object.
Everything else on stdout/stderr is plain log text.
"""
import json
import math
import os
import re
import shutil
import subprocess
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
MARKER = re.compile(r"<\|[^|<>\s]{1,40}\|>|<(?:start|end)_of_turn>")


class UserError(Exception):
    """A problem the user can fix; shown without a traceback."""


def emit(type_, **kw):
    print("@@" + json.dumps({"type": type_, **kw}), flush=True)


def stage(name, message):
    emit("stage", stage=name, message=message)


def hardware():
    import torch
    info = {"torch": torch.__version__, "device": "cpu", "name": "CPU", "memoryGB": None, "bf16": False, "bnb": False}
    if torch.cuda.is_available():
        p = torch.cuda.get_device_properties(0)
        info.update(device="cuda", name=p.name, memoryGB=round(p.total_memory / 2**30, 1), bf16=torch.cuda.is_bf16_supported())
        try:
            import bitsandbytes  # noqa: F401
            info["bnb"] = True
        except Exception:
            pass
    elif getattr(torch.backends, "mps", None) and torch.backends.mps.is_available():
        info.update(device="mps", name="Apple GPU (Metal)")
    return info


# ---------------------------------------------------------------- chat templates

def vocab_family(vocab):
    if "<|start_header_id|>" in vocab and "<|eot_id|>" in vocab:
        return "llama3"
    if "<|im_start|>" in vocab and "<|im_end|>" in vocab:
        return "chatml"
    if "<start_of_turn>" in vocab:
        return "gemma"
    if "<|user|>" in vocab and "<|end|>" in vocab:
        return "phi3"
    if "[INST]" in vocab:
        return "mistral"
    return "plain"


def choose_template(tok, choice, templates):
    """Pick the chat template to train with and to embed in the GGUF.

    A template whose marker tokens are not in the vocabulary would teach the model the wrong
    format, so it is replaced by the built-in template that fits the tokenizer.
    """
    vocab = tok.get_vocab()
    if choice != "auto":
        if choice not in templates:
            raise UserError(f"Unknown chat template: {choice}")
        missing = [m for m in MARKER.findall(templates[choice]) if m not in vocab]
        if missing:
            raise UserError(f"The {choice} chat template uses {', '.join(sorted(set(missing)))}, which this model does not know. Choose Auto instead.")
        return choice, templates[choice]
    own = tok.chat_template
    if isinstance(own, dict):
        own = own.get("default")
    if own:
        # Only check the marker for starting a turn; templates also mention optional tool tokens.
        markers = set(MARKER.findall(own))
        starts = markers & {"<|im_start|>", "<|start_header_id|>", "<start_of_turn>", "<|user|>"}
        if all(m in vocab for m in starts):
            return "embedded", own
        print(f"The model's own chat template uses {', '.join(sorted(starts))}, which its tokenizer does not have. Replacing it.")
    fam = vocab_family(vocab)
    return fam, templates[fam]


# ---------------------------------------------------------------- data

def fold_system(messages):
    """For templates that refuse a system role: move it into the first user message."""
    out, sys_text = [], ""
    for m in messages:
        if m["role"] == "system":
            sys_text += m["content"] + "\n\n"
        elif m["role"] == "user" and sys_text:
            out.append({"role": "user", "content": sys_text + m["content"]})
            sys_text = ""
        else:
            out.append(m)
    return out


def encode_chat(tok, messages, train_on_all):
    def render(msgs, gen):
        return tok.apply_chat_template(msgs, tokenize=False, add_generation_prompt=gen)
    try:
        full = render(messages, False)
    except Exception:
        messages = fold_system(messages)
        full = render(messages, False)

    spans = []
    for i, m in enumerate(messages):
        if m["role"] != "assistant":
            continue
        try:
            before, after = render(messages[:i], True), render(messages[: i + 1], False)
        except Exception:
            continue
        if full.startswith(after) and after.startswith(before):
            spans.append((len(before), len(after)))
        else:
            # The template writes the turn differently from its prompt (for example an empty
            # <think> block). Find the reply text itself and learn from there to the turn's end.
            start = full.rfind(m["content"].strip())
            if i == len(messages) - 1 and m["content"].strip() and start >= 0:
                spans.append((start, len(full)))
    enc = tok(full, add_special_tokens=False, return_offsets_mapping=True)
    ids = list(enc["input_ids"])
    if train_on_all or not spans:
        labels = list(ids)
    else:
        labels = [t if any(a < e and s < b for a, b in spans) and e > s else -100
                  for t, (s, e) in zip(ids, enc["offset_mapping"])]
    bos = tok.bos_token_id
    if bos is not None and (not ids or ids[0] != bos):
        probe = tok("a")["input_ids"]
        if probe and probe[0] == bos:
            ids, labels = [bos] + ids, [-100] + labels
    return ids, labels


def load_rows(path, tok, max_len, train_on_all):
    items, cut, dropped = [], 0, 0
    with open(path, encoding="utf-8") as fh:
        for line in fh:
            row = json.loads(line)
            if "messages" in row:
                ids, labels = encode_chat(tok, row["messages"], train_on_all)
                if len(ids) > max_len:
                    cut += 1
                    ids, labels = ids[:max_len], labels[:max_len]
                if sum(x != -100 for x in labels[1:]) == 0:
                    dropped += 1
                    continue
                items.append((ids, labels))
            else:
                ids = tok(row["text"])["input_ids"]
                if tok.eos_token_id is not None and (not ids or ids[-1] != tok.eos_token_id):
                    ids = ids + [tok.eos_token_id]
                for i in range(0, len(ids), max_len):
                    part = ids[i: i + max_len]
                    if len(part) > 1:
                        items.append((part, list(part)))
    return items, cut, dropped


def batches(items, size, pad, device, order=None):
    import torch
    idx = order if order is not None else range(len(items))
    idx = list(idx)
    for i in range(0, len(idx), size):
        rows = [items[j] for j in idx[i: i + size]]
        width = max(len(r[0]) for r in rows)
        ids = torch.full((len(rows), width), pad, dtype=torch.long)
        lab = torch.full((len(rows), width), -100, dtype=torch.long)
        att = torch.zeros((len(rows), width), dtype=torch.long)
        for k, (a, b) in enumerate(rows):
            ids[k, : len(a)] = torch.tensor(a)
            lab[k, : len(b)] = torch.tensor(b)
            att[k, : len(a)] = 1
        yield ids.to(device), att.to(device), lab.to(device)


# ---------------------------------------------------------------- model files

def fetch_base(job):
    """Return (folder, gguf file name or None) for the base model."""
    kind, value = job["base"]["kind"], job["base"]["value"]
    if kind == "gguf":
        p = Path(value)
        if not p.is_file():
            raise UserError(f"The base model file no longer exists: {p}")
        return p.parent, p.name
    if kind == "folder":
        p = Path(value)
        if not (p / "config.json").is_file():
            raise UserError(f"{p} is not a model folder: it has no config.json.")
        return p, None
    from huggingface_hub import HfApi, snapshot_download
    from huggingface_hub.errors import GatedRepoError, RepositoryNotFoundError
    try:
        files = HfApi().list_repo_files(value)
        weights = ["*.safetensors"] if any(f.endswith(".safetensors") for f in files) else ["pytorch_model*.bin"]
        if "config.json" not in files:
            raise UserError(f"{value} has no config.json, so it can't be trained. GGUF-only repositories go under Models: download the file, then choose it as the base.")
        folder = snapshot_download(value, allow_patterns=["*.json", "*.jinja", "*.txt", "*.model", *weights],
                                   ignore_patterns=["*/*"])
    except GatedRepoError:
        raise UserError(f"{value} needs its licence accepted. Accept it on huggingface.co, then add your access token in Settings.")
    except RepositoryNotFoundError:
        raise UserError(f"No model named {value} was found on Hugging Face. Private models need an access token in Settings.")
    return Path(folder), None


def run_tool(args, what):
    print("$ " + " ".join(str(a) for a in args), flush=True)
    env = {**os.environ}
    exe_dir = str(Path(args[0]).parent)
    if sys.platform.startswith("linux"):
        env["LD_LIBRARY_PATH"] = os.pathsep.join(filter(None, [exe_dir, env.get("LD_LIBRARY_PATH")])) if args[0] != sys.executable else env.get("LD_LIBRARY_PATH", "")
    p = subprocess.Popen([str(a) for a in args], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding="utf-8", errors="replace", env=env)
    tail = []
    for line in p.stdout:
        print(line, end="", flush=True)
        tail = (tail + [line.strip()])[-6:]
    if p.wait() != 0:
        raise UserError(f"{what} failed:\n" + "\n".join(t for t in tail if t))


def write_merged(model, src, out, template, tok):
    """Save merged weights next to the base model's original tokenizer files.

    The original files are copied, not re-saved, because llama.cpp's converter recognises
    tokenizers by how they behave and re-saving can change that.
    """
    out.mkdir(parents=True, exist_ok=True)
    model.save_pretrained(out, safe_serialization=True)
    for f in src.iterdir():
        if f.is_file() and f.suffix in (".json", ".model", ".txt") and not f.name.endswith(".index.json") \
                and f.name not in ("config.json", "generation_config.json", "chat_template.json"):
            shutil.copyfile(f, out / f.name)
    cfg_path = out / "tokenizer_config.json"
    if cfg_path.exists():
        cfg = json.loads(cfg_path.read_text(encoding="utf-8"))
        cfg["chat_template"] = template
        # Models saved by Transformers 5 leave this table out, but the converter needs it. Without
        # it, markers such as <|im_start|> become ordinary text and chats come out garbled.
        cfg.setdefault("added_tokens_decoder", {
            str(i): {"content": t.content, "special": t.special, "lstrip": t.lstrip, "rstrip": t.rstrip,
                     "normalized": t.normalized, "single_word": t.single_word}
            for i, t in sorted(tok.added_tokens_decoder.items())})
        cfg_path.write_text(json.dumps(cfg, ensure_ascii=False, indent=2), encoding="utf-8")
    (out / "chat_template.jinja").write_text(template, encoding="utf-8")


# ---------------------------------------------------------------- main

def main(job):
    import torch
    from transformers import AutoModelForCausalLM, AutoTokenizer, set_seed

    run = Path(job["runDir"])
    p = job["params"]
    stop_file = run / "stop"
    set_seed(int(p["seed"]))
    hw = hardware()
    device = "cpu" if p.get("device") == "cpu" else hw["device"]
    emit("hardware", **{**hw, "device": device})

    stage("load", "Getting the base model")
    folder, gguf_file = fetch_base(job)
    method = p["method"]
    if method == "qlora" and (device != "cuda" or not hw["bnb"]):
        raise UserError("4-bit LoRA needs an NVIDIA graphics card. Choose LoRA instead.")
    if gguf_file and method != "lora":
        raise UserError("A GGUF base model can only be trained with the LoRA method.")

    kw = {"gguf_file": gguf_file} if gguf_file else {}
    tok = AutoTokenizer.from_pretrained(folder, **kw)
    if not tok.is_fast:
        raise UserError("This model's tokenizer isn't supported for training.")
    template_name, template = choose_template(tok, job.get("template", "auto"), job["templates"])
    tok.chat_template = template
    pad = tok.pad_token_id if tok.pad_token_id is not None else (tok.eos_token_id or 0)
    emit("template", name=template_name)

    max_len = int(p["maxLength"])
    train, cut, dropped = load_rows(run / "train.jsonl", tok, max_len, p["trainOnAll"])
    evals = load_rows(run / "eval.jsonl", tok, max_len, p["trainOnAll"])[0] if (run / "eval.jsonl").exists() else []
    if not train:
        raise UserError("No usable training examples were left after preparing the data. Try a larger maximum length.")
    if not evals and p["evalSplit"] > 0 and len(train) >= 10:
        import random
        random.Random(int(p["seed"])).shuffle(train)
        n = max(1, round(len(train) * p["evalSplit"] / 100))
        evals, train = train[:n], train[n:]
    emit("data", train=len(train), eval=len(evals), cut=cut, dropped=dropped,
         tokens=sum(len(i[0]) for i in train))

    amp = None if device == "cpu" else (torch.bfloat16 if (device == "mps" or hw["bf16"]) else torch.float16)
    if device == "cpu" or method == "full":
        load_dtype = torch.float32
    else:
        load_dtype = amp
    stage("load", f"Loading the model on {hw['name'] if device == hw['device'] else 'CPU'}")
    mk = dict(kw, dtype=load_dtype)
    if method == "qlora":
        from transformers import BitsAndBytesConfig
        mk["quantization_config"] = BitsAndBytesConfig(load_in_4bit=True, bnb_4bit_quant_type="nf4",
                                                       bnb_4bit_use_double_quant=True, bnb_4bit_compute_dtype=amp)
        mk["device_map"] = {"": 0}
    model = AutoModelForCausalLM.from_pretrained(folder, **mk)
    model.config.use_cache = False
    if method != "full":
        from peft import LoraConfig, get_peft_model, prepare_model_for_kbit_training
        if method == "qlora":
            model = prepare_model_for_kbit_training(model, use_gradient_checkpointing=p["checkpointing"])
        model = get_peft_model(model, LoraConfig(r=int(p["loraRank"]), lora_alpha=int(p["loraAlpha"]),
                                                 lora_dropout=float(p["loraDropout"]), target_modules="all-linear",
                                                 task_type="CAUSAL_LM"))
        for q in model.parameters():
            if q.requires_grad:
                q.data = q.data.float()
    if method != "qlora":
        model.to(device)
    if p["checkpointing"] and method != "qlora":
        model.enable_input_require_grads()
        model.gradient_checkpointing_enable(gradient_checkpointing_kwargs={"use_reentrant": False})
    params = [q for q in model.parameters() if q.requires_grad]
    emit("model", trainable=sum(q.numel() for q in params), total=sum(q.numel() for q in model.parameters()))

    bs, accum = int(p["batchSize"]), int(p["gradAccum"])
    per_epoch = math.ceil(math.ceil(len(train) / bs) / accum)
    total = int(p["maxSteps"]) or max(1, math.ceil(per_epoch * float(p["epochs"])))
    warmup = max(1, round(total * 0.05))
    eval_every = int(p["evalEvery"]) or max(1, per_epoch // 2, total // 20)
    lr = float(p["learningRate"])
    opt = torch.optim.AdamW(params, lr=lr, weight_decay=float(p["weightDecay"]))

    def lr_at(step):
        if step < warmup:
            return (step + 1) / warmup
        return 0.5 * (1 + math.cos(math.pi * (step - warmup) / max(1, total - warmup)))
    sched = torch.optim.lr_scheduler.LambdaLR(opt, lr_at)
    scaler = torch.amp.GradScaler("cuda", enabled=(device == "cuda" and amp == torch.float16))

    def loss_sum(ids, att, lab):
        """Summed loss and token count, so uneven batches are weighted correctly."""
        with torch.autocast(device_type=device, dtype=amp or torch.bfloat16, enabled=amp is not None):
            logits = model(input_ids=ids, attention_mask=att).logits
        target = lab[:, 1:].reshape(-1)
        flat = logits[:, :-1].reshape(-1, logits.size(-1)).float()
        return torch.nn.functional.cross_entropy(flat, target, ignore_index=-100, reduction="sum"), int((target != -100).sum())

    def evaluate():
        model.eval()
        s, n = 0.0, 0
        with torch.no_grad():
            for b in batches(evals, bs, pad, device):
                l, c = loss_sum(*b)
                s += l.item()
                n += c
        model.train()
        return s / max(1, n)

    best = {"loss": None, "step": 0, "state": None}

    def run_eval(step):
        if not evals:
            return
        v = evaluate()
        emit("eval", step=step, loss=v, perplexity=math.exp(min(v, 50)))
        if best["loss"] is None or v < best["loss"]:
            best.update(loss=v, step=step)
            if p["keepBest"] and step > 0:
                best["state"] = [q.detach().to("cpu", copy=True) for q in params]

    stage("train", "Training")
    model.train()
    run_eval(0)
    step, stopped, started, seconds_eval = 0, False, time.time(), 0.0
    while step < total and not stopped:
        order = torch.randperm(len(train)).tolist()
        it = batches(train, bs, pad, device, order)
        while step < total:
            group = [b for _, b in zip(range(accum), it)]
            if not group:
                break
            tokens = max(1, sum(int((b[2][:, 1:] != -100).sum()) for b in group))
            acc = 0.0
            for b in group:
                l, _ = loss_sum(*b)
                scaler.scale(l / tokens).backward()
                acc += l.item() / tokens
            if not math.isfinite(acc):
                raise UserError("Training became unstable (the loss is not a number). Lower the learning rate and try again.")
            scaler.unscale_(opt)
            torch.nn.utils.clip_grad_norm_(params, 1.0)
            used = sched.get_last_lr()[0]
            scaler.step(opt)
            scaler.update()
            opt.zero_grad(set_to_none=True)
            sched.step()
            step += 1
            spent = time.time() - started - seconds_eval
            emit("step", step=step, total=total, loss=acc, lr=used, epoch=step / per_epoch, eta=spent / step * (total - step))
            if stop_file.exists():
                stopped = True
            if step % eval_every == 0 or step == total or stopped:
                t = time.time()
                run_eval(step)
                seconds_eval += time.time() - t
            if stopped:
                break
    if best["state"] is not None and best["step"] != step:
        with torch.no_grad():
            for q, v in zip(params, best["state"]):
                q.copy_(v.to(q.device))
        print(f"Restored the best version, from step {best['step']}.")

    # ------------------------------------------------------------ save as GGUF
    stage("export", "Saving the trained weights")
    out_dir = Path(job["outputDir"])
    out_dir.mkdir(parents=True, exist_ok=True)
    name = job["name"]
    work = run / "work"
    shutil.rmtree(work, ignore_errors=True)
    work.mkdir(parents=True)
    tools = Path(job["llamaTools"])
    adapter_out = None
    f16 = work / "model-f16.gguf"
    opt = sched = None
    best["state"] = None

    if method != "full":
        adir = work / "adapter"
        model.save_pretrained(adir)
        arch = type(model.get_base_model()).__name__
        config = model.get_base_model().config
        params = None
        del model
        if device == "cuda":
            torch.cuda.empty_cache()
        if gguf_file or p["saveAdapter"]:
            stage("export", "Saving the adapter as GGUF")
            cdir = work / "config"
            cdir.mkdir()
            if gguf_file:
                config.architectures = [arch]
                if hasattr(config, "quantization_config"):
                    del config.quantization_config
                config.save_pretrained(cdir)
            else:
                shutil.copyfile(folder / "config.json", cdir / "config.json")
            tmp = work / "adapter.gguf"
            run_tool([sys.executable, tools / "convert_lora_to_gguf.py", "--base", cdir, "--outfile", tmp, "--outtype", "f32" if gguf_file else "f16", adir], "Saving the adapter")
            if p["saveAdapter"]:
                adapter_out = out_dir / f"{name}-adapter.gguf"
                shutil.copyfile(tmp, adapter_out)
        if gguf_file:
            stage("export", "Merging into the GGUF model")
            sys.path.insert(0, str(HERE))
            from merge_gguf import merge
            merge(str(folder / gguf_file), str(work / "adapter.gguf"), str(f16), name=name,
                  chat_template=None if template_name == "embedded" else template)
        else:
            stage("export", "Merging into the base model")
            from peft import PeftModel
            base = AutoModelForCausalLM.from_pretrained(folder, dtype="auto")
            merged = PeftModel.from_pretrained(base, adir).merge_and_unload()
            write_merged(merged, folder, work / "merged", template, tok)
            del merged, base
    else:
        model.config.use_cache = True
        model.to("cpu", torch.float16)
        write_merged(model, folder, work / "merged", template, tok)
        del model

    if not gguf_file:
        stage("export", "Converting to GGUF")
        run_tool([sys.executable, tools / "convert_hf_to_gguf.py", work / "merged", "--outfile", f16, "--outtype", "f16", "--model-name", name], "Converting to GGUF")
    quant = p["quant"]
    final = out_dir / f"{name}-{quant}.gguf"
    part = out_dir / f"{name}-{quant}.gguf.part"
    if quant == "F16":
        shutil.move(f16, part)
    else:
        stage("export", f"Compressing to {quant}")
        run_tool([job["quantizeTool"], f16, part, quant], "Compressing the model")
    os.replace(part, final)
    shutil.rmtree(work, ignore_errors=True)
    emit("done", model=str(final), adapter=str(adapter_out) if adapter_out else None, steps=step, stopped=stopped,
         bestStep=best["step"] if evals else None, bestEval=best["loss"], template=template_name)


if __name__ == "__main__":
    if sys.argv[1:] == ["--check"]:
        emit("hardware", **hardware())
        sys.exit(0)
    try:
        job_ = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
        if job_["base"]["kind"] != "hub":
            os.environ["HF_HUB_OFFLINE"] = "1"  # a local base needs nothing from the internet
        main(job_)
    except UserError as e:
        emit("error", message=str(e))
        sys.exit(2)
    except Exception as e:  # noqa: BLE001
        import traceback
        traceback.print_exc()
        text = str(e) or type(e).__name__
        if "out of memory" in text.lower() or isinstance(e, MemoryError):
            text = "The computer ran out of memory. Choose a smaller base model, or lower the batch size or maximum length."
        emit("error", message=text[:1200])
        sys.exit(1)
