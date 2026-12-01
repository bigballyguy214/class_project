# Nightlife Autopilot — Group 7

Flask app with one HTML page. Input preferences, get a sorted list of recommended establishments from [Litwee/Model](https://github.com/Litwee/Model) (predicted rating ≥ 7). Fitting stays in that repository.

```bash
export DATABASE_URL=postgresql://localhost:5432/v1_model
python3 seed.py
python3 app.py
```

Open http://localhost:8000.
