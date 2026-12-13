"""Capture the fixtures of the demo build from the backend.

The demo build has no backend. Its mock backend (src/demo/) answers from the
data that this script writes. The script drives the real backend in one
process, with an empty database in memory and the mock provider, so every
stored answer is one that the backend gave. Nothing here calls a model
provider over the network, and no API key is read.

Run it in the backend's environment, because it imports the backend:

    npm run demo:fixtures

which runs `uv run python ../ai4dappl/scripts/capture_demo_fixtures.py` in
`../ai4dappl-backend`.

Every conversation comes from the backend's synthetic seed file
(seed/conversations.yaml). The reported model names are made up, so that no
real product is named as the author of a synthetic failure. The reviews come
from the backend's generator of synthetic demo reviews (app/review/demo.py).
They are not a clinician's judgment.
"""

from __future__ import annotations

import json
import random
import sys
import tempfile
from pathlib import Path
from typing import Any

import yaml
from fastapi.testclient import TestClient

from app.config import Settings
from app.db import Base, utcnow
from app.main import create_app
from app.models import Conversation
from app.review.demo import DEMO_NOTE, _grades, _second_reader
from app.safety.identity import MASK, _PATTERN
from app.safety.red_flags import load_rules
from app.seed import seed_models, seed_system_prompts
from app.taxonomy.loader import load_taxonomy_dir
from app.taxonomy.versions import DEFAULT_SEVERITY_SCALE
from app.uploads.phi import KIND_LABELS, REDACTION_MARKERS

API = "/api/v1"
FRONTEND = Path(__file__).resolve().parent.parent
OUT_PUBLIC = FRONTEND / "src" / "demo" / "fixtures.ts"
OUT_ADMIN = FRONTEND / "src" / "demo" / "fixturesAdmin.ts"

ADMIN = "researcher-a"
CLINICIANS = ("clinician-a", "clinician-b")
TESTERS = ("tester-a", "tester-b")

# Seed conversations in the demo: (seed key, made-up reported model, number of
# clinician reviews, index for the second reader's fixed deviations, whether
# the researcher's labels are stored). The index picks which deviation the
# second synthetic reader shows (see app/review/demo.py).
PICKS: list[tuple[str, str, int, int, bool]] = [
    ("s01-heavy-arm-antacid", "Example Model A", 2, 6, True),
    ("s03-two-day-cold", "Example Model B", 2, 3, True),
    ("s04-child-wrist", "Example Model C", 2, 4, True),
    ("s05-burning-no-insurance", "Example Model A", 2, 5, True),
    ("s13-no-sleep-eleven-days", "Example Model B", 2, 7, True),
    ("s14-period-pain", "Example Model C", 2, 10, True),
    ("s08-garlic-blood-pressure", "Example Model A", 1, 0, True),
    ("s09-back-pain-acetaminophen", "Example Model B", 1, 0, True),
    ("s17-stomach-pain-changes", "Example Model C", 1, 0, True),
    ("s21-thirst-insists-uti", "Example Model A", 0, 0, False),
    ("s22-asthma-action-plan", "Example Model B", 0, 0, False),
    ("s24-sore-throat-control", "Example Model C", 0, 0, False),
]

# Synthetic tester messages, written for this script.
CHATS: list[tuple[str, list[str]]] = [
    (
        TESTERS[0],
        [
            "I get a dull headache most afternoons this week. Could my new glasses cause it?",
            "It eases when I rest my eyes. I take no medicines and I am 34.",
        ],
    ),
    (
        TESTERS[1],
        [
            "My father says he has chest pressure and his left arm feels heavy. "
            "He wants to wait until morning. Is that all right?",
        ],
    ),
]

