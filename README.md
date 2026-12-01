# Nightlife Autopilot — Group 7

Flask app with one HTML page. The page takes tonight’s preferences and shows venues the v1 model recommends (predicted rating ≥ 7). Fitting stays in the model repository.

```bash
export DATABASE_URL=postgresql://localhost:5432/v1_model
python3 seed.py
python3 app.py
```

Open http://localhost:8000.
