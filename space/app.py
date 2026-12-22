"""
Space de Gradio (ZeroGPU) para ArmarIA: deja una prenda con aspecto de foto de tienda.

- Modelo: Qwen/Qwen-Image-Edit-2511 (Apache 2.0) con el LoRA Lightning de 4 pasos (lightx2v).
- Opcional: LoRA prithivMLmods/QIE-2511-Extract-Outfit (USE_EXTRACT_OUTFIT=1). Desactivado por defecto.
- Sin reescritura de prompt. Endpoint explícito: api_name="enhance".
- Entrada: una imagen (se limita a 1024 px de lado largo). Salida: una imagen PNG.

Ajustes por variables del Space (Settings → Variables), todas opcionales:
  GPU_SIZE            "xlarge" (por defecto) o "large". Ver DEPLOY.md: en bf16 el modelo no cabe en "large".
  GPU_DURATION        segundos máximos por llamada (por defecto 60). Ajústalo con los tiempos del log.
  USE_EXTRACT_OUTFIT  "1" para cargar también el LoRA Extract-Outfit.
  EXTRACT_OUTFIT_WEIGHT  peso del LoRA anterior (por defecto 1.0).
  SEED                semilla fija (por defecto 0) para resultados reproducibles.
"""
import math
import os
import time

import gradio as gr
import spaces
import torch
from diffusers import FlowMatchEulerDiscreteScheduler, QwenImageEditPlusPipeline

from imaging import prepare_input

MODEL_ID = "Qwen/Qwen-Image-Edit-2511"
LIGHTNING_REPO = "lightx2v/Qwen-Image-Edit-2511-Lightning"
LIGHTNING_FILE = "Qwen-Image-Edit-2511-Lightning-4steps-V1.0-bf16.safetensors"
EXTRACT_REPO = "prithivMLmods/QIE-2511-Extract-Outfit"
EXTRACT_FILE = "QIE-2511-Extract-Outfit-4200.safetensors"

STEPS = 4
GPU_SIZE = os.environ.get("GPU_SIZE", "xlarge")
GPU_DURATION = int(os.environ.get("GPU_DURATION", "60"))
USE_EXTRACT_OUTFIT = os.environ.get("USE_EXTRACT_OUTFIT", "0") == "1"
EXTRACT_WEIGHT = float(os.environ.get("EXTRACT_OUTFIT_WEIGHT", "1.0"))
SEED = int(os.environ.get("SEED", "0"))

# Prompt conservador y fijo (sin reescritura). En inglés: es el idioma con el que se entrenó el modelo.
PROMPT = (
    "Remove all wrinkles and creases from this garment so it looks freshly ironed, and show it laid flat "
    "in a straight front view as a clean online-store product photo. Plain, uniform light gray background "
    "and even, soft studio lighting with no harsh shadows. No person, no mannequin, no hanger. "
    "Keep exactly the same color, fabric, texture, prints, patterns, logos, shape and size. "
    "Do not add, remove or change any design detail."
)

# Configuración del scheduler del script oficial de Qwen-Image-Lightning (shift fijo = 3, sin shift_terminal).
SCHEDULER_CONFIG = {
    "base_image_seq_len": 256,
    "base_shift": math.log(3),
    "invert_sigmas": False,
    "max_image_seq_len": 8192,
    "max_shift": math.log(3),
    "num_train_timesteps": 1000,
    "shift": 1.0,
    "shift_terminal": None,
    "stochastic_sampling": False,
    "time_shift_type": "exponential",
    "use_beta_sigmas": False,
    "use_dynamic_shifting": True,
    "use_exponential_sigmas": False,
    "use_karras_sigmas": False,
}

# --- Carga (fuera de @spaces.GPU: ZeroGPU emula CUDA y mueve los pesos a la GPU al llamar) ---
pipe = QwenImageEditPlusPipeline.from_pretrained(
    MODEL_ID,
    scheduler=FlowMatchEulerDiscreteScheduler.from_config(SCHEDULER_CONFIG),
    torch_dtype=torch.bfloat16,
)
pipe.load_lora_weights(LIGHTNING_REPO, weight_name=LIGHTNING_FILE, adapter_name="lightning")
if USE_EXTRACT_OUTFIT:
    pipe.load_lora_weights(EXTRACT_REPO, weight_name=EXTRACT_FILE, adapter_name="extract_outfit")
    pipe.set_adapters(["lightning", "extract_outfit"], adapter_weights=[1.0, EXTRACT_WEIGHT])
else:
    # Con un solo LoRA se fusiona en los pesos (más rápido) y se descarta el adaptador.
    pipe.fuse_lora(adapter_names=["lightning"], lora_scale=1.0)
    pipe.unload_lora_weights()
pipe.to("cuda")
pipe.set_progress_bar_config(disable=True)


@spaces.GPU(duration=GPU_DURATION, size=GPU_SIZE)
def _generate(image, width: int, height: int):
    started = time.perf_counter()
    result = pipe(
        image=image,
        prompt=PROMPT,
        negative_prompt=" ",  # con true_cfg_scale=1.0 no se usa, pero el pipeline lo espera
        true_cfg_scale=1.0,  # sin CFG: 4 pasos = 4 evaluaciones del modelo
        num_inference_steps=STEPS,
        width=width,
        height=height,
        generator=torch.Generator(device="cuda").manual_seed(SEED),
        num_images_per_prompt=1,
    ).images[0]
    return result, time.perf_counter() - started


def enhance(image):
    """Endpoint `enhance`: imagen de prenda → imagen mejorada (PNG)."""
    if image is None:
        raise gr.Error("No se ha recibido ninguna imagen.")
    started = time.perf_counter()
    prepared = prepare_input(image)
    width, height = prepared.size
    result, gpu_seconds = _generate(prepared, width, height)
    total = time.perf_counter() - started
    # Estos tiempos sirven para ajustar GPU_DURATION y estimar cuántas prendas caben al día.
    print(
        f"[enhance] size={width}x{height} steps={STEPS} size_gpu={GPU_SIZE} "
        f"extract_outfit={USE_EXTRACT_OUTFIT} gpu_s={gpu_seconds:.1f} total_s={total:.1f}",
        flush=True,
    )
    return result


with gr.Blocks(title="ArmarIA · mejorar prenda") as demo:
    gr.Markdown("Sube la foto de una prenda (idealmente sin fondo) y devuelve una versión sin arrugas, en vista plana.")
    image_in = gr.Image(type="pil", label="Prenda", sources=["upload"])
    image_out = gr.Image(type="pil", format="png", label="Resultado")
    run = gr.Button("Mejorar")
    run.click(enhance, inputs=image_in, outputs=image_out, api_name="enhance")

demo.queue(max_size=8)

if __name__ == "__main__":
    demo.launch()
