# SPDX-License-Identifier: GPL-2.0-only
# Copyright (C) 2026 Mythical Legends Publishing, LLC
"""Merge a GGUF LoRA adapter into a GGUF model and write the result as F16.

llama.cpp's release builds no longer include llama-export-lora, so this does the same job
with the gguf package: W' = W + (alpha / rank) * B @ A. All other metadata (tokenizer,
architecture, context length) is copied from the base model unchanged.
"""
import argparse

import numpy as np
from gguf import GGUFReader, GGUFWriter, GGMLQuantizationType, GGUFValueType, LlamaFileType, Keys
from gguf.quants import dequantize

SKIP = {Keys.General.ARCHITECTURE, Keys.General.FILE_TYPE, Keys.General.QUANTIZATION_VERSION, Keys.General.NAME}


def field(reader, key):
    f = reader.get_field(key)
    return None if f is None else f.contents()


def load_adapter(path):
    r = GGUFReader(path)
    alpha = field(r, Keys.Adapter.LORA_ALPHA)
    pairs = {}
    for t in r.tensors:
        for part in ("a", "b"):
            suffix = f".lora_{part}"
            if t.name.endswith(suffix):
                pairs.setdefault(t.name[: -len(suffix)], {})[part] = dequantize(t.data, t.tensor_type).astype(np.float32)
    return float(alpha), pairs


def merge(base_path, adapter_path, out_path, name=None, chat_template=None, progress=None):
    reader = GGUFReader(base_path)
    if field(reader, "split.count") not in (None, 0, 1):
        raise ValueError("This GGUF model is split into several files. Join it with llama-gguf-split --merge first.")
    alpha, pairs = load_adapter(adapter_path)
    missing = set(pairs) - {t.name for t in reader.tensors}
    if missing:
        raise ValueError(f"The adapter does not fit this model: {len(missing)} layers are missing, for example {sorted(missing)[0]}")

    writer = GGUFWriter(out_path, field(reader, Keys.General.ARCHITECTURE))
    writer.add_file_type(LlamaFileType.MOSTLY_F16)
    writer.add_quantization_version(2)
    writer.add_name(name or field(reader, Keys.General.NAME) or "merged")
    for f in reader.fields.values():
        if f.name.startswith("GGUF.") or f.name in SKIP or f.name.startswith("split."):
            continue
        if f.name == Keys.Tokenizer.CHAT_TEMPLATE and chat_template:
            continue
        vtype = f.types[0]
        sub = f.types[-1] if vtype == GGUFValueType.ARRAY else None
        writer.add_key_value(f.name, f.contents(), vtype, sub_type=sub)
    if chat_template:
        writer.add_chat_template(chat_template)

    def out_type(t):
        # One-dimensional tensors (norms, biases) stay F32, like llama.cpp's own converter.
        if t.tensor_type in (GGMLQuantizationType.I8, GGMLQuantizationType.I16, GGMLQuantizationType.I32, GGMLQuantizationType.I64, GGMLQuantizationType.F64):
            return None
        return np.float32 if len([d for d in t.shape if d > 1]) <= 1 else np.float16

    def shape_of(t):
        return [int(d) for d in reversed(t.shape)]

    for t in reader.tensors:
        dt = out_type(t)
        if dt is None:
            writer.add_tensor_info(t.name, shape_of(t), t.data.dtype, t.data.nbytes)
        else:
            n = int(np.prod(t.shape))
            writer.add_tensor_info(t.name, shape_of(t), np.dtype(dt), n * np.dtype(dt).itemsize)
    writer.write_header_to_file()
    writer.write_kv_data_to_file()
    writer.write_ti_data_to_file()
    for i, t in enumerate(reader.tensors):
        dt = out_type(t)
        if dt is None:
            data = np.array(t.data)
        else:
            w = dequantize(t.data, t.tensor_type).astype(np.float32).reshape(shape_of(t))
            p = pairs.get(t.name)
            if p:
                if "a" not in p or "b" not in p:
                    raise ValueError(f"Incomplete adapter layer {t.name}")
                rank = p["b"].shape[-1]
                w = w + (alpha / rank) * (p["b"] @ p["a"]).reshape(w.shape)
            data = w.astype(dt)
        writer.write_tensor_data(data)
        if progress:
            progress(i + 1, len(reader.tensors))
    writer.close()
    return len(pairs)


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("base")
    ap.add_argument("adapter")
    ap.add_argument("out")
    a = ap.parse_args()
    print(f"Merged {merge(a.base, a.adapter, a.out)} layers into {a.out}")
