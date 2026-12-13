"""Write endpoints and the rules they enforce."""

from __future__ import annotations

from app import db
from app.tables import activities, deal_stage_changes, deals
from sqlalchemy import func, select


def deal_row(deal_id: int):
    with db.connect() as connection:
        return connection.execute(select(deals).where(deals.c.id == deal_id)).one()


def changes(deal_id: int):
    with db.connect() as connection:
        return connection.execute(
            select(deal_stage_changes)
            .where(deal_stage_changes.c.deal_id == deal_id)
            .order_by(deal_stage_changes.c.id)
        ).all()


def count(table) -> int:
    with db.connect() as connection:
        return connection.execute(select(func.count()).select_from(table)).scalar_one()


def new_deal(**overrides) -> dict:
    payload = {
        "name": "Test deal",
        "organization_id": 1,
        "main_contact_id": 1,
        "stage": "qualified",
        "value_cents": 5000000,
        "close_date": "2027-03-01",
    }
    payload.update(overrides)
    return payload


# --------------------------------------------------------------------- creating


def test_create_deal_lands_at_the_top_of_its_column(client):
    before = client.get("/api/pipeline").json()
    new_count = next(c for c in before["columns"] if c["stage"] == "qualified")["count"]
    response = client.post("/api/deals", json=new_deal())
    assert response.status_code == 201
    created = response.json()
    assert created["position"] == 0
    assert created["probability"] == 25
    after = client.get("/api/pipeline").json()
    column = next(c for c in after["columns"] if c["stage"] == "qualified")
    assert column["count"] == new_count + 1
    assert column["cards"][0]["id"] == created["id"]
    assert [card["position"] for card in column["cards"]] == list(range(column["count"]))


def test_create_ignores_a_typed_probability_and_uses_the_stage_default(client):
    created = client.post("/api/deals", json=new_deal(probability=60)).json()
    assert created["probability"] == 25


def test_create_writes_one_creation_entry(client):
    created = client.post("/api/deals", json=new_deal()).json()
    history = changes(created["id"])
    assert len(history) == 1
    assert history[0].from_stage is None
    assert history[0].to_stage == "qualified"


def test_create_into_won_sets_the_close_date_to_today(client):
    created = client.post("/api/deals", json=new_deal(stage="won")).json()
    assert created["close_date"] == "2026-12-10"
    assert created["probability"] == 100


def test_create_rejects_a_missing_contact(client):
    response = client.post("/api/deals", json=new_deal(main_contact_id=999))
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "validation_error"
    assert "main_contact_id" in response.json()["error"]["fields"]


def test_a_rejected_create_writes_nothing(client):
    before = count(deals)
    before_changes = count(deal_stage_changes)
    client.post("/api/deals", json=new_deal(main_contact_id=999))
    assert count(deals) == before
    assert count(deal_stage_changes) == before_changes


def test_name_is_required(client):
    response = client.post("/api/deals", json=new_deal(name="   "))
    assert response.status_code == 422
    assert response.json()["error"]["fields"]["name"] == "A name is required."


# ---------------------------------------------------------------------- editing


def test_editing_fields_does_not_write_a_stage_entry(client):
    before = len(changes(1))
    response = client.patch("/api/deals/1", json={"name": "CRM rollout phase 2"})
    assert response.status_code == 200
    assert response.json()["name"] == "CRM rollout phase 2"
    assert len(changes(1)) == before
    assert deal_row(1).probability == 100


def test_a_hand_typed_probability_survives_a_field_edit(client):
    client.patch("/api/deals/12", json={"probability": 60})
    client.patch("/api/deals/12", json={"name": "Data warehouse pilot v2"})
    assert deal_row(12).probability == 60


def test_stage_change_applies_the_stage_probability(client):
    client.patch("/api/deals/12", json={"probability": 60})
    response = client.patch("/api/deals/12", json={"stage": "proposal"})
    assert response.status_code == 200
    assert response.json()["probability"] == 50
    history = changes(12)
    assert history[-1].from_stage == "qualified"
    assert history[-1].to_stage == "proposal"


def test_patching_stage_and_probability_together_uses_the_stage_probability(client):
    response = client.patch("/api/deals/12", json={"stage": "negotiation", "probability": 12})
    assert response.json()["probability"] == 75


def test_moving_to_won_sets_today_and_writes_one_entry(client):
    response = client.patch("/api/deals/12", json={"stage": "won"})
    body = response.json()
    assert body["close_date"] == "2026-12-10"
    assert body["probability"] == 100
    assert body["stage"] == "won"
    history = changes(12)
    assert history[-1].to_stage == "won"


def test_moving_out_of_won_keeps_the_close_date(client):
    client.patch("/api/deals/13", json={"stage": "won"})
    won_row = deal_row(13)
    assert won_row.close_date == "2026-12-10"
    client.patch("/api/deals/13", json={"stage": "negotiation"})
    assert deal_row(13).close_date == "2026-12-10"
    assert deal_row(13).probability == 75


