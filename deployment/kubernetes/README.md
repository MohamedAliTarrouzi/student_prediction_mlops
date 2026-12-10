# Local Kubernetes (kind)

Minimal deployment of ScholarOps to a local kind cluster: API Deployment (1 replica, `Recreate`), web Deployment, ClusterIP Services, a ConfigMap, a Secret created from the shell (template only in Git), a PVC for SQLite history, startup/readiness/liveness probes, resource requests/limits and non-root security contexts.

**One API replica on purpose.** History is a single SQLite file on a ReadWriteOnce volume. More replicas would each need their own volume, so their histories would diverge; scaling requires a shared database (e.g. PostgreSQL) first.

The model is not baked into any image: the exported, checksummed champion package (`python -m scripts.export_champion`) is mounted from the host into the kind node and then read-only into the pod.

## Run (PowerShell, from this folder)

```powershell
# Prerequisites: Docker Desktop running; images built (docker compose build from the repo root);
# deployment/model/champion_v1 exported.
(Get-Content kind-config.template.yaml) -replace '__REPO__', ((Resolve-Path ../..).Path -replace '\\','/') | Set-Content -Encoding utf8 kind-config.yaml
kind create cluster --config kind-config.yaml --wait 120s
kind load docker-image scholarops-api:local scholarops-web:local --name scholarops

kubectl apply -f namespace.yaml -f configmap.yaml
$key = (Get-Content ../../.env | Select-String '^STUDENT_API_KEY=').Line.Split('=',2)[1]
kubectl -n scholarops create secret generic scholarops-api-secret --from-literal=STUDENT_API_KEY=$key
Remove-Variable key
kubectl apply -f api.yaml -f web.yaml
kubectl -n scholarops rollout status deploy/scholarops-api
kubectl -n scholarops get pods,svc,pvc

# Access (two terminals). The web image built by Compose calls the API at localhost:8002.
kubectl -n scholarops port-forward svc/scholarops-api 8002:8000
kubectl -n scholarops port-forward svc/scholarops-web 8088:8080   # http://localhost:8088
```

Stop `docker compose` first if it already uses ports 8002/8088.

Pod recovery demo:

```powershell
kubectl -n scholarops delete pod -l app=scholarops-api
kubectl -n scholarops get pods -w          # a new pod becomes Ready; history is kept on the PVC
```

Tear down: `kind delete cluster --name scholarops`.

## Verified on 10 December 2026

kind v0.33.0, kubectl v1.34.1, Docker 28.5.2. Both pods reached Ready; the API logged `Loading exported model package ... version 1`. Through `port-forward`: health OK, reference prediction `69.02486979834691` (difference 0.0), single delete 204 then 404, clear without confirmation 422, clear 200, unauthenticated 401. After deleting the API pod, the replacement pod returned the same history record from the PVC. The web service returned HTTP 200.
