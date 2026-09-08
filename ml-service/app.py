from __future__ import annotations

import os
import shutil
from pathlib import Path
from uuid import uuid4

from flask import Flask, jsonify, request
from huggingface_hub import InferenceClient
from dotenv import load_dotenv


PROJECT_ROOT = Path(__file__).resolve().parent.parent
GENERATED_DIR = PROJECT_ROOT / "generated"

GENERATED_DIR.mkdir(parents=True, exist_ok=True)
load_dotenv(PROJECT_ROOT / ".env")

app = Flask(__name__)
HF_TOKEN = os.environ.get("HF_TOKEN", "").strip()
HF_IMAGE_MODEL = os.environ.get("HF_IMAGE_MODEL", "black-forest-labs/FLUX.1-dev").strip()
HF_PROVIDER = os.environ.get("HF_PROVIDER", "").strip()


@app.get("/health")
def health():
    return jsonify({"ok": True, "service": "dresscrush-ml-service"})


@app.post("/virtual-tryon")
def virtual_try_on():
    payload = request.get_json(silent=True) or {}
    image_path = Path(str(payload.get("image_path", ""))).resolve()
    image_name = str(payload.get("image_name", "")).strip() or "upload.jpg"
    garment_path = Path(str(payload.get("garment_path", ""))).resolve()
    garment_name = str(payload.get("garment_name", "")).strip() or "garment.jpg"
    garment_source = str(payload.get("garment_source", "")).strip() or "garments"
    style_prompt = str(payload.get("style_prompt", "")).strip()

    if not image_path.exists():
        return jsonify({"error": f"Uploaded image not found: {image_name}"}), 400

    if not garment_path.exists():
        return jsonify({"error": f"Garment image not found: {garment_name}"}), 400

    # Stage-1 stub: copy the uploaded image into generated/ so the UI can show
    # the full handoff flow before the IDM-VTON model is integrated.
    output_extension = image_path.suffix or ".jpg"
    output_name = f"tryon-preview-{uuid4().hex[:10]}{output_extension}"
    output_path = GENERATED_DIR / output_name
    shutil.copy2(image_path, output_path)

    return jsonify(
        {
            "status": "preview-ready",
            "generated_image_url": f"/generated/{output_name}",
            "generated_image_name": output_name,
            "prompt": style_prompt,
            "provider": "local-ml-service-stub",
            "garment_image_url": f"/{'uploads' if garment_source == 'uploads' else 'garments'}/{garment_name}",
            "garment_image_name": garment_name,
        }
    )


@app.post("/generate-look")
def generate_look():
    payload = request.get_json(silent=True) or {}
    image_path = Path(str(payload.get("image_path", ""))).resolve()
    image_name = str(payload.get("image_name", "")).strip() or "upload.jpg"
    prompt = str(payload.get("prompt", "")).strip()

    if not image_path.exists():
        return jsonify({"error": f"Uploaded image not found: {image_name}"}), 400

    if HF_TOKEN:
        try:
            client_kwargs = {"api_key": HF_TOKEN}
            if HF_PROVIDER:
                client_kwargs["provider"] = HF_PROVIDER

            client = InferenceClient(**client_kwargs)
            image = client.text_to_image(
                prompt,
                model=HF_IMAGE_MODEL,
                height=1024,
                width=768,
                guidance_scale=3.5,
                num_inference_steps=40,
            )

            output_name = f"generated-look-{uuid4().hex[:10]}.png"
            output_path = GENERATED_DIR / output_name
            image.save(output_path)

            return jsonify(
                {
                    "status": "image-generated",
                    "generated_image_url": f"/generated/{output_name}",
                    "generated_image_name": output_name,
                    "prompt": prompt,
                    "provider": f"huggingface:{HF_PROVIDER or 'default'}",
                }
            )
        except Exception as error:  # pragma: no cover - external service guard
            print(f"FLUX generation failed: {error}")
            return jsonify(
                {
                    "status": "provider-error",
                    "generated_image_url": "",
                    "generated_image_name": "",
                    "prompt": prompt,
                    "provider": f"huggingface:{HF_PROVIDER or 'default'}",
                    "error": str(error),
                }
            ), 502

    # Fallback stub: copy the uploaded image into generated/ so the website can
    # still show the full pipeline before the HF token/model access is added.
    output_extension = image_path.suffix or ".jpg"
    output_name = f"generated-look-{uuid4().hex[:10]}{output_extension}"
    output_path = GENERATED_DIR / output_name
    shutil.copy2(image_path, output_path)

    return jsonify(
        {
            "status": "preview-ready",
            "generated_image_url": f"/generated/{output_name}",
            "generated_image_name": output_name,
            "prompt": prompt,
            "provider": "local-ml-service-flux-stub",
        }
    )


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=8001, debug=True)
