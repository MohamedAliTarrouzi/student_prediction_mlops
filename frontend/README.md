# ScholarOps web workspace

React and TypeScript client for the Student Performance MLOps API. Connect with the locally configured API key to review the registered model, submit a student profile and browse saved predictions. The browser keeps the key and unfinished profile in memory for the active session.

## Local launch

Use the existing MLflow store containing the approved champion and its model artifacts. Start MLflow from the repository root if it is not already running. In PowerShell, the examples use the repository virtual environment.

```powershell
.\.venv\Scripts\mlflow.exe server --backend-store-uri sqlite:///database/mlflow.db --artifacts-destination ./mlartifacts --host 127.0.0.1 --port 5000
```

In another terminal at the repository root, configure the root `.env` using the root `.env.example`. Ensure `STUDENT_CORS_ORIGINS` includes `http://localhost:5173` and `MLFLOW_TRACKING_URI` points to the existing registry.

```powershell
.\.venv\Scripts\python.exe -m uvicorn api.main:app --host 127.0.0.1 --port 8000
```

In a third terminal, start Vite.

```powershell
cd frontend
npm.cmd ci
npm.cmd run dev
```

Open [the workspace](http://localhost:5173) and enter the configured backend key. To use a different API URL, copy the frontend `.env.example` to `.env.local` and set `VITE_API_BASE_URL`. Vite exposes this URL to the browser. Enter the API key through the connection screen.

## Checks

```powershell
npm.cmd run build
npm.cmd run lint
npm.cmd run test
```

Component tests mock HTTP responses and do not require MLflow or SQLite. The dashboard summarizes up to 20 retrieved records. The history endpoint returns no total count, so pagination uses an additional record to determine whether a next page is available. The charts describe saved predictions and inference timings. Model accuracy requires labeled evaluation data.
