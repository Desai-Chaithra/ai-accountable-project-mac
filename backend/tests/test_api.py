"""Read endpoints: lists, search, sorting, details and the error shape."""

from __future__ import annotations

from app import db
from app.services.search import apply_sort
from app.tables import deals
from sqlalchemy import select


def test_health(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_organizations_list_includes_counts(client):
    body = client.get("/api/organizations").json()
    assert body["total"] == 12
    northwind = next(item for item in body["items"] if item["name"] == "Northwind Retail")
    assert northwind["contact_count"] == 3
    assert northwind["deal_count"] == 3


def test_organization_search_is_case_insensitive(client):
    body = client.get("/api/organizations", params={"q": "HELIX"}).json()
    assert [item["name"] for item in body["items"]] == ["Helix Manufacturing"]


def test_organization_sort_by_industry_both_directions(client):
    ascending = client.get("/api/organizations", params={"sort": "industry"}).json()["items"]
    descending = client.get(
        "/api/organizations", params={"sort": "industry", "dir": "desc"}
    ).json()["items"]
    assert ascending[0]["industry"] <= ascending[-1]["industry"]
    assert descending[0]["industry"] >= descending[-1]["industry"]


def test_like_wildcards_are_escaped(client):
    assert client.get("/api/organizations", params={"q": "%"}).json()["total"] == 0
    assert client.get("/api/organizations", params={"q": "_"}).json()["total"] == 0


def test_unknown_sort_is_rejected_with_422(client):
    response = client.get("/api/organizations", params={"sort": "notes;drop table"})
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "validation_error"
    assert "sort" in response.json()["error"]["fields"]


def test_search_only_matches_the_name_and_related_organization(client):
    # R2.1: a record's name plus its related organization's name, nothing else.
    assert client.get("/api/organizations", params={"q": "Healthcare"}).json()["total"] == 0
    assert client.get("/api/organizations", params={"q": "northwind.example"}).json()["total"] == 0
    assert client.get("/api/contacts", params={"q": "priya@northwind.example"}).json()["total"] == 0


def test_organization_detail_lists_contacts_and_deals(client):
    body = client.get("/api/organizations/1").json()
    assert body["organization"]["name"] == "Northwind Retail"
    assert {item["name"] for item in body["contacts"]} == {"Priya Nair", "Noah Patel", "Lucas Meyer"}
    assert {item["name"] for item in body["deals"]} == {
        "CRM rollout",
        "Website rebuild",
        "Mobile app phase 2",
    }


def test_missing_records_return_the_error_shape(client):
    for path in ("/api/organizations/999", "/api/contacts/999", "/api/deals/999"):
        response = client.get(path)
        assert response.status_code == 404
        body = response.json()
        assert body["error"]["code"] == "not_found"
        assert set(body["error"]) == {"code", "message", "fields", "details"}


def test_contacts_search_their_organization(client):
    body = client.get("/api/contacts", params={"q": "solstice"}).json()
    names = {item["name"] for item in body["items"]}
    assert names == {"Grace Kim", "Daniel Cho"}


def test_contacts_status_filter(client):
    body = client.get("/api/contacts", params={"status": "customer"}).json()
    assert body["total"] > 0
    assert {item["status"] for item in body["items"]} == {"customer"}


def test_contacts_sort_by_status(client):
    items = client.get("/api/contacts", params={"sort": "status"}).json()["items"]
    statuses = [item["status"] for item in items]
    assert statuses == sorted(statuses)


def test_deals_search_their_organization_not_their_contact(client):
    by_org = client.get("/api/deals", params={"q": "solstice"}).json()["items"]
    assert {item["name"] for item in by_org} == {
        "Cloud migration",
        "Commerce replatform",
        "Partner portal",
    }
    by_contact = client.get("/api/deals", params={"q": "Grace Kim"}).json()["items"]
    assert by_contact == []


def test_deals_sort_by_value(client):
    rising = client.get("/api/deals", params={"sort": "value_cents"}).json()["items"]
    values = [item["value_cents"] for item in rising]
    assert values == sorted(values)
    falling = client.get(
        "/api/deals", params={"sort": "value_cents", "dir": "desc"}
    ).json()["items"]
    assert [item["value_cents"] for item in falling] == sorted(values, reverse=True)


def test_deals_sort_by_stage_uses_pipeline_order(client):
    items = client.get("/api/deals", params={"sort": "stage"}).json()["items"]
    order = ["new", "qualified", "proposal", "negotiation", "won", "lost"]
    ranks = [order.index(item["stage"]) for item in items]
    assert ranks == sorted(ranks)


def test_late_badge_only_for_open_deals_past_close(client):
    items = client.get("/api/deals").json()["items"]
    late = [item for item in items if item["late"]]
    assert len(late) == 3
    assert all(item["stage"] not in ("won", "lost") for item in late)
    assert all(item["close_date"] < "2026-12-10" for item in late)


def test_rows_without_an_organization_sort_last_both_ways(client):
    for direction in ("asc", "desc"):
        with db.connect() as connection:
            from app.services.records import contact_select, org_alias

            statement = apply_sort(
                contact_select(),
                "organization",
                direction,
                {"organization": org_alias.c.name},
                "organization",
                null_column=org_alias.c.name,
            )
            rows = connection.execute(statement).all()
        null_positions = [index for index, row in enumerate(rows) if row.organization_id is None]
        assert null_positions == [len(rows) - 2, len(rows) - 1]


def test_pipeline_has_six_columns_with_ordered_cards(client):
    body = client.get("/api/pipeline").json()
    assert [column["stage"] for column in body["columns"]] == [
        "new",
        "qualified",
        "proposal",
        "negotiation",
        "won",
        "lost",
    ]
    for column in body["columns"]:
        positions = [card["position"] for card in column["cards"]]
        assert positions == list(range(len(positions)))
        assert column["count"] == len(column["cards"])
    assert body["totals"]["open_count"] == 21


def test_pipeline_totals_match_the_dashboard(client):
    board = client.get("/api/pipeline").json()["totals"]
    card = client.get("/api/dashboard").json()
    assert board["open_pipeline_cents"] == card["open_pipeline_cents"]
    assert board["open_expected_cents"] == card["open_expected_cents"]
    assert board["open_count"] == card["open_count"]


def test_pipeline_column_totals_exclude_closed_expected_revenue(client):
    body = client.get("/api/pipeline").json()
    columns = {column["stage"]: column for column in body["columns"]}
    assert columns["won"]["expected_cents"] == 0
    assert columns["lost"]["expected_cents"] == 0
    assert columns["won"]["value_cents"] > 0


def test_dashboard_months_cover_twelve_months(client):
    body = client.get("/api/dashboard").json()
    assert len(body["months"]) == 12
    assert body["months"][-1]["month"] == "2026-12"
    assert body["months"][0]["month"] == "2026-01"


def test_dashboard_revenue_matches_won_deals_in_the_window(client):
    from app import db
    from sqlalchemy import func

    with db.connect() as connection:
        expected = connection.execute(
            select(func.coalesce(func.sum(deals.c.value_cents), 0)).where(
                deals.c.stage == "won",
                deals.c.close_date >= "2026-01-01",
                deals.c.close_date < "2027-01-01",
            )
        ).scalar_one()
    body = client.get("/api/dashboard").json()
    assert body["revenue_won_cents"] == expected
    assert sum(month["revenue_cents"] for month in body["months"]) == expected


def test_dashboard_expected_revenue_is_rounded_once(client):
    from app import db
    from sqlalchemy import func

    with db.connect() as connection:
        weighted = connection.execute(
            select(func.sum(deals.c.value_cents * deals.c.probability)).where(
                deals.c.stage.not_in(["won", "lost"])
            )
        ).scalar_one()
    body = client.get("/api/dashboard").json()
    assert body["open_expected_cents"] == round(weighted / 100)


def test_dashboard_funnel_includes_closed_stages(client):
    body = client.get("/api/dashboard").json()
    stages = {row["stage"]: row for row in body["funnel"]}
    assert stages["won"]["count"] == 8
    assert stages["lost"]["count"] == 3
    assert stages["won"]["expected_cents"] == 0


def test_dashboard_recent_is_ten_newest_and_never_in_the_future(client):
    body = client.get("/api/dashboard").json()
    assert len(body["recent"]) == 10
    dates = [event["occurred_on"] for event in body["recent"]]
    assert dates == sorted(dates, reverse=True)
    assert all(value <= "2026-12-10" for value in dates)
    assert any(event["kind"] == "stage" for event in body["recent"])


def test_dashboard_follow_ups_split_correctly(client):
    body = client.get("/api/dashboard").json()["follow_ups"]
    assert len(body["overdue"]) == 3
    assert len(body["upcoming"]) == 3
    assert all(item["overdue"] for item in body["overdue"])
    assert all(not item["overdue"] for item in body["upcoming"])
    assert all("2026-12-10" <= item["due_on"] <= "2026-12-17" for item in body["upcoming"])


def test_options(client):
    orgs = client.get("/api/options/organizations").json()["items"]
    people = client.get("/api/options/contacts").json()["items"]
    assert len(orgs) == 12
    assert len(people) == 26
    theodore = next(person for person in people if person["name"] == "Theo Martin")
    assert theodore["organization_id"] is None
