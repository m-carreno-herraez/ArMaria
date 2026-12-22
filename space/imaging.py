"""Preparación de la imagen de entrada. Sin dependencias de GPU, para poder probarla en local."""
from PIL import Image, ImageOps

MAX_SIDE = 1024  # lado largo máximo que se envía al modelo
MULTIPLE = 16  # el VAE de Qwen-Image trabaja con lados múltiplos de 16
BACKGROUND = (217, 217, 217)  # gris claro (#d9d9d9) para aplanar transparencias


def fit_size(width: int, height: int, max_side: int = MAX_SIDE, multiple: int = MULTIPLE) -> tuple[int, int]:
    """Reduce (nunca amplía) a `max_side` de lado largo y redondea a múltiplos de `multiple`.

    Como `max_side` es múltiplo de `multiple`, el redondeo nunca supera `max_side`.
    """
    if width <= 0 or height <= 0:
        raise ValueError("Dimensiones no válidas")
    scale = min(1.0, max_side / max(width, height))

    def snap(value: float) -> int:
        return max(multiple, round(value / multiple) * multiple)

    return snap(width * scale), snap(height * scale)


def prepare_input(image: Image.Image) -> Image.Image:
    """Corrige orientación EXIF, aplana transparencias sobre gris claro, pasa a RGB y limita a 1024 px."""
    image = ImageOps.exif_transpose(image)
    if image.mode in ("RGBA", "LA") or (image.mode == "P" and "transparency" in image.info):
        rgba = image.convert("RGBA")
        flat = Image.new("RGB", rgba.size, BACKGROUND)
        flat.paste(rgba, mask=rgba.getchannel("A"))
        image = flat
    elif image.mode != "RGB":
        image = image.convert("RGB")
    size = fit_size(*image.size)
    if size != image.size:
        image = image.resize(size, Image.Resampling.LANCZOS)
    return image
