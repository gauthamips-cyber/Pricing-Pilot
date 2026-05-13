# Updating the dashboard from SharePoint

The dashboard reads its cohort data from `public/cohorts.csv`. To refresh the dashboard with new SharePoint data:

1. Open the cohort workbook in SharePoint.
2. **File → Save As → CSV UTF-8 (Comma delimited)** and name the file `cohorts.csv`.
3. Replace `public/cohorts.csv` in this repo with the new file (drag-drop in Finder, or `git add public/cohorts.csv && git commit`).
4. Reload the dashboard (or click the **↻ Refresh** button in the header). New rows appear immediately — no rebuild needed in `npm run dev`.

## CSV format

The first row is the header. Column order must match exactly:

```
loc,struct,state,zone,age,model,fuel,txn,ncb,currDisc,odGwpFull,tpGwp,odSlrAtFull,tpSlr,bsePct,commPct
```

| Column | Type | Notes |
|---|---|---|
| `loc` | string | City / location |
| `struct` | string | `Metro`, `Tier-1`, `Tier-2` |
| `state` | string | Indian state / UT |
| `zone` | string | `North`, `South`, `East`, `West`, `Central` |
| `age` | string | Vehicle age bucket, e.g. `0-1`, `1-3`, `3-5`, `5-7` |
| `model` | string | Vehicle model |
| `fuel` | string | `Petrol`, `Electric`, … |
| `txn` | string | `New` or `Renewal` |
| `ncb` | string | Display string with `%`, e.g. `0%`, `20%`, `45%` |
| `currDisc` | number | Current discount as decimal, e.g. `0.45` for 45% |
| `odGwpFull` | number | OD GWP at full tariff, **INR Crores** |
| `tpGwp` | number | TP GWP, **INR Crores** |
| `odSlrAtFull` | number | OD SLR at full tariff, ratio 0–1 |
| `tpSlr` | number | TP SLR, ratio 0–1 |
| `bsePct` | number | BSE expense ratio, 0–1 (typically `0.06`) |
| `commPct` | number | Commission rate, 0–1 |

Do not include commas inside string fields — the parser is intentionally minimal. Use `Bengaluru` not `Bengaluru, KA`.

## Future: Azure Databricks

When the pilot moves off the static export, replace `loadCohorts()` in `motor_uw_dashboard.jsx` (see the `// TODO: swap for Databricks` comment) with a call to your Databricks SQL endpoint returning rows in the same column order. Nothing else in the dashboard needs to change.
