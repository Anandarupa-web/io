from pathlib import Path
from html.parser import HTMLParser


REPO_ROOT = Path(__file__).resolve().parent.parent
HTML_PATH = REPO_ROOT / "collusion-simulator.html"


class FrontendParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = set()
        self.script_srcs = []

    def handle_starttag(self, tag, attrs):
        attrs_dict = dict(attrs)
        if "id" in attrs_dict:
            self.ids.add(attrs_dict["id"])
        if tag == "script" and "src" in attrs_dict:
            self.script_srcs.append(attrs_dict["src"])


def assert_true(condition, message):
    if not condition:
        raise AssertionError(message)


def main():
    assert_true(HTML_PATH.exists(), "collusion-simulator.html must exist")

    text = HTML_PATH.read_text(encoding="utf-8")
    parser = FrontendParser()
    parser.feed(text)

    required_ids = {
        "phase-static",
        "phase-llm",
        "mode-select",
        "treatment-select",
        "agent-a-select",
        "agent-b-select",
        "fixed-periods",
        "continuation-probability",
        "seed-input",
        "speed-select",
        "qlearning-panel",
        "prepare-button",
        "step-button",
        "run-button",
        "stop-button",
        "reset-button",
        "kappa-chart",
        "profit-chart",
        "session-table-body",
        "diagnostics-block",
        "status-banner",
        "theme-switch",
    }

    missing_ids = sorted(required_ids.difference(parser.ids))
    assert_true(not missing_ids, "missing required ids: " + ", ".join(missing_ids))

    assert_true(
        "src/phase1/collusion-core.js" in parser.script_srcs,
        "frontend must load the tested Phase 1 core"
    )
    assert_true(
        any("chart" in src.lower() for src in parser.script_srcs),
        "frontend must include a chart runtime"
    )

    forbidden_tokens = ["localStorage", "sessionStorage"]
    for token in forbidden_tokens:
        assert_true(token not in text, f"frontend must not reference {token}")

    required_strings = [
        "Always-Nash",
        "Always-Collude",
        "Grim-Trigger",
        "Tit-for-Tat",
        "Noisy-Cooperative",
        "Q-Learning",
        "delta bar = 9/17",
        "Sim.createSession",
        "Sim.trainAgents",
        "T = ",
    ]
    for value in required_strings:
        assert_true(value in text, f"frontend must contain '{value}'")

    print("Frontend static checks passed.")


if __name__ == "__main__":
    main()
