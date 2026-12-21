"""TACIT structuring endpoint: MedGemma 2 E4B on a Hugging Face ZeroGPU Space.

The TACIT backend (backend/app/services/structure.py) calls the Gradio API named "structure"
with one string (the full prompt) and expects the model's raw text back. The backend parses the
JSON, validates it, and drops any field without evidence, so this Space does no post-processing.

Keep this Space PRIVATE. The backend authenticates with HF_TOKEN; a public Space would let anyone
use up the account's daily ZeroGPU quota.
"""

import gradio as gr
import spaces
import torch
from transformers import AutoModelForMultimodalLM, AutoProcessor

MODEL_ID = "google/medgemma-2-E4B-it"  # gated: accept the HAI-DEF terms on Hugging Face first
MAX_PROMPT_CHARS = 16_000  # backend caps patient text at 4,000 + 8,000 chars plus the template
MAX_NEW_TOKENS = 1024

processor = AutoProcessor.from_pretrained(MODEL_ID)
# ZeroGPU: place the model on cuda at module level; a real GPU is attached inside @spaces.GPU.
model = AutoModelForMultimodalLM.from_pretrained(MODEL_ID, dtype=torch.bfloat16).to("cuda")
model.eval()


@spaces.GPU(duration=40)  # short duration = better queue priority; structuring is a short task
def structure(prompt: str) -> str:
    prompt = (prompt or "").strip()[:MAX_PROMPT_CHARS]
    if not prompt:
        return "{}"

    messages = [{"role": "user", "content": [{"type": "text", "text": prompt}]}]
    inputs = processor.apply_chat_template(
        messages,
        tokenize=True,
        return_dict=True,
        return_tensors="pt",
        add_generation_prompt=True,
        enable_thinking=False,  # extraction task; thinking only adds latency
    ).to(model.device)
    input_len = inputs["input_ids"].shape[-1]

    with torch.inference_mode():
        # Greedy decoding: the same input gives the same summary, which suits extraction.
        outputs = model.generate(**inputs, max_new_tokens=MAX_NEW_TOKENS, do_sample=False)

    response = processor.decode(outputs[0][input_len:], skip_special_tokens=False)
    parsed = processor.parse_response(response, prefix=inputs["input_ids"])
    content = parsed.get("content") if isinstance(parsed, dict) else None
    return content if isinstance(content, str) else processor.decode(outputs[0][input_len:], skip_special_tokens=True)


with gr.Blocks(title="TACIT structuring (MedGemma 2)") as demo:
    gr.Markdown(
        "Internal endpoint for TACIT. Demo only: don't enter real medical information.\n\n"
        "Returns a JSON summary of what a patient said. It gives no diagnosis or advice."
    )
    prompt_box = gr.Textbox(label="Prompt", lines=8)
    output_box = gr.Textbox(label="Model output", lines=12)
    gr.Button("Structure").click(structure, inputs=prompt_box, outputs=output_box, api_name="structure")

demo.queue(max_size=20, default_concurrency_limit=1).launch()
