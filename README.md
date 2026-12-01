# Nightlife Autopilot — Group 7

Flask API plus a React (Vite) frontend. Enter tonight’s preferences and get every venue scored by the fitted [Litwee/Model](https://github.com/Litwee/Model) / [V1_model](https://github.com/bigballyguy214/V1_model) coefficients. Recommend if predicted rating **≥ 7**. Fitting stays in the model repo. Venue rows come from the Railway Postgres `Project` database.

Live: https://app-production-421d9b9a.up.railway.app

## Setup

```bash
git clone https://github.com/bigballyguy214/class_project.git
cd class_project
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

On Windows: `.\.venv\Scripts\activate`.

Create a local `.env` (gitignored) with the Railway database URL. Ask a teammate for `DATABASE_URL`; do not commit it.

```
DATABASE_URL=postgresql://USER:PASSWORD@HOST:PORT/Project
```

## Run locally

Use two terminals.

Backend:

```bash
python3 app.py
```

Frontend:

```bash
cd frontend && npm install && npm run dev
```

Open the Vite URL (http://localhost:5173), fill the form, and click Recommend. Vite proxies `/api` to the Flask app on port 8000.
Stop each server with `Ctrl+C`.

## Deploy

Railway builds from `Dockerfile`. Set `DATABASE_URL` on the app service (internal Postgres host, database name `Project`). The image must not include `.env`.
