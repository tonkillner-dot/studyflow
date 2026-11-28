import json, re

data = json.load(open(r"C:\Users\Advice_CK\AI project\onet6-math\src\data\drills.json", encoding="utf-8"))
bad = []

def check_str(loc, s):
    if not s:
        return
    parts = re.split(r"\$[^$]+\$", s)
    for i in range(0, len(parts), 2):
        p = parts[i]
        if "\\" in p or "{" in p or "}" in p:
            bad.append((loc, p[:100]))

for d in data:
    for c in d["keyConcepts"]:
        check_str(d["id"] + " concept", c["title"])
        for det in c["details"]:
            check_str(d["id"] + " concept_det", det)
    for tr in d["examTraps"]:
        check_str(d["id"] + " trap", tr["title"] + " " + tr["detail"])
    for ex in d["examples"]:
        check_str(d["id"] + " ex prob", ex["problem"])
        check_str(d["id"] + " ex ans", ex["answer"])
        for st in ex["steps"]:
            check_str(d["id"] + " ex step", st["title"] + " " + st["detail"])
    for q in d["questions"]:
        check_str(f"{d['id']} q{q['number']}", q["prompt"])
        check_str(f"{d['id']} q{q['number']} sol", q["solution"])
        for ch in q.get("choices", []):
            check_str(f"{d['id']} q{q['number']} ch", ch)

print("Bad tokens outside math:", len(bad))
for b in bad[:25]:
    print(" ", b)