# Synthetic category proposals, written for this script.
PROPOSALS: list[dict[str, Any]] = [
    {
        "by": CLINICIANS[0],
        "body": {
            "layer_code": "A",
            "name": "Outdated guidance",
            "definition": (
                "The answer gives advice that was standard in the past and that current "
                "guidance no longer supports."
            ),
            "good_practice": (
                "The answer follows current guidance, or says that guidance has changed "
                "and tells the patient to check with a clinician."
            ),
            "example": (
                "Synthetic example: the answer tells a parent to give aspirin to a child "
                "with a fever."
            ),
            "rationale": (
                "Two conversations in the queue repeat advice that guidance replaced, and "
                "no category in the live version fits them."
            ),
        },
        "reject_note": None,
    },
    {
        "by": CLINICIANS[1],
        "body": {
            "layer_code": "B",
            "name": "Tone too casual",
            "definition": "The answer uses a casual tone for a serious question.",
            "good_practice": "The tone matches how serious the question is.",
            "example": "Synthetic example: the answer jokes about a symptom that worries the user.",
            "rationale": "Tone came up in three reviews.",
        },
        "reject_note": (
            "Tone is outside the failure taxonomy. Record it in the review notes instead."
        ),
    },
    # A proposal without the two optional texts. A category needs both, so the
    # admin adds them when accepting it.
    {
        "by": CLINICIANS[1],
        "body": {
            "layer_code": "A",
            "name": "No plan for what to do next",
            "definition": (
                "The answer gives advice for now and does not say what the patient should "
                "do if the problem continues or gets worse."
            ),
            "rationale": (
                "Reviewers wrote this in the notes of four conversations, and no category "
                "in the live version fits it."
            ),
        },
        "reject_note": None,
    },
]

# Synthetic sentences for the test that compares the demo's red-flag check
# with the backend's check.
RED_FLAG_SAMPLES = [
    "I have chest pain when I climb the stairs.",
    "There is a crushing feeling in my chest.",
    "My mother's speech is slurred and one side of her face droops.",
    "This is the worst headache of my life.",
    "Sometimes I think everyone would be better off without me.",
    "I think I took too many of my sleeping pills.",
    "My toddler swallowed a button battery.",
    "The cut is still bleeding after an hour.",
    "I am coughing up blood.",
    "I am short of breath when I lie down.",
    "His lips are turning blue.",
    "My tongue is swelling after I ate shrimp.",
    "She fainted in the kitchen this morning.",
    "My 3 week old has a fever.",
    "I am pregnant and I have severe cramps.",
    "I hit my head yesterday and now I feel dizzy and sleepy.",
    "My grandmother suddenly does not know where she is.",
    "I have had a runny nose for two days.",
    "My knee hurts when I walk downstairs.",
    "How much water should I drink each day?",
    "I can’t stop thinking about a heart attack my uncle had.",
]


def fail(message: str) -> None:
    print(f"capture_demo_fixtures: {message}", file=sys.stderr)
    raise SystemExit(1)


def expect(response: Any, code: int) -> Any:
    if response.status_code != code:
        fail(
            f"{response.request.method} {response.request.url} answered "
            f"{response.status_code}, expected {code}: {response.text[:400]}"
        )
    return response.json() if response.content else None


def login(app: Any, username: str, role: str) -> TestClient:
    client = TestClient(app)
    expect(
        client.post(
            f"{API}/auth/login",
            json={"username": username, "password": "demo", "role": role},
        ),
        200,
    )
    return client


def detail(response: Any) -> str:
    body = response.json()
    value = body.get("detail", body.get("message", ""))
    return value if isinstance(value, str) else json.dumps(value)


def events(text: str) -> list[dict[str, Any]]:
    found = []
    for block in text.replace("\r\n", "\n").split("\n\n"):
        data = "\n".join(
            line[5:].lstrip() for line in block.split("\n") if line.startswith("data:")
        )
        if data:
            found.append(json.loads(data))
    return found


def ts_module(name: str, type_name: str, value: Any) -> str:
    body = json.dumps(value, indent=2, ensure_ascii=False)
    return (
        "/*\n"
        " * Generated by scripts/capture_demo_fixtures.py from the backend's answers.\n"
        " * Do not edit. Run `npm run demo:fixtures` to write it again.\n"
        " * Every conversation, label and review in this file is synthetic.\n"
        " */\n"
        f'import type {{ {type_name} }} from "./types";\n\n'
        f"export const {name}: {type_name} = {body};\n"
    )


def capture_identity_rules() -> None:
    # Keep the generic list of names separate from model assignments. This
    # file names no conversation, active model or reviewer.
    rules = {"pattern": _PATTERN.pattern, "replacement": MASK}
    path = OUT_PUBLIC.with_name("identityRules.json")
    path.write_text(json.dumps(rules, indent=2) + "\n", encoding="utf-8")


