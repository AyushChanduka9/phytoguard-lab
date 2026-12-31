# PhytoGuard site

A landing page and six pages over this repository's own data and results. They read
one file, `src/data/phytoguard.json`, which `scripts/export_data.py` writes by running
the repo's loaders and models again. Nothing here is a forecast.

From the repository root:

```text
npm install --prefix dashboard
npm run dev --prefix dashboard
```

Then open <http://localhost:5173>. It is laid out for a laptop or a projector.

How the parts fit together, the rules the pages keep and the known gaps are in
[`docs/OVERVIEW.md`](../docs/OVERVIEW.md).
