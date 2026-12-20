#!/usr/bin/env python3
"""Fill Bar Bea (BEA) 2026 Jul–Sep accounting P&L from Analyse screenshots.

Run: python3 scripts/fill-bea-2026-jul-sep-pnl.py
"""

from __future__ import annotations

import json
import urllib.request

BASE = "http://localhost:8080"

# Index 0=Jul, 1=Aug, 2=Sep. Costs positive; credits negative.

REV_FOOD = {
    "bier": [0, 0, 0],
    "snacks": [11515, 7502, 9315],
    "lunch": [2472, 3122, 239],
    "diner": [20338, 15082, 16316],
    "menus": [1326, 0, 1],
    "keukenOverig": [156, 364, 931],
}

REV_BEV = {
    "wijnen": [14460, 12563, 1385],
    "gedestilleerd": [29587, 30451, 30688],
    "cocktails": [10267, 9461, 11349],
    "cider": [1284, 1190, 1190],
    "hoogOverig": [0, 0, 0],
    "warmeDranken": [0, 0, 0],
    "speciaalbierFles": [1495, 1335, 1227],
    "speciaalbierTap": [17285, 16048, 16201],
    "tapPilsner": [12772, 10941, 12297],
    "koffieThee": [2399, 2148, 2616],
    "frisdranken": [8797, 8092, 5300],
    "alcoholVrij": [3902, 3562, 3366],
    "laagOverig": [0, 0, 2267],
    "loterij": [0, 0, 0],
    "overigeOpbrengsten": [0, 0, 0],
    "verkoopkortingen": [0, 0, 0],
    "nonFood": [0, 0, 0],
}

COGS_FOOD = {
    "keukenHoog": [260, 440, 262],
    "keukenLaag": [13030, 9253, 7875],
    "uitbesteed": [1455, 953, 1365],
}

COGS_BEV = {
    "bierenFles": [719, 799, 554],
    "bierenLaag": [176, 841, -170],
    "wijnen": [1942, 4923, 3030],
    "sterke": [5333, 4815, 3972],
    "speciaalFles": [70, 8494, 41],
    "speciaalTap": [10192, 5963, 8634],
    "pils": [7529, 406, 9285],
    "koffie": [558, 2290, 92],
    "fris": [2975, -214, 2068],
    "alcoholvrij": [1015, 680, 1559],
    "barOverigHoog": [0, -44, 0],
    "barOverige": [813, 0, 513],
    "inkoopkortingen": [0, 0, 0],
    "statiegeld": [0, 0, 0],
}

LABOR_LONEN = {
    "salarisBediening": [9095, 9409, 7668],
    "salarisKeuken": [3684, 4052, 3331],
    "salarisOverhead": [0, 0, 0],
    "inhuurFb": [17768, 14077, 0],
    "inhuurAfwas": [0, 0, 0],
    "inhuurStewarding": [1569, 1659, 0],
    "inhuurKeuken": [8574, 4558, 0],
    "inhuurOverhead": [0, 0, 0],
    # Residual → Lonen 36729 / 33218 / 34544 (doorberekende / vakantie / ziekengeld)
    "overigLonen": [-3961, -537, 23545],
}

LABOR_SOCIALE = [2386, 2464, 2073]
LABOR_PENSIOEN = [660, 686, 651]
LABOR_OVERIG = [0, 0, 0]

FIXED_OVERIGE = [26111, 22135, 22629]
FIXED_AFSCHRIJVING = [8916, 8916, 8916]
FIXED_FINANCIEEL = [6040, 6349, 8151]
FIXED_OPBRENGST = [0, 0, 0]


def pick(m: dict, i: int) -> dict:
    return {k: v[i] for k, v in m.items()}


