# Cron Expression Explainer

Free, browser-only cron expression explainer from [Uo Automation Lab](https://payhip.com/UoAutomationLab).

Paste a 5-field cron expression to get a plain-English explanation, the next eight run times in a chosen timezone, and one-click exports to crontab, GitHub Actions, systemd timers, Kubernetes CronJobs, and Hermes JSON.

**Live:** https://kkkkkkooo999-cyber.github.io/cron-expression-explainer/

This is an independent tool. It is not affiliated with Make, Google, Microsoft, GitHub, Kubernetes, or any scheduler vendor.

## What changed in this reskin

The scheduling engine and export logic come from [cronscope](https://github.com/nguyenminhduc9988/cronscope) by Minh-Duc Nguyen (MIT). This repository keeps that license and adds:

- Uo Automation Lab branding and a new stylesheet
- SEO title, description, canonical URL, and structured data
- A “Get the AI skill pack” box that links the free Make.com sample first
- Extra timezone offsets, a short how-to section, and a trademark-safe feature list (the upstream comparison that named another commercial cron site was removed)

The original `js/cron-engine.js` is unchanged, and the original test file still passes.

## Run locally

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

```bash
node --test test/engine.test.mjs
```

## License

MIT. See [LICENSE](LICENSE). Copyright (c) 2026 Minh-Duc Nguyen; modifications Copyright (c) 2026 Uo Automation Lab.