def test_a_close_date_edited_with_an_open_stage_change_is_kept(client):
    response = client.patch(
        "/api/deals/12",
        json={"stage": "proposal", "close_date": "2027-05-01"},
    )
    assert response.status_code == 200
    assert response.json()["stage"] == "proposal"
    assert response.json()["close_date"] == "2027-05-01"


def test_moving_to_won_still_forces_today_even_with_a_close_date(client):
    response = client.patch(
        "/api/deals/12",
        json={"stage": "won", "close_date": "2027-05-01"},
    )
    assert response.json()["close_date"] == "2026-12-10"


def test_editing_unknown_deal_is_404(client):
    response = client.patch("/api/deals/999", json={"name": "Nothing"})
    assert response.status_code == 404


# ----------------------------------------------------------------------- moving


def test_move_between_columns_changes_stage_position_and_both_column_totals(client):
    before = {
        column["stage"]: column for column in client.get("/api/pipeline").json()["columns"]
    }
    response = client.patch("/api/deals/12/move", json={"stage": "proposal", "index": 1})
    assert response.status_code == 200
    body = response.json()
    assert body["deal"]["stage"] == "proposal"
    assert body["deal"]["probability"] == 50
    assert body["deal"]["position"] == 1
    assert body["totals"]["from"]["count"] == before["qualified"]["count"] - 1
    assert body["totals"]["to"]["count"] == before["proposal"]["count"] + 1
    assert body["totals"]["from"]["value_cents"] == before["qualified"]["value_cents"] - 7200000
    assert body["totals"]["to"]["value_cents"] == before["proposal"]["value_cents"] + 7200000


def test_move_to_won_returns_both_column_totals(client):
    before = {
        column["stage"]: column for column in client.get("/api/pipeline").json()["columns"]
    }
    moved = client.patch("/api/deals/12/move", json={"stage": "won", "index": 0}).json()
    assert moved["deal"]["close_date"] == "2026-12-10"
    assert moved["totals"]["from"]["count"] == before["qualified"]["count"] - 1
    assert moved["totals"]["to"]["count"] == before["won"]["count"] + 1
    assert moved["totals"]["to"]["value_cents"] == before["won"]["value_cents"] + 7200000
    assert moved["totals"]["to"]["expected_cents"] == 0


def test_move_within_a_column_reorders_without_a_stage_entry(client):
    before = len(changes(12))
    response = client.patch("/api/deals/12/move", json={"stage": "qualified", "index": 0})
    body = response.json()
    assert body["deal"]["probability"] == 25
    assert len(changes(12)) == before
    board = client.get("/api/pipeline").json()
    column = next(c for c in board["columns"] if c["stage"] == "qualified")
    assert column["cards"][0]["id"] == 12


def test_move_to_the_same_position_writes_nothing(client):
    before = len(changes(12))
    row = deal_row(12)
    response = client.patch(
        "/api/deals/12/move", json={"stage": "qualified", "index": row.position}
    )
    assert response.status_code == 200
    assert len(changes(12)) == before
    assert deal_row(12).position == row.position


def test_move_index_is_clamped_to_the_column(client):
    response = client.patch("/api/deals/12/move", json={"stage": "new", "index": 99})
    body = response.json()
    column = next(
        c for c in client.get("/api/pipeline").json()["columns"] if c["stage"] == "new"
    )
    assert body["deal"]["position"] == column["count"] - 1


def test_positions_stay_contiguous_after_a_move(client):
    client.patch("/api/deals/12/move", json={"stage": "negotiation", "index": 0})
    board = client.get("/api/pipeline").json()
    for column in board["columns"]:
        assert [card["position"] for card in column["cards"]] == list(
            range(column["count"])
        )


def test_invalid_stage_is_rejected_and_changes_nothing(client):
    before = (deal_row(12).stage, deal_row(12).position)
    response = client.patch("/api/deals/12/move", json={"stage": "archived", "index": 0})
    assert response.status_code == 422
    assert (deal_row(12).stage, deal_row(12).position) == before


# ---------------------------------------------------------------------- deleting


def test_deleting_a_deal_removes_its_activities_and_history(client):
    history_before = count(deal_stage_changes)
    response = client.delete("/api/deals/16")
    assert response.status_code == 200
    assert client.get("/api/deals/16").status_code == 404
    assert count(deal_stage_changes) < history_before
    with db.connect() as connection:
        leftovers = connection.execute(
            select(func.count()).select_from(activities).where(activities.c.deal_id == 16)
        ).scalar_one()
    assert leftovers == 0


def test_deleting_an_organization_keeps_its_contacts_and_deals(client):
    response = client.delete("/api/organizations/1")
    assert response.status_code == 200
    assert response.json() == {"deleted": True, "contacts": 3, "deals": 3}
    contact = client.get("/api/contacts/1").json()["contact"]
    assert contact["organization_id"] is None
    assert contact["organization_name"] is None
    deal = client.get("/api/deals/1").json()["deal"]
    assert deal["organization_id"] is None


