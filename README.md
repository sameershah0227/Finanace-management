# My Finance

Private personal finance manager for cash, bank, daily records, audit notes, family allowances, and separate personal money.

## Run locally

```bash
npm install
cp .env.example .env.local
# fill in FINANCE_USER_ID, FINANCE_PASSWORD, and the Appwrite variables
npm run dev
```

Open http://localhost:3000. For iPhone, use Safari → Share → Add to Home Screen. The app uses a fixed bottom navigation, safe-area padding, and 16px form controls so the screen does not zoom when fields are focused.

## Environment variables

Never use `NEXT_PUBLIC_` for these values. They are server-only.

| Variable | Purpose |
| --- | --- |
| `FINANCE_USER_ID` | Login user ID |
| `FINANCE_PASSWORD` | Login password |
| `APPWRITE_ENDPOINT` | Defaults to `https://cloud.appwrite.io/v1` |
| `APPWRITE_PROJECT_ID` | Appwrite project ID |
| `APPWRITE_API_KEY` | Server API key with `storage.read` and `storage.write` |
| `APPWRITE_BUCKET_ID` | Defaults to `finance-manager` |
| `APPWRITE_FILE_ID` | Defaults to `finance-state` |

The Appwrite bucket and JSON state file are created automatically on first save. If Appwrite is not configured, the app still works with local browser storage and shows `Saved on this device`.

Add the same variables in **Vercel → Project Settings → Environment Variables**, then redeploy.

## Verification

```bash
npx tsc --noEmit
npm run build
```
