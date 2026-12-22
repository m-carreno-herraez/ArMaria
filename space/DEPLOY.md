# Desplegar el Space (mariacarreno/ArMaria)

Sube a la raíz del Space **`app.py`, `imaging.py` y `requirements.txt`** (no hace falta `test_imaging.py` ni este archivo). No toques el `README.md` del Space: ya tiene `sdk: gradio`, `sdk_version: 6.34.0` y `app_file: app.py`.

```bash
git clone https://huggingface.co/spaces/mariacarreno/ArMaria
cp space/app.py space/imaging.py space/requirements.txt ArMaria/
cd ArMaria && git add . && git commit -m "ZeroGPU: enhance" && git push
```

El primer arranque descarga unos 58 GB (transformer 40,9 GB + text encoder 16,6 GB) y tarda varios minutos.

## Memoria: decisión pendiente

Qwen-Image-Edit-2511 en bf16 ocupa ~57,5 GB. ZeroGPU `large` (por defecto) tiene 48 GB de VRAM, así que **no cabe**. Por eso `app.py` usa por defecto `size="xlarge"` (96 GB), que **gasta el doble de cuota**: una llamada de 10 s cuenta como 20 s.

Variables del Space (Settings → Variables and secrets):

| Variable | Por defecto | Para qué |
|---|---|---|
| `GPU_SIZE` | `xlarge` | `large` solo si cuantizas el modelo (no incluido) |
| `GPU_DURATION` | `60` | Segundos máximos por llamada. Bájalo cuando midas |
| `USE_EXTRACT_OUTFIT` | `0` | `1` carga también el LoRA Extract-Outfit (sin probar combinado) |
| `EXTRACT_OUTFIT_WEIGHT` | `1.0` | Peso de ese LoRA |
| `SEED` | `0` | Semilla fija |

## Ajustar `GPU_DURATION`

Cada llamada escribe una línea en los logs del Space:

```
[enhance] size=1024x1024 steps=4 size_gpu=xlarge extract_outfit=False gpu_s=7.3 total_s=41.0
```

`gpu_s` es el tiempo de inferencia; `total_s` incluye la espera de cola y el traslado de pesos a la GPU. Pon `GPU_DURATION` en el mayor `total_s` razonable más un margen pequeño. Duraciones más cortas mejoran la prioridad en la cola.

## Comprobar la API

Con el Space en marcha: <https://mariacarreno-armaria.hf.space/gradio_api/info> debe listar el endpoint `/enhance` con una entrada de imagen y una salida de imagen. Esa respuesta es la referencia para el cliente de la PWA.
