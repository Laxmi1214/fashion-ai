# DressCrush ML Service

This service is the local Python handoff for the fashion visualization pipeline.

Current stage:
- accepts the uploaded image path and styling brief from the Express backend
- creates a generated preview placeholder in `generated/`
- returns the generated image URL to the React app

Next stage:
- replace the placeholder copy step in `app.py` with real image-generation inference

Run locally:

```bash
pip install -r ml-service/requirements.txt
python ml-service/app.py
```
