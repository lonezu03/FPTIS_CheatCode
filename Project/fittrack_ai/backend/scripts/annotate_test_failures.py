"""Show failed tests as GitHub annotations, so the cause is visible without opening the log."""

from pathlib import Path
import xml.etree.ElementTree as ET


def escape(text: str) -> str:
    return text.replace("%", "%25").replace("\r", "%0D").replace("\n", "%0A")


# GitHub shows at most 10 error annotations per step.
failures = [
    f"{case.get('classname')}.{case.get('name')}: {(problem.get('message') or problem.text or '')[:600]}"
    for report in sorted(Path("target/surefire-reports").glob("TEST-*.xml"))
    for case in ET.parse(report).getroot().iter("testcase")
    for problem in [*case.findall("failure"), *case.findall("error")]
]
for failure in failures[:10]:
    print(f"::error title=Backend test failed::{escape(failure)}")
print(f"{len(failures)} failed test(s)")