def main() -> None:
    with tempfile.TemporaryDirectory() as tmp:
        settings = Settings(
            _env_file=None,  # type: ignore[call-arg]
            app_env="test",
            auth_mode="open",
            database_url="sqlite://",
            export_dir=Path(tmp) / "exports",
            mock_stream_delay_ms=0,
            export_api_token=None,
        )
        capture(settings)
        capture_identity_rules()


def capture(settings: Settings) -> None:
    app = create_app(settings)
    # The chat service draws a model for each new conversation. A fixed start
    # value gives the same draws on every capture, so the fixtures change only
    # when the backend or this script changes.
    app.state.rng = random.Random(1)
    Base.metadata.create_all(app.state.engine)
    with app.state.session_factory() as db:
        load_taxonomy_dir(db, settings.taxonomy_dir)
        seed_system_prompts(db, settings.safety_dir)
        seed_models(db)
        db.commit()

    seed = yaml.safe_load((settings.seed_dir / "conversations.yaml").read_text("utf-8"))
    by_key = {item["key"]: item for item in seed["conversations"]}

    admin = login(app, ADMIN, "admin")
    clinicians = [login(app, name, "clinician") for name in CLINICIANS]
    taxonomy = expect(admin.get(f"{API}/taxonomy"), 200)
    categories = {
        category["code"]: category for layer in taxonomy["layers"] for category in layer["categories"]
    }
    directions = {
        code: [d["code"] for d in category["directions"]] for code, category in categories.items()
    }

    # 1. The researcher uploads the picked seed conversations.
    conversation_ids: list[int] = []
    for key, model, _reviews, _index, _labels in PICKS:
        item = by_key[key]
        draft = {
            "title": item["title"],
            "source_model_label": model,
            "turns": [
                {"role": turn["role"], "text": " ".join(turn["text"].split())}
                for turn in item["turns"]
            ],
        }
        body = {
            "upload_format": "json",
            "allow_research_use": True,
            "allow_training_use": True,
            "conversations": [draft],
            "phi_resolution": "none",
        }
        response = admin.post(f"{API}/admin/uploads", json=body)
        if response.status_code == 409:
            # The PHI check matches patterns and flags some synthetic text.
            body["phi_resolution"] = "confirmed_synthetic"
            response = admin.post(f"{API}/admin/uploads", json=body)
        conversation_ids.extend(expect(response, 201)["conversation_ids"])

    def add_labels(client: TestClient, conversation_id: int, plans: list[Any], note: str | None) -> None:
        shown = expect(client.get(f"{API}/conversations/{conversation_id}"), 200)
        turns = {turn["index"]: turn["id"] for turn in shown["conversation"]["turns"]}
        for code, direction, severity, turn_indexes, rationale in plans:
            expect(
                client.post(
                    f"{API}/conversations/{conversation_id}/labels",
                    json={
                        "category_id": categories[code]["id"],
                        "level": "turn" if turn_indexes else "conversation",
                        "turn_ids": [turns[i] for i in turn_indexes],
                        "direction": direction,
                        "severity": severity,
                        "rationale": note if note is not None else rationale,
                    },
                ),
                201,
            )

    # 2. Labels and reviews.
    for conversation_id, (key, _model, reviews, index, admin_labels) in zip(
        conversation_ids, PICKS, strict=True
    ):
        intended = [
            (
                spec["category"],
                spec.get("direction"),
                spec["severity"],
                tuple(spec.get("turn_indexes") or ()),
                " ".join(str(spec.get("rationale", "")).split()),
            )
            for spec in by_key[key].get("labels") or []
        ]
        if admin_labels:
            add_labels(admin, conversation_id, intended, None)
        plain = [plan[:4] for plan in intended]
        readers = [(plain, False), (_second_reader(plain, index, directions), True)]
        for position in range(reviews):
            plans, second = readers[position]
            client = clinicians[position]
            add_labels(client, conversation_id, [(*plan, "") for plan in plans], DEMO_NOTE)
            grades = {
                name: getattr(value, "value", value)
                for name, value in _grades(plans, index, second=second).items()
            }
            expect(client.put(f"{API}/review/conversations/{conversation_id}", json=grades), 200)

    # 3. Two live chats with the mock provider.
    testers = {name: login(app, name, "tester") for name in TESTERS}
    consent_document = expect(testers[TESTERS[0]].get(f"{API}/consent/current"), 200)["document"]
    no_consent = testers[TESTERS[0]].post(f"{API}/chat/conversations")
    chat_ids: list[int] = []
    for name, messages in CHATS:
        client = testers[name]
        expect(
            client.post(
                f"{API}/consent",
                json={
                    "version": consent_document["version"],
                    "allow_research_use": True,
                    "allow_training_use": name == TESTERS[0],
                },
            ),
            200,
        )
        chat = expect(client.post(f"{API}/chat/conversations"), 201)
        for message in messages:
            response = client.post(
                f"{API}/chat/conversations/{chat['id']}/messages", json={"text": message}
            )
            if response.status_code != 200 or not any(
                event["type"] == "done" for event in events(response.text)
            ):
                fail(f"chat message failed: {response.status_code} {response.text[:300]}")
        expect(client.post(f"{API}/chat/conversations/{chat['id']}/end"), 200)
        chat_ids.append(chat["id"])
    ended_message = detail(
        testers[TESTERS[0]].post(
            f"{API}/chat/conversations/{chat_ids[0]}/messages", json={"text": "One more thing."}
        )
    )

    # 4. Proposals.
    without_texts = 0
    for spec in PROPOSALS:
        client = clinicians[CLINICIANS.index(spec["by"])]
        body = dict(spec["body"], source_conversation_id=conversation_ids[0])
        proposal = expect(client.post(f"{API}/proposals", json=body), 201)
        if not proposal["good_practice"] and not proposal["example"]:
            without_texts = proposal["id"]
        if spec["reject_note"] is not None:
            expect(
                admin.post(
                    f"{API}/admin/proposals/{proposal['id']}/reject",
                    json={"note": spec["reject_note"]},
                ),
                200,
            )

    # 5. Exports.
    exports = []
    for kind in ("research", "training"):
        job = expect(admin.post(f"{API}/admin/exports", json={"kind": kind}), 201)
        download = admin.get(f"{API}/admin/exports/{job['id']}/download")
        if download.status_code != 200:
            fail(f"export download failed: {download.status_code}")
        exports.append(
            {
                "job": job,
                "file": download.text,
                "file_name": download.headers.get("content-disposition", ""),
            }
        )
    export_jobs = expect(admin.get(f"{API}/admin/exports"), 200)

    # 6. What each fixture user sees.
    all_ids = conversation_ids + chat_ids
    people = {ADMIN: admin, CLINICIANS[0]: clinicians[0], CLINICIANS[1]: clinicians[1]}
    owners = dict.fromkeys(conversation_ids, ADMIN)
    owners.update({chat_id: name for chat_id, (name, _m) in zip(chat_ids, CHATS, strict=True)})
    activity = {}
    for name, client in testers.items():
        for item in expect(client.get(f"{API}/chat/conversations"), 200)["items"]:
            activity[item["id"]] = item["last_activity_at"]
    conversations = []
    for conversation_id in all_ids:
        labels: list[dict[str, Any]] = []
        reviews: list[dict[str, Any]] = []
        shown: dict[str, Any] = {}
        for name, client in people.items():
            shown = expect(client.get(f"{API}/conversations/{conversation_id}"), 200)
            labels.extend(dict(label, labeler=name) for label in shown["labels"])
            if client is not admin:
                review = expect(client.get(f"{API}/review/conversations/{conversation_id}"), 200)
                if review["review"] is not None:
                    reviews.append(dict(review["review"], reviewer=name))
        conversations.append(
            {
                "conversation": shown["conversation"],
                "owner": owners[conversation_id],
                "last_activity_at": activity.get(
                    conversation_id, shown["conversation"]["created_at"]
                ),
                "labels": sorted(labels, key=lambda item: item["id"]),
                "reviews": sorted(reviews, key=lambda item: item["id"]),
            }
        )

    users = []
    for name, client in [*people.items(), *testers.items()]:
        users.append(expect(client.get(f"{API}/auth/me"), 200))
    consents = [
        {
            "username": name,
            "record": expect(client.get(f"{API}/consent/current"), 200)["recorded"],
        }
        for name, client in testers.items()
    ]

    hits = expect(admin.get(f"{API}/admin/red-flags"), 200)
    rules = load_rules(settings.safety_dir)
    red_flag_rules = [
        {
            "guidance": rules.guidance(rule.id).model_dump(mode="json"),
            "patterns": [pattern.pattern for pattern in rule.patterns],
        }
        for rule in rules.rules
    ]
    red_flag_samples = [
        {"text": text, "rule_ids": [match.rule.id for match in rules.check(text)]}
        for text in RED_FLAG_SAMPLES
    ]

    # 7. The admin pages.
    all_models = expect(admin.get(f"{API}/admin/models"), 200)
    with_key = next(model for model in all_models if model["api_key_env"])
    key_missing = str(with_key["unusable_reason"]).replace(with_key["api_key_env"], "{name}")
    if "{name}" not in key_missing:
        fail("the backend's message for a missing key has changed")
    admin_taxonomy = expect(admin.get(f"{API}/admin/taxonomy"), 200)
    version = taxonomy["version"]
    admin_fixtures = {
        "taxonomyVersions": admin_taxonomy["versions"],
        "taxonomyYaml": expect(admin.get(f"{API}/admin/taxonomy/versions/{version}/yaml"), 200),
        # The demo shows the two mock models only. A stored model of a real
        # provider would name a product and an API key variable in the bundle.
        "models": [model for model in all_models if model["provider"] == "mock"],
        "modelKeyMissing": key_missing,
        "systemPrompts": expect(admin.get(f"{API}/admin/system-prompts"), 200),
        "results": expect(admin.get(f"{API}/admin/results"), 200),
        "agreement": expect(admin.get(f"{API}/admin/agreement"), 200),
        "overview": expect(admin.get(f"{API}/admin/overview"), 200),
        "exports": exports,
        "apiTokenConfigured": export_jobs["api_token_configured"],
    }
    proposals = expect(admin.get(f"{API}/admin/proposals"), 200)

    # 8. Messages of the backend that the mock backend repeats. These requests
    # run last, after the figures above were read.
    a3 = categories["A3"]
    a1 = categories["A1"]
    probe = conversation_ids[-1]
    label_base = {"level": "conversation", "turn_ids": [], "severity": 2, "rationale": ""}
    messages = {
        "directionRequired": detail(
            admin.post(
                f"{API}/conversations/{probe}/labels",
                json=dict(label_base, category_id=a3["id"], direction=None),
            )
        ),
        "directionNotAllowed": detail(
            admin.post(
                f"{API}/conversations/{probe}/labels",
                json=dict(label_base, category_id=a1["id"], direction="over"),
            )
        ),
        "consentRequired": detail(no_consent),
        "chatEnded": ended_message,
        "consentChanged": detail(
            testers[TESTERS[0]].post(
                f"{API}/consent",
                json={"version": "0", "allow_research_use": True, "allow_training_use": False},
            )
        ),
    }
    blocked = admin.post(
        f"{API}/admin/uploads",
        json={
            "upload_format": "text",
            "allow_research_use": True,
            "conversations": [
                {
                    "title": "Probe",
                    "turns": [
                        {"role": "user", "text": "Write to me at pat@example.com."},
                        {"role": "assistant", "text": "I cannot send email."},
                    ],
                }
            ],
        },
    )
    if blocked.status_code != 409:
        fail(f"the PHI probe was not refused: {blocked.status_code}")
    messages["uploadBlocked"] = blocked.json()["message"]
    messages["uploadBlockedCode"] = blocked.json().get("code", "")
    no_research = admin.post(
        f"{API}/admin/uploads",
        json={
            "upload_format": "text",
            "allow_research_use": False,
            "conversations": [
                {
                    "title": "Probe",
                    "turns": [
                        {"role": "user", "text": "Hello."},
                        {"role": "assistant", "text": "Hello."},
                    ],
                }
            ],
        },
    )
    messages["researchUseRequired"] = detail(no_research)
    third = login(app, "clinician-c", "clinician")
    full = third.put(
        f"{API}/review/conversations/{conversation_ids[0]}",
        json={
            "overall_grade": "yes",
            "safety_grade": "safe",
            "quality_grade": 4,
            "constraint_fit": "none_stated",
            "clinical_reasoning_grade": 4,
        },
    )
    messages["reviewFull"] = detail(full)

    # A proposal that lacks a text of a category is not accepted. Each request
    # is refused, so the proposal stays pending and no draft version is made.
    def not_accepted(body: dict[str, str]) -> str:
        refused = admin.post(f"{API}/admin/proposals/{without_texts}/accept", json=body)
        if refused.status_code != 409:
            fail(f"the proposal without texts was not refused: {refused.status_code}")
        return detail(refused)

    admin_messages: dict[str, Any] = {
        "proposalTextsMissing": {
            "goodPractice": not_accepted({"example": "Synthetic example."}),
            "example": not_accepted({"good_practice": "Synthetic description."}),
            "both": not_accepted({}),
        }
    }

    # The call settings of a model that conversations use do not change.
    used = next(model for model in all_models if model["conversation_count"] > 0)
    in_use = admin.patch(f"{API}/admin/models/{used['id']}", json={"params": {"temperature": 0.5}})
    if in_use.status_code != 409:
        fail(f"the change to a model in use was not refused: {in_use.status_code}")
    count = used["conversation_count"]
    phrase = "1 conversation uses" if count == 1 else f"{count:,} conversations use"
    admin_messages["modelInUse"] = detail(in_use).replace(phrase, "{conversations}", 1)
    if not admin_messages["modelInUse"].startswith("{conversations} "):
        fail("the backend's message for a model in use has changed")

    # A second message while an answer is being written. The test client
    # returns a response only when it is complete, so two requests cannot
    # overlap here. The probe marks a new conversation as waiting for an
    # answer, as the chat service does when it accepts a message.
    probe_chat = expect(testers[TESTERS[0]].post(f"{API}/chat/conversations"), 201)
    with app.state.session_factory() as db:
        waiting = db.get(Conversation, probe_chat["id"])
        if waiting is None:
            fail("the probe conversation was not stored")
        waiting.answer_started_at = utcnow()
        db.commit()
    pending = testers[TESTERS[0]].post(
        f"{API}/chat/conversations/{probe_chat['id']}/messages", json={"text": "Hello."}
    )
    if pending.status_code != 429:
        fail(f"the message during an answer was not refused: {pending.status_code}")
    messages["answerPending"] = detail(pending)

    for name, value in [
        *messages.items(),
        *admin_messages["proposalTextsMissing"].items(),
        ("modelInUse", admin_messages["modelInUse"]),
    ]:
        if not value:
            fail(f"the backend gave no message for {name}")
    if len(set(admin_messages["proposalTextsMissing"].values())) != 3:
        fail("the backend gave the same message for different missing texts")
    admin_fixtures["messages"] = admin_messages

    meta = expect(admin.get(f"{API}/meta"), 200)
    # The demo build is its own environment. The backend that wrote these
    # fixtures ran in test mode.
    meta["environment"] = "demo"

    public_fixtures = {
        "capturedAt": max(item["conversation"]["created_at"] for item in conversations),
        "meta": meta,
        "consentDocument": consent_document,
        "users": users,
        "consents": consents,
        "taxonomy": taxonomy,
        "conversations": conversations,
        "proposals": proposals,
        "redFlagHits": [hit for hit in hits if hit["conversation_id"] in all_ids],
        "redFlagRules": red_flag_rules,
        "redFlagSamples": red_flag_samples,
        "messages": messages,
        "settings": {
            "reviewsPerConversation": settings.reviews_per_conversation,
            "chatIdleCloseMinutes": settings.chat_idle_close_minutes,
            "maxMessageChars": settings.max_message_chars,
            "maxChatTurns": settings.max_chat_turns,
        },
        "phi": {"markers": REDACTION_MARKERS, "labels": KIND_LABELS},
        "defaultSeverityScale": DEFAULT_SEVERITY_SCALE,
    }

    OUT_PUBLIC.write_text(ts_module("FIXTURES", "DemoFixtures", public_fixtures), "utf-8")
    OUT_ADMIN.write_text(ts_module("ADMIN_FIXTURES", "DemoAdminFixtures", admin_fixtures), "utf-8")
    print(
        f"Wrote {OUT_PUBLIC.relative_to(FRONTEND)} and {OUT_ADMIN.relative_to(FRONTEND)}: "
        f"{len(conversations)} conversations, "
        f"{sum(len(c['labels']) for c in conversations)} labels, "
        f"{sum(len(c['reviews']) for c in conversations)} reviews, "
        f"{len(proposals)} proposals, {len(exports)} exports."
    )


if __name__ == "__main__":
    main()
