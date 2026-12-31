# PhytoGuard dashboard

A six-page React screen over this repository's own data and results. It reads one
JSON file, `src/data/phytoguard.json`, which `scripts/export_data.py` writes by
re-running the repo's loaders and models. Nothing here is a forecast.

From the repository root:

```text
npm install --prefix dashboard
python dashboard/scripts/export_data.py
npm run dev --prefix dashboard
```

Full notes, including how the parts fit together and the gaps found while
building it: [`docs/OVERVIEW.md`](../docs/OVERVIEW.md).
