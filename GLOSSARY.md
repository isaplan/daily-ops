# Daily Ops / Daily Briefing

Shared vocabulary for Daily Ops and the Daily Briefing manager surface. Implementation detail lives in ADRs and code — not here.

## Language

**Daily Briefing**:
A manager-facing surface for at-a-glance judgment of past targets and forward staffing/revenue plans against agreed win/okay/fail rules.
_Avoid_: Staff briefing canvas, €75/h board (informal nicknames)

**Manager**:
The primary Daily Briefing user who opens the landing for a multi-period KPI glance, then drills into a period for detail — not Finance seal workflow. Roster changes happen in **Eitje**, not inside Briefing.
_Avoid_: Floor lead (unless role is literally that), operator, user

**Workforce**:
The people on teams at locations. In Daily Briefing, **Workforce** is one page: planned vs actual roster + member profile (click row). Same people as Daily Ops Staff. Day slices reuse the Daily Ops day period nav (**Today · Yesterday · weekday −2…−7**); filters **Total · Van Kinsbergen · Bea** and **Total · Kitchen · Service · Management**.
_Avoid_: Personnel (old label), separate Hours/Staff sheets, free calendar picker; inventing a second period model

**Schedule (Workforce)**:
Planned vs actual roster for a day — planned hours/€ from Eitje planning, actual from Daily Ops labor reads; person · day · team/location rows with deltas. This *is* the Workforce page table.
_Avoid_: Live roster editor, attendance “planned” bucket (worked rows mislabeled as planned)

**Productivity**:
Revenue per worked hour (€/h). Headline **Total** = all venue revenue ÷ **production hours** (Kitchen + Service + Afwas). **Kitchen** = food ÷ (kitchen hours + ½ Afwas); **Service** = beverage ÷ (service hours + ½ Afwas). Management, Algemeen, Ziek, and Verlof are **not** in productivity hours. Planned uses planned hours; actual uses actual hours. Win/okay/fail scores **actual** €/h unless the view is forecast-only (then planned).
_Avoid_: Efficiency, output, €75 goal alone (that is a threshold, not the metric), diluting €/h with ziek/verlof/management hours

**Labor € Total / Labor % Total**:
**100% of hours and employer labor € registered** for the period — Kitchen + Service + Afwas + Management + Algemeen + Ziek + Verlof (+ any other registered team). No carve-outs. Labor % = that Total € ÷ revenue. Drawer may break out production vs non-production shares of Total.
_Avoid_: Floor-only “total”, kitchen+service-only labor %, hiding management/ziek/verlof from Total

**Afwas (50/50)**:
Afwas is **production**. On Kitchen/Service lines (and productivity K/S), attribute Afwas hours and € **50/50** into Kitchen and Service. Afwas still counts **once** inside Labor € Total.
_Avoid_: Dropping Afwas from Total, showing Afwas only as a third floor KPI on the glance card

**Results**:
Past / sealed (or closing) performance for a chosen period — the detailed day tables for what already happened.
_Avoid_: Actuals tab (ambiguous), history

**Forecast**:
Forward view of planned hours against expected revenue for a plan week — not sealed truth.
_Avoid_: Projection as SSOT, budget (Staff Org scenario budget is different)

**Summary**:
Condensed Daily Briefing view (KPIs + charts + insights). Results detail and Forecast detail hold the full day tables.
_Avoid_: Dashboard (Daily Ops dashboard is a different surface)

**Win / Okay / Fail**:
Traffic-light judgment of a KPI against editable thresholds (productivity €/h bands; labor % bands; revenue ±% vs a chosen compare baseline).
_Avoid_: Pass/fail only, RAG without named bands

**Daily Briefing (home)**:
Home of `/daily-briefing`: scrollspy **Total · Van Kinsbergen · Bea**, each with **Weather** first then **Today → Yesterday → This week → Last week → Next week**. Period cards use landscape KPI rows (number left · details right) and optional revenue sparklines. Weather tile frames effort/results/improvements. Click opens a **bottom drawer**; full page = Summary KPIs/charts + day tables (Results/Forecast detail). No separate Summary nav.
_Avoid_: Separate Summary page, side-panel chrome instead of Daily Ops bottom drawer

**Yesterday alert**:
Surface an alert when Yesterday has **any Fail** among Revenue / Productivity / Labor, **and/or** revenue moves **more than 5%** vs **avg 4 weeks** and/or vs **last week** same weekday/pattern. CTA is **copy-only** (“Improve Eitje roster to…”) until an Eitje roster URL exists — Briefing does not edit the roster.
_Avoid_: Silent yesterday, Briefing-as-roster-editor, fake deep-links

**Today (Briefing)**:
Open register day slice for who is working, hours spent, and productivity — drawn from Daily Ops live paths. Includes KPI tiles + venue cards + hourly **ordered vs paid** revenue bars. **No Break-even** and no Daily Ops PnL / profit-by-interval strip (accountant BE lags 14–21 days after month-end).
_Avoid_: Full Daily Ops dashboard embed, BE/PnL strip as briefing chrome

**Ordered vs paid (hourly)**:
Per clock hour, two revenue bars side by side: order-entry hour vs paid/closed-ticket hour (Bork aggregates + Eitje labor context as on Daily Ops hourly).
_Avoid_: Single blended hourly series as the only view

**Week scorecard**:
For a whole-week Results period, targets are **met** only when all three are Win: Revenue (vs main compare) · Productivity Total · Labor % Total. Any Okay/Fail = targets not met.
_Avoid_: Soft pass, majority win

**Expected revenue**:
Forward revenue used in Forecast — show **4w weekday average** (main), plus prior-period and last-year compares for context. Main Forecast/Results revenue win-loss baseline defaults to **avg last 4 weeks**.
_Avoid_: Sealed revenue, budget (Staff Org), inventing a fourth forecast pot

**Forecast in parameters**:
Plan is in parameters when **planned productivity ≥ productivity Win threshold** (default €75/h) and labor % uses the same Win/Okay/Fail bands as Results. Okay productivity is not “in parameters” for Forecast.
_Avoid_: Separate shadow thresholds except the explicit ≥ Win bar for Forecast productivity