def test_contact_in_use_cannot_be_deleted(client):
    response = client.delete("/api/contacts/1")
    assert response.status_code == 409
    body = response.json()["error"]
    assert body["code"] == "contact_in_use"
    assert {deal["name"] for deal in body["details"]["deals"]} == {
        "CRM rollout",
        "Mobile app phase 2",
    }


def test_contact_without_deals_is_deleted_with_activities(client):
    response = client.delete("/api/contacts/25")
    assert response.status_code == 200
    assert client.get("/api/contacts/25").status_code == 404
    with db.connect() as connection:
        leftovers = connection.execute(
            select(func.count()).select_from(activities).where(activities.c.contact_id == 25)
        ).scalar_one()
    assert leftovers == 0


# --------------------------------------------------------------------- activities


def test_activity_belongs_to_exactly_one_record(client):
    response = client.post(
        "/api/activities",
        json={"type": "note", "description": "x", "contact_id": 1, "deal_id": 1},
    )
    assert response.status_code == 422
    response = client.post(
        "/api/activities", json={"type": "note", "description": "x"}
    )
    assert response.status_code == 422


def test_activity_appears_on_the_owning_timeline_only(client):
    created = client.post(
        "/api/activities",
        json={
            "type": "call",
            "description": "Talked about the rollout",
            "contact_id": 1,
            "occurred_on": "2026-12-10",
            "follow_up_on": "2026-12-14",
        },
    ).json()
    contact_timeline = client.get("/api/contacts/1").json()["timeline"]
    deal_timeline = client.get("/api/deals/1").json()["timeline"]
    assert any(event["id"] == created["id"] for event in contact_timeline)
    assert not any(event["id"] == created["id"] for event in deal_timeline)
    assert contact_timeline[0]["id"] == created["id"]


def test_activity_requires_a_description(client):
    response = client.post(
        "/api/activities",
        json={"type": "note", "description": "  ", "contact_id": 1},
    )
    assert response.status_code == 422
    assert response.json()["error"]["fields"]["description"] == "A description is required."


def test_clearing_a_follow_up_date_clears_done(client):
    created = client.post(
        "/api/activities",
        json={
            "type": "note",
            "description": "Follow up later",
            "contact_id": 1,
            "occurred_on": "2026-12-09",
            "follow_up_on": "2026-12-12",
            "follow_up_done": True,
        },
    ).json()
    assert created["follow_up_done"] is True
    updated = client.patch(
        f"/api/activities/{created['id']}", json={"follow_up_on": None}
    ).json()
    assert updated["follow_up_on"] is None
    assert updated["follow_up_done"] is False


def test_marking_done_needs_a_follow_up_date(client):
    response = client.patch("/api/activities/2", json={"follow_up_done": True})
    assert response.status_code == 422
    assert "follow_up_done" in response.json()["error"]["fields"]


def test_marking_a_follow_up_done_removes_it_from_the_dashboard(client):
    before = client.get("/api/dashboard").json()["follow_ups"]
    target = before["overdue"][0]["id"]
    client.patch(f"/api/activities/{target}", json={"follow_up_done": True})
    after = client.get("/api/dashboard").json()["follow_ups"]
    assert len(after["overdue"]) == len(before["overdue"]) - 1


def test_editing_an_activity_does_not_move_it_to_another_record(client):
    response = client.patch(
        "/api/activities/1", json={"description": "Still the contact's note"}
    )
    body = response.json()
    assert body["contact_id"] == 1
    assert body["deal_id"] is None


def test_deleting_an_activity(client):
    response = client.delete("/api/activities/1")
    assert response.status_code == 200
    assert client.delete("/api/activities/1").status_code == 404


# --------------------------------------------------------------------- validation


def test_contact_email_shape(client):
    response = client.post(
        "/api/contacts",
        json={"name": "Test Person", "organization_id": 1, "email": "not-an-email"},
    )
    assert response.status_code == 422
    assert "email" in response.json()["error"]["fields"]


def test_contact_requires_an_organization(client):
    response = client.post("/api/contacts", json={"name": "Test Person"})
    assert response.status_code == 422
    assert response.json()["error"]["fields"]["organization_id"]


def test_saving_a_contact_without_an_organization_is_rejected(client):
    # Contact 25 has no organization (seeded "No organization" state).
    response = client.patch("/api/contacts/25", json={"name": "Theo Martin Jr"})
    assert response.status_code == 422
    assert "organization_id" in response.json()["error"]["fields"]

    fixed = client.patch("/api/contacts/25", json={"organization_id": 1})
    assert fixed.status_code == 200
    assert fixed.json()["organization_id"] == 1


def test_probability_bounds(client):
    response = client.post("/api/deals", json=new_deal(probability=101))
    assert response.status_code == 422
    assert "probability" in response.json()["error"]["fields"]


def test_negative_value_is_rejected(client):
    response = client.post("/api/deals", json=new_deal(value_cents=-1))
    assert response.status_code == 422
