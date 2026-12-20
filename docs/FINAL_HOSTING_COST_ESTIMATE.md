# Hosting decision • 20 December 2026

**Actual expenditure LKR 0.** The LKR 25,000 startup budget can cover a limited rehearsal under these assumptions. It does not cover a full first year even at the smaller paid configuration. Do not activate billing.

## Planning model in USD

|Component|Minimum private trial candidate|Higher capacity candidate|
|---|---:|---:|
|One paid Render process|7.00 for 512 MB|25.00 for 2 GB|
|Persistent private disk|0.25 for 1 GB|0.50 for 2 GB|
|Neon compute|0 within Free|10.60 for 100 CU-hours Launch|
|Neon database storage|0 within Free|0.35 for 1 GB|
|Neon restore history|0 limited|0.20 for assumed 1 GB-month|
|Independent encrypted backup allowance|0.07|0.07|
|Built-in monitoring and operator checks|0 incremental assumed|0 incremental assumed|
|Monthly subtotal|7.32|36.72|
|Twelve months|87.84|440.64|
|First year with illustrative .com registration|99.65|452.45|
|First month with registration, LKR including reserve|7,260|18,417|
|First year, LKR including reserve|37,817|171,705|

The trial needs no domain purchase. At a planning rate of LKR 330/USD and 15% combined contingency, budget about LKR 2,778 or 13,935 for one month without a domain. This is a sensitivity assumption, not a live exchange rate or statutory tax. Confirm card settlement, bank fees and invoice taxes against [CBSL indicative rates](https://www.cbsl.gov.lk/en/rates-and-indicators/exchange-rates/daily-indicative-usd-spot-exchange-rates) and checkout. Use an explicit owner-approved spending ceiling and alerts. If an enforceable spending limit is essential and unavailable, do not activate. Review a shutdown and disk retention plan before the trial. Billing may continue for idle resources.

## Inputs and exclusions

- [Render private compute and disk examples](https://render.com/hosting/mysql) and [pricing](https://render.com/pricing) support the compute tiers and $0.25/GB-month. Reconfirm SKU, region and resource eligibility. The 512 MB process must pass concurrent upload, Sharp, Argon2 and startup memory tests. The larger process offers headroom and paid database capacity. Neither is high availability. Both assume a single instance and no overlap with a second web service. Budget separate overlapping compute and disks during cutover if required.
- [Render plan comparison](https://render.com/articles/render-hobby-vs-pro-vs-scale) lists Hobby at no workspace fee with 5 GB outbound then $0.15/GB. An extra 20 GB costs $3. Builds, logs, alert integrations and other traffic may incur additional charges. No paid monitoring assumed. Confirm actual notifications and retention before public release. [Web-service IP rules](https://render.com/docs/inbound-ip-rules) require Scale or Enterprise. Scale alone at $499/month exceeds the startup budget. Neither modeled tier buys that feature.
- [Neon plans](https://neon.com/docs/introduction/plans) and [pricing](https://neon.com/pricing) list Free at 100 CU-hours, 1 GB storage and 5 GB transfer per project with limited restore history. Launch is usage based at $0.106/CU-hour and $0.35/GB-month plus history and overages. Another 100 CU-hours costs $10.60. Frequent readiness polling can prevent sleep. Recheck regional transfer allowance and caps. Free is conditional on measured usage and backup requirements.
- [Backblaze B2 reference](https://www.backblaze.com/cloud-storage/pricing) at $6.95/TB-month gives approximately $0.07 for 10 GB before discounts. Projected backup bytes, request fees and recovery egress need measurement. Egress above the applicable free multiple may cost $0.01/GB. This is an independent storage estimate only. No provider selected or account authorized.
- [Porkbun non-premium .com pricing](https://porkbun.com/products/domains/com) showed $11.81 registration and $11.81 annual renewal. First registration paid once, renewal billed each following year. No availability check, reservation, DNS change or guaranteed price. Business email, legal review, premium domains, paid ingress and external engineering are excluded. No separate certificate fee modeled under [Render managed TLS](https://render.com/docs/custom-domains).

Recommend a time-limited isolated private-service rehearsal first. Reprice before any web service, public access or domain purchase. No secure low-cost public browser ingress has been established.