def seal(row: dict) -> dict:
    food_lines = row["revenueFoodLines"]
    bev_lines = row["revenueBevLines"]
    cogs_food_lines = row["cogsFoodLines"]
    cogs_bev_lines = row["cogsBevLines"]
    lonen_lines = row["laborLonenLines"]

    revenue_food = sum(food_lines.values())
    revenue_bev = sum(bev_lines.values())
    cogs_food = sum(cogs_food_lines.values())
    cogs_bev = sum(cogs_bev_lines.values())
    labor_lonen = sum(lonen_lines.values())

    revenue = revenue_food + revenue_bev
    cogs = cogs_food + cogs_bev
    labor = labor_lonen + row["laborSocialeLasten"] + row["laborPensioen"] + row["laborOverig"]
    fixed = (
        row["fixedOverige"]
        + row["fixedAfschrijving"]
        + row["fixedFinancieel"]
        + row["fixedOpbrengstVorderingen"]
    )
    return {
        **row,
        "revenue": revenue,
        "revenueFood": revenue_food,
        "revenueBeverage": revenue_bev,
        "cogs": cogs,
        "cogsFood": cogs_food,
        "cogsBeverage": cogs_bev,
        "labor": labor,
        "laborLonen": labor_lonen,
        "fixed": fixed,
        "result": revenue - cogs - labor - fixed,
    }


def build_bea(i: int) -> dict:
    return seal(
        {
            "revenueFoodLines": pick(REV_FOOD, i),
            "revenueBevLines": pick(REV_BEV, i),
            "cogsFoodLines": pick(COGS_FOOD, i),
            "cogsBevLines": pick(COGS_BEV, i),
            "laborLonenLines": pick(LABOR_LONEN, i),
            "laborSocialeLasten": LABOR_SOCIALE[i],
            "laborPensioen": LABOR_PENSIOEN[i],
            "laborOverig": LABOR_OVERIG[i],
            "fixedOverige": FIXED_OVERIGE[i],
            "fixedAfschrijving": FIXED_AFSCHRIJVING[i],
            "fixedFinancieel": FIXED_FINANCIEEL[i],
            "fixedOpbrengstVorderingen": FIXED_OPBRENGST[i],
        }
    )


def get_month(month: int) -> dict:
    with urllib.request.urlopen(f"{BASE}/api/daily-ops/finance/pnl?year=2026&month={month}", timeout=60) as r:
        return json.load(r)


def put(periods: list) -> dict:
    req = urllib.request.Request(
        f"{BASE}/api/daily-ops/finance/pnl",
        data=json.dumps({"periods": periods, "refreshAssumptions": False}).encode(),
        headers={"content-type": "application/json"},
        method="PUT",
    )
    with urllib.request.urlopen(req, timeout=120) as r:
        return json.load(r)


def main() -> None:
    expected = {
        7: {"revenue": 138055, "cogs": 46067, "labor": 39775, "fixed": 41067, "result": 11146},
        8: {"revenue": 121861, "cogs": 39599, "labor": 36368, "fixed": 37400, "result": 8494},
        9: {"revenue": 114688, "cogs": 39080, "labor": 37268, "fixed": 39696, "result": -1356},
    }
    periods = []
    for i, month in enumerate([7, 8, 9]):
        data = get_month(month)
        venues = {l["key"]: l["row"] for l in data["lines"] if l["key"] != "combined"}
        bea = build_bea(i)
        exp = expected[month]
        for k, v in exp.items():
            if bea[k] != v:
                print(f"WARN m{month} {k}: got {bea[k]} expected {v}")
        venues["bea"] = {**venues.get("bea", {}), **bea}
        periods.append(
            {
                "year": 2026,
                "month": month,
                "venues": {
                    "vkb": venues["vkb"],
                    "bea": venues["bea"],
                    "lat": venues["lat"],
                },
            }
        )
        print(
            f"m{month} rev={bea['revenue']} cogs={bea['cogs']} labor={bea['labor']} "
            f"fixed={bea['fixed']} result={bea['result']}"
        )

    print("PUT", put(periods))


if __name__ == "__main__":
    main()
