# SPDX-License-Identifier: GPL-2.0-only
# Copyright (C) 2026 Mythical Legends Publishing, LLC
"""Make a tiny untrained Llama model (folder) so training can be tested without a download."""
import sys
from pathlib import Path

import sentencepiece as spm
import torch
from transformers import LlamaConfig, LlamaForCausalLM, LlamaTokenizerFast

out = Path(sys.argv[1])
out.mkdir(parents=True, exist_ok=True)
text = out / "corpus.txt"
text.write_text(Path(sys.argv[2]).read_text(encoding="utf-8") + "\nUser: Assistant: system user assistant\n" * 20, encoding="utf-8")
markers = ["<|im_start|>", "<|im_end|>"] if "--chatml" in sys.argv else []
spm.SentencePieceTrainer.train(input=str(text), model_prefix=str(out / "tokenizer"), vocab_size=400, model_type="bpe", byte_fallback=True,
                               hard_vocab_limit=False, user_defined_symbols=markers, minloglevel=2)
tok = LlamaTokenizerFast.from_pretrained(out)
if markers:
    tok.add_special_tokens({"eos_token": "<|im_end|>"})
tok.save_pretrained(out)
torch.manual_seed(0)
model = LlamaForCausalLM(LlamaConfig(vocab_size=len(tok), hidden_size=128, intermediate_size=256, num_hidden_layers=2, num_attention_heads=4, num_key_value_heads=2,
                                     max_position_embeddings=512, bos_token_id=tok.bos_token_id, eos_token_id=tok.eos_token_id))
model.save_pretrained(out)
print(f"Tiny model with {len(tok)} tokens in {out}")
