# ScholarOps Mobile (React Native + Expo)

Expo SDK 58 · React Native 0.88 · TypeScript · Axios. A client for the same FastAPI contract as the web app (`src/types.ts` is copied from `frontend/src/types.ts`; keep them in sync).

Screens: API connection → Overview (health, model, recent statistics) · New prediction (19 fields loaded dynamically from `/v1/features`, integers submitted for numerical fields) · History (per-record delete, clear-all with typed `DELETE`, load more, pull to refresh) · Model details.

The API key is typed at runtime and held only in memory. Only the base URL may be preset via `EXPO_PUBLIC_API_BASE_URL`; **never put the key in an `EXPO_PUBLIC_` variable** (those are embedded in the bundle).

## Run

```powershell
# 1. Backend reachable from the phone (trusted local network only)
cd <repo root>
python -m uvicorn api.main:app --host 0.0.0.0 --port 8000

# 2. Mobile app
cd mobile
npm.cmd ci
npx.cmd expo start          # scan the QR code with Expo Go (SDK 58)
npx.cmd expo start --web    # browser fallback on http://localhost:8081
```

API base URL to enter on the connection screen:

| Where the app runs | URL |
|---|---|
| Android emulator | `http://10.0.2.2:8000` (the emulator's alias for the host machine) |
| Physical phone with Expo Go | `http://<computer-LAN-IP>:8000` (find it with `ipconfig`, IPv4 of the Wi-Fi adapter) |
| Browser (Expo web) | `http://127.0.0.1:8000` — the origin `http://localhost:8081` must be listed in `STUDENT_CORS_ORIGINS` |

Native apps are not subject to CORS; Expo web is.

## Windows Firewall

The first time Python listens on `0.0.0.0`, Windows asks whether to allow it — allow it on **Private** networks only. If no prompt appears, add a narrow inbound rule rather than disabling the firewall (elevated PowerShell):

```powershell
New-NetFirewallRule -DisplayName "ScholarOps API (LAN dev)" -Direction Inbound -Protocol TCP -LocalPort 8000 -Action Allow -Profile Private
# Remove after the demo:
Remove-NetFirewallRule -DisplayName "ScholarOps API (LAN dev)"
```

Make sure the Wi-Fi network is set to *Private*, do not use public Wi-Fi, and never port-forward the API to the internet. Plain HTTP is acceptable only for this local demo.

## Checks

```powershell
npm.cmd run typecheck     # tsc --noEmit
npx.cmd expo-doctor       # dependency/config compatibility
npx.cmd expo export --platform web   # bundling check
```
