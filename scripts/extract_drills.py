import glob
import json
import os
import re
import shutil
import subprocess
import fitz
from PIL import Image

SRC_DIR = r"g:\My Drive\งานสอน\onet\ฝึกฝนแนว 15 ข้อจาก ai ver.1"
PROJ_DIR = r"C:\Users\Advice_CK\AI project\onet6-math"
PUBLIC_DIR = os.path.join(PROJ_DIR, "public")
FIG_DIR = os.path.join(PUBLIC_DIR, "figures")
TMP_TIKZ = os.path.join(PROJ_DIR, "scripts", ".tmp_tikz")
OUT_JSON = os.path.join(PROJ_DIR, "src", "data", "drills.json")

os.makedirs(PUBLIC_DIR, exist_ok=True)
os.makedirs(FIG_DIR, exist_ok=True)
os.makedirs(TMP_TIKZ, exist_ok=True)
os.makedirs(os.path.dirname(OUT_JSON), exist_ok=True)


def extract_braced(s: str, start_brace_idx: int) -> tuple[str, int]:
    """Given index of '{', return (inner_text, index_after_closing_brace)."""
    assert s[start_brace_idx] == "{"
    depth = 0
    i = start_brace_idx
    while i < len(s):
        ch = s[i]
        if ch == "\\":
            i += 2
            continue
        if ch == "{":
            depth += 1
        elif ch == "}":
            depth -= 1
            if depth == 0:
                return s[start_brace_idx + 1 : i], i + 1
        i += 1
    return s[start_brace_idx + 1 :], len(s)


def replace_cmd_outside_math(text: str, cmd: str, wrapper_start: str, wrapper_end: str) -> str:
    """Replace \\cmd{...} outside $...$ with wrapper_start + inner + wrapper_end."""
    out = []
    i = 0
    in_math = False
    target = "\\" + cmd + "{"
    while i < len(text):
        if text[i] == "$" and (i == 0 or text[i - 1] != "\\"):
            in_math = not in_math
            out.append("$")
            i += 1
            continue
        if not in_math and text.startswith(target, i):
            inner, nxt = extract_braced(text, i + len(target) - 1)
            out.append(wrapper_start + inner + wrapper_end)
            i = nxt
            continue
        out.append(text[i])
        i += 1
    return "".join(out)


def clean_latex_text(raw: str) -> str:
    """Clean LaTeX formatting while preserving $...$ KaTeX math intact."""
    s = raw.strip()
    # Normalize line breaks
    s = re.sub(r"\\\\(\[\d+pt\])?", "\n", s)
    # Remove TikZ placeholder tokens if any left
    s = re.sub(r"__FIG_\d+__", "", s)
    # Remove layout/box wrappers
    s = re.sub(r"\\begin\{(center|minipage|flushleft)\}(\{[^}]*\})?", "", s)
    s = re.sub(r"\\end\{(center|minipage|flushleft)\}", "", s)
    s = re.sub(r"\\vspace\{[^}]*\}", "\n", s)
    s = re.sub(r"\\hspace\*?\{[^}]*\}", "   ", s)
    s = s.replace(r"\noindent", "").replace(r"\vfill", "").replace(r"\hfill", " ")
    s = s.replace(r"\quad", "  ").replace(r"\qquad", "    ")
    s = s.replace(r"\,", " ")
    s = s.replace(r"\rightarrow", " → ")
    # Fix \text inside/outside math: outside math unwrap \texttt and \textbf
    for _ in range(3):
        s = replace_cmd_outside_math(s, "textbf", "**", "**")
        s = replace_cmd_outside_math(s, "underline", "__", "__")
        s = replace_cmd_outside_math(s, "texttt", "", "")
        s = replace_cmd_outside_math(s, "textit", "", "")
        s = replace_cmd_outside_math(s, "text", "", "")
    # Escaped percent/ampersand outside math
    parts = re.split(r"(\$[^$]+\$)", s)
    cleaned_parts = []
    for idx, part in enumerate(parts):
        if idx % 2 == 1:
            # Inside math: keep KaTeX valid, replace \dfrac with \frac for inline cleanliness if desired, keep both valid
            p = part.replace(r"\square", r"\square ")
            cleaned_parts.append(p)
        else:
            p = part.replace(r"\%", "%").replace(r"\&", "&").replace(r"\times", "×").replace(r"\div", "÷")
            p = p.replace("~", " ")
            # Clean leftover {\large ...} etc.
            p = re.sub(r"\{\\(?:large|Large|normalsize|footnotesize|small|bf)\s+", "", p)
            p = p.replace("}", "") if p.count("{") < p.count("}") else p
            cleaned_parts.append(p)
    s = "".join(cleaned_parts)
    # Collapse excessive spaces/newlines
    s = re.sub(r"[ \t]+", " ", s)
    s = re.sub(r" *\n *", "\n", s)
    s = re.sub(r"\n{3,}", "\n\n", s)
    return s.strip()


def to_thai_speech(text: str) -> str:
    """Convert KaTeX/markdown text into natural spoken Thai for speechSynthesis."""
    s = text.replace("**", "").replace("__", "")
    # Replace LaTeX math fragments gently
    s = s.replace("$", "")
    s = re.sub(r"\\dfrac\{([^}]+)\}\{([^}]+)\}", r"\1 ส่วน \2", s)
    s = re.sub(r"\\frac\{([^}]+)\}\{([^}]+)\}", r"\1 ส่วน \2", s)
    s = s.replace(r"\times", " คูณ ").replace(r"\div", " หาร ")
    s = s.replace(r"\pi", " พาย ").replace(r"\approx", " ประมาณ ")
    s = s.replace(r"\rightarrow", " จะได้ ").replace("→", " จะได้ ")
    s = s.replace(r"\dots", " ไปเรื่อยๆ ").replace("...", " ")
    s = s.replace(r"\%", " เปอร์เซ็นต์ ").replace("%", " เปอร์เซ็นต์ ")
    s = s.replace("^\\circ", " องศา").replace("°", " องศา")
    s = s.replace(r"\hat{A}", "มุม A ").replace(r"\hat{B}", "มุม B ").replace(r"\hat{C}", "มุม C ").replace(r"\hat{D}", "มุม D ")
    s = s.replace(r"\overline{", "ด้าน ").replace(r"\square", "สี่เหลี่ยม ")
    s = s.replace(r"\text{", "").replace(r"\mathbf{", "").replace("{", "").replace("}", "")
    s = s.replace("=", " เท่ากับ ").replace("+", " บวก ").replace("−", " ลบ ")
    s = re.sub(r"\s-\s", " ลบ ", s)
    s = re.sub(r"\s+", " ", s)
    return s.strip()


def compile_tikz_figures(drill_num: int, tex_content: str) -> list[str]:
    """Compile all tikzpicture blocks in a .tex file into 220-DPI PNGs using lualatex standalone."""
    tikz_blocks = re.findall(r"\\begin\{tikzpicture\}.*?\\end\{tikzpicture\}", tex_content, flags=re.S)
    if not tikz_blocks:
        return []

    expected_urls = [f"/figures/drill-{drill_num:02d}-fig-{idx+1:02d}.png" for idx in range(len(tikz_blocks))]
    if all(os.path.exists(os.path.join(FIG_DIR, f"drill-{drill_num:02d}-fig-{idx+1:02d}.png")) for idx in range(len(tikz_blocks))):
        return expected_urls

    work_dir = os.path.join(TMP_TIKZ, f"drill_{drill_num:02d}")
    os.makedirs(work_dir, exist_ok=True)
    tex_file = os.path.join(work_dir, "figs.tex")

    standalone_doc = [
        r"\documentclass[tikz,multi,border=10pt]{standalone}",
        r"\usepackage{fontspec}",
        r"\usepackage[thai, bidi=basic, provide=*]{babel}",
        r"\babelprovide[import, onchar=ids fonts]{thai}",
        r"\babelprovide[import, onchar=ids fonts]{english}",
        r"\babelfont{rm}{Noto Sans}",
        r"\babelfont[thai]{rm}{Noto Sans Thai}",
        r"\usepackage{amsmath}",
        r"\usepackage{tikz}",
        r"\usetikzlibrary{arrows.meta,patterns,calc}",
        r"\begin{document}",
    ]
    for blk in tikz_blocks:
        standalone_doc.append(blk)
    standalone_doc.append(r"\end{document}")

    with open(tex_file, "w", encoding="utf-8") as f:
        f.write("\n".join(standalone_doc))

    res = subprocess.run(
        ["lualatex", "-interaction=nonstopmode", "-halt-on-error", "figs.tex"],
        cwd=work_dir,
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
    )
    pdf_path = os.path.join(work_dir, "figs.pdf")
    assert res.returncode == 0 and os.path.exists(pdf_path), (
        f"lualatex failed for drill {drill_num:02d}:\n{res.stdout[-1200:]}"
    )

    doc = fitz.open(pdf_path)
    assert len(doc) == len(tikz_blocks), (
        f"Drill {drill_num:02d}: expected {len(tikz_blocks)} pages, got {len(doc)}"
    )
    urls = []
    for idx, page in enumerate(doc):
        fname = f"drill-{drill_num:02d}-fig-{idx+1:02d}.png"
        out_png = os.path.join(FIG_DIR, fname)
        pix = page.get_pixmap(dpi=220, alpha=False)
        pix.save(out_png)
        assert os.path.getsize(out_png) > 1500, f"Blank figure? {out_png}"
        urls.append(f"/figures/{fname}")
    doc.close()
    print(f"  Drill {drill_num:02d}: compiled {len(urls)} TikZ figures OK")
    return urls


def extract_choices_from_block(block: str) -> tuple[str, list[str]]:
    """Extract 4 choices (from tabular or inline \\hspace layout) and return (prompt_without_choices, choices)."""
    # Case 1: tabular block containing "1." .. "4." (handle nested braces in column spec)
    for m_start in re.finditer(r"\\begin\{tabular\}\s*\{", block):
        _, body_start = extract_braced(block, m_start.end() - 1)
        end_m = re.search(r"\\end\{tabular\}", block[body_start:])
        if not end_m:
            continue
        inner = block[body_start : body_start + end_m.start()]
        block_end = body_start + end_m.end()
        if re.search(r"1\.", inner) and re.search(r"4\.", inner):
            cells = re.split(r"&|\\\\", inner)
            choices = []
            for c in cells:
                c_clean = clean_latex_text(c)
                c_clean = re.sub(r"^\d+\.\s*", "", c_clean).strip()
                if c_clean:
                    choices.append(c_clean)
            if len(choices) == 4:
                prompt_part = block[: m_start.start()] + block[block_end :]
                return prompt_part, choices

    # Case 2: inline choices starting with "\n1." or "\\[4pt]\n1."
    m_inline = re.search(
        r"(?:\\\\\[[^\]]*\]|\n)\s*1\.\s*(.+?)\s*\\hspace\*?\{[^}]*\}\s*2\.\s*(.+?)\s*\\\\[^\n]*\n\s*3\.\s*(.+?)\s*\\hspace\*?\{[^}]*\}\s*4\.\s*(.+?)(?=\n\s*\\vspace|\n\s*\\end\{minipage\}|\n*$)",
        block,
        flags=re.S,
    )
    if m_inline:
        choices = [clean_latex_text(m_inline.group(k)) for k in range(1, 5)]
        prompt_part = block[: m_inline.start()] + block[m_inline.end() :]
        return prompt_part, choices

    return block, []


def parse_itemize_top_level(section_text: str) -> list[str]:
    """Extract top-level \\item entries from an itemize or enumerate block."""
    # Find first \begin{itemize} or \begin{enumerate}
    m = re.search(r"\\begin\{(itemize|enumerate)\}(?:\[[^\]]*\])?(.*)", section_text, flags=re.S)
    if not m:
        return []
    rest = m.group(2)
    # Walk until matching top-level \end{...}
    depth = 1
    pos = 0
    end_pos = len(rest)
    for tok in re.finditer(r"\\(begin|end)\{(itemize|enumerate)\}", rest):
        if tok.group(1) == "begin":
            depth += 1
        else:
            depth -= 1
            if depth == 0:
                end_pos = tok.start()
                break
    inner = rest[:end_pos]
    # Split only at depth-0 \item
    items = []
    cur = []
    d = 0
    i = 0
    while i < len(inner):
        if inner.startswith(r"\begin{itemize}", i) or inner.startswith(r"\begin{enumerate}", i):
            d += 1
        elif inner.startswith(r"\end{itemize}", i) or inner.startswith(r"\end{enumerate}", i):
            d -= 1
        elif d == 0 and inner.startswith(r"\item", i):
            if cur:
                items.append("".join(cur).strip())
                cur = []
            i += 5
            continue
        cur.append(inner[i])
        i += 1
    if cur:
        items.append("".join(cur).strip())
    return [x for x in items if x]


def parse_key_concepts(sec1_raw: str) -> list[dict]:
    items = parse_itemize_top_level(sec1_raw)
    concepts = []
    for it in items:
        # Check for nested itemize
        sub_items = []
        if r"\begin{itemize}" in it or r"\begin{enumerate}" in it:
            head_part = re.split(r"\\begin\{(?:itemize|enumerate)\}", it, maxsplit=1)[0]
            sub_items = [clean_latex_text(s) for s in parse_itemize_top_level(it)]
        else:
            head_part = it
        head_clean = clean_latex_text(head_part)
        # Split bold heading if starts with **...**
        m = re.match(r"^\*\*(.+?)\*\*\s*(.*)$", head_clean, flags=re.S)
        if m:
            title = m.group(1).rstrip(":").strip()
            rest = m.group(2).strip()
            details = ([rest] if rest else []) + sub_items
        else:
            title = head_clean
            details = sub_items
        concepts.append({"title": title, "details": details})
    return concepts


def parse_exam_traps(sec2_raw: str) -> list[dict]:
    items = parse_itemize_top_level(sec2_raw)
    traps = []
    for it in items:
        c = clean_latex_text(it)
        m = re.match(r"^\*\*(.+?)\*\*\s*(.*)$", c, flags=re.S)
        if m:
            traps.append({"title": m.group(1).rstrip(":").strip(), "detail": m.group(2).strip()})
        else:
            traps.append({"title": "ข้อควรระวัง", "detail": c})
    return traps


def parse_examples(sec3_raw: str, fig_urls: list[str]) -> list[dict]:
    """Parse 1 or 2 worked examples from Page 1 Section 3."""
    # Replace tikz blocks with markers
    def marker_sub():
        counter = {"idx": 0}
        def repl(match):
            idx = counter["idx"]
            counter["idx"] += 1
            return f" __FIG_{idx}__ "
        return re.sub(r"\\begin\{tikzpicture\}.*?\\end\{tikzpicture\}", repl, sec3_raw, flags=re.S)

    marked = marker_sub()
    # Check if multi-example (ตัวอย่างที่ 1 ... ตัวอย่างที่ 2 ...)
    if r"\textbf{ตัวอย่างที่ 1" in marked:
        chunks = re.split(r"(?=\\textbf\{ตัวอย่างที่\s*\d+)", marked)
        chunks = [c for c in chunks if r"\textbf{ตัวอย่างที่" in c]
    else:
        chunks = [marked]

    examples = []
    for ex_idx, chunk in enumerate(chunks):
        # Extract figure marker inside this chunk
        fig_match = re.search(r"__FIG_(\d+)__", chunk)
        fig_url = fig_urls[int(fig_match.group(1))] if fig_match else None

        # Extract label if multi-example
        m_lbl = re.search(r"\\textbf\{(ตัวอย่างที่\s*\d+[^}]*)\}", chunk)
        label = m_lbl.group(1).rstrip(":").strip() if m_lbl else "ตัวอย่างข้อสอบจริง O-NET"

        # Split problem vs solution steps
        if r"\textbf{วิธีคิด" in chunk:
            prob_raw, sol_raw = re.split(r"\\textbf\{วิธีคิด[^}]*\}", chunk, maxsplit=1)
        else:
            prob_raw, sol_raw = chunk, ""

        # Clean label from prob_raw
        prob_raw = re.sub(r"\\textbf\{(?:โจทย์:|ตัวอย่างที่\s*\d+[^}]*:?)\}", "", prob_raw, count=1)
        prob_no_choices, choices = extract_choices_from_block(prob_raw)
        problem = clean_latex_text(prob_no_choices)

        # Parse steps from sol_raw
        # Extract final answer line if present
        ans_match = re.search(r"\\textbf\{(ตอบ[^}]*)\}", sol_raw)
        answer_text = clean_latex_text(ans_match.group(1)) if ans_match else ""

        step_items = parse_itemize_top_level(sol_raw)
        steps = []
        # Sometimes Drill 12-14 has ONE \item \textbf{วิธีคิด:} line1 \\ line2 \\ line3
        if len(step_items) == 1 and ("\\\\" in step_items[0] or "\n" in clean_latex_text(step_items[0])):
            raw_one = re.sub(r"^\s*\\textbf\{วิธีคิด:?\}\s*", "", step_items[0])
            lines = [clean_latex_text(ln) for ln in re.split(r"\\\\|\n", raw_one) if clean_latex_text(ln)]
            for s_i, ln in enumerate(lines, start=1):
                steps.append({
                    "title": f"ขั้นที่ {s_i}",
                    "detail": ln,
                    "narration": to_thai_speech(f"ขั้นที่ {s_i} {ln}"),
                })
        else:
            for s_i, it in enumerate(step_items, start=1):
                # Flatten nested itemize cleanly if any (e.g., Drill 05)
                if r"\begin{itemize}" in it:
                    head = clean_latex_text(it.split(r"\begin{itemize}")[0])
                    subs = [clean_latex_text(x) for x in parse_itemize_top_level(it)]
                    it_clean = head + "\n" + "\n".join("• " + x for x in subs)
                else:
                    it_clean = clean_latex_text(it)

                m_st = re.match(r"^\*\*(.+?)\*\*\s*(.*)$", it_clean, flags=re.S)
                if m_st:
                    st_title = m_st.group(1).rstrip(":").strip()
                    st_detail = m_st.group(2).strip()
                else:
                    st_title = f"ขั้นที่ {s_i}"
                    st_detail = it_clean
                steps.append({
                    "title": st_title,
                    "detail": st_detail,
                    "narration": to_thai_speech(f"{st_title} {st_detail}"),
                })

        if not answer_text and steps:
            # Extract bold number or (ระบาย...) from last step if Part 2
            last_d = steps[-1]["detail"]
            m_ans = re.search(r"(\*\*[^*]+\*\*(?:\s*\([^)]+\))?)", last_d)
            answer_text = m_ans.group(1).replace("**", "") if m_ans else last_d

        examples.append({
            "label": label,
            "problem": problem,
            **({"figureUrl": fig_url} if fig_url else {}),
            **({"choices": choices} if choices else {}),
            "steps": steps,
            "answer": answer_text,
        })
    return examples


def build_slides(drill: dict) -> tuple[list[dict], int]:
    """Generate HyperFrames seekable slide deck (7-12 slides) for a drill."""
    slides = []
    t = 0.0

    def push_slide(slide_dict: dict, dur: float):
        nonlocal t
        slide_dict["start"] = round(t, 2)
        slide_dict["duration"] = round(dur, 2)
        t += dur
        slides.append(slide_dict)

    part_label = "ตอนที่ 1 • ข้อสอบปรนัย 4 ตัวเลือก" if drill["part"] == 1 else "ตอนที่ 2 • ข้อสอบแบบระบายตัวเลข"

    # Slide 1: Intro
    push_slide({
        "id": f"{drill['id']}-s1",
        "kind": "intro",
        "badge": f"Drill {drill['number']:02d} • บทนำ",
        "title": drill["shortTitle"],
        "subtitle": f"ตัวชี้วัด {drill['indicator']} | {part_label} (ข้อละ {drill['scoreLabel']} คะแนน)",
        "explanation": (
            f"ยินดีต้อนรับสู่บทเรียน Drill {drill['number']:02d} เรื่อง {drill['shortTitle']} "
            f"ซึ่งเป็นแนวข้อสอบ O-NET ป.6 ({part_label} น้ำหนักข้อละ {drill['scoreLabel']} คะแนน) "
            f"บทเรียนนี้จะสรุปหลักคิดสำคัญ จุดตายที่มักพลาด และพาทำตัวอย่างข้อสอบจริงทีละขั้นตอนครับ"
        ),
        "narration": (
            f"สวัสดีครับนักเรียน วันนี้เรามาเรียนรู้ Drill {drill['number']} เรื่อง {drill['shortTitle']} "
            f"ออกสอบ O-NET คิดเป็นข้อละ {drill['scoreLabel']} คะแนน มาดูหลักคิดและตัวอย่างข้อสอบจริงกันเลยครับ"
        ),
    }, 6.0)

    # Slide 2: Key Concepts
    concept_nar = " ".join(
        f"หลักข้อที่ {i+1} {c['title']} " + " ".join(c["details"])
        for i, c in enumerate(drill["keyConcepts"])
    )
    push_slide({
        "id": f"{drill['id']}-s2",
        "kind": "concept",
        "badge": "ขั้นที่ 1 • สรุปหลักการคิด (Key Concept)",
        "title": "หัวใจสำคัญที่ต้องจำให้แม่น",
        "concepts": drill["keyConcepts"],
        "explanation": "ทบทวนหลักการคิดทีละข้อด้านบนก่อนลงมือแก้โจทย์ จะช่วยให้คิดเป็นระบบและไม่หลงทางครับ",
        "narration": to_thai_speech("หลักการคิดสำคัญของบทนี้ " + concept_nar),
    }, 10.0)

    # Slide 3: Exam Traps
    trap_nar = " ".join(f"{tr['title']} {tr['detail']}" for tr in drill["examTraps"])
    push_slide({
        "id": f"{drill['id']}-s3",
        "kind": "trap",
        "badge": "ขั้นที่ 2 • จุดตายที่ข้อสอบชอบหลอก",
        "title": "ระวังกับดัก! จุดที่นักเรียนมักพลาด",
        "traps": drill["examTraps"],
        "explanation": "รู้ทันจุดหลอกของข้อสอบ O-NET ล่วงหน้า ช่วยป้องกันการเสียคะแนนฟรีได้อย่างดีครับ",
        "narration": to_thai_speech("ระวังจุดตายที่ข้อสอบชอบหลอก " + trap_nar),
    }, 9.0)

    # Worked Examples (1 or 2)
    for ex_idx, ex in enumerate(drill["examples"], start=1):
        ex_tag = f"ตัวอย่างที่ {ex_idx}" if len(drill["examples"]) > 1 else "ตัวอย่างข้อสอบจริง"
        # Problem intro slide
        push_slide({
            "id": f"{drill['id']}-ex{ex_idx}-p",
            "kind": "example-problem",
            "badge": f"ขั้นที่ 3 • {ex_tag}",
            "title": ex["label"],
            "problemText": ex["problem"],
            **({"figureUrl": ex["figureUrl"]} if "figureUrl" in ex else {}),
            **({"choices": ex["choices"]} if "choices" in ex else {}),
            "explanation": "อ่านโจทย์ให้ละเอียด ขีดเส้นใต้ข้อมูลสำคัญและสิ่งที่โจทย์ถาม จากนั้นกดถัดไปเพื่อดูวิธีทำทีละขั้นครับ",
            "narration": to_thai_speech(f"มาดู {ex['label']} โจทย์ถามว่า {ex['problem']}"),
        }, 9.0)

        # Step-by-step slides
        done_steps = []
        total_steps = len(ex["steps"])
        for st_idx, st in enumerate(ex["steps"], start=1):
            push_slide({
                "id": f"{drill['id']}-ex{ex_idx}-st{st_idx}",
                "kind": "example-step",
                "badge": f"{ex_tag} • วิธีทำขั้นที่ {st_idx}/{total_steps}",
                "title": st["title"],
                "problemText": ex["problem"],
                **({"figureUrl": ex["figureUrl"]} if "figureUrl" in ex else {}),
                "completedSteps": list(done_steps),
                "activeStep": {
                    "index": st_idx,
                    "total": total_steps,
                    "title": st["title"],
                    "detail": st["detail"],
                },
                "explanation": f"{st['title']}: {st['detail']}",
                "narration": st["narration"],
            }, 8.0)
            done_steps.append({"title": st["title"], "detail": st["detail"]})

        # Final Answer slide for this example
        push_slide({
            "id": f"{drill['id']}-ex{ex_idx}-ans",
            "kind": "example-answer",
            "badge": f"{ex_tag} • สรุปคำตอบ",
            "title": f"ได้คำตอบแล้ว: {ex['answer']}",
            "problemText": ex["problem"],
            "completedSteps": list(done_steps),
            "answerText": ex["answer"],
            "explanation": f"สรุปคำตอบของ{ex_tag}คือ {ex['answer']} ตรวจทานหน่วยและสิ่งที่โจทย์ถามอีกครั้งก่อนไปข้อต่อไปนะครับ",
            "narration": to_thai_speech(f"สรุปคำตอบของตัวอย่างนี้คือ {ex['answer']}"),
        }, 7.0)

    # Final Recap Slide
    recap_pts = [c["title"] for c in drill["keyConcepts"][:3]] + [
        f"ระวัง: {tr['title']}" for tr in drill["examTraps"][:2]
    ]
    push_slide({
        "id": f"{drill['id']}-recap",
        "kind": "recap",
        "badge": "สรุปพร้อมลงสนาม • Step Check",
        "title": f"พร้อมลุยแบบฝึกหัด Drill {drill['number']:02d} แล้ว!",
        "recapPoints": recap_pts,
        "explanation": "นักเรียนทบทวนสรุปครบทุกขั้นตอนแล้ว สามารถสลับไปแท็บ \"ฝึกทำโจทย์จริง (10 ข้อ)\" ด้านบนเพื่อทดสอบฝีมือได้เลยครับ",
        "narration": f"เยี่ยมมากครับ ตอนนี้เราเรียนเนื้อหาและตัวอย่างของ Drill {drill['number']} ครบแล้ว ลองกดไปฝึกทำโจทย์จริง 10 ข้อกันเลยนะครับ",
    }, 6.0)

    return slides, int(round(t))


def parse_questions_and_solutions(drill_num: int, tex_content: str, fig_urls: list[str], p1_fig_count: int) -> list[dict]:
    body = tex_content.split(r"\begin{document}")[-1].split(r"\end{document}")[0]
    pages = body.split(r"\newpage")
    q_pages_raw = "\n".join(pages[1:6])
    p7_raw = pages[-1]

    # Mark tikz blocks starting from p1_fig_count
    fig_counter = {"idx": p1_fig_count}
    def mark_q_tikz(match):
        i = fig_counter["idx"]
        fig_counter["idx"] += 1
        return f" __QFIG_{i}__ "

    q_marked = re.sub(r"\\begin\{tikzpicture\}.*?\\end\{tikzpicture\}", mark_q_tikz, q_pages_raw, flags=re.S)
    assert fig_counter["idx"] == len(fig_urls), (
        f"Drill {drill_num:02d}: figure count mismatch {fig_counter['idx']} vs {len(fig_urls)}"
    )

    # Parse Page 7 solution rows
    # First isolate tabular body between \midrule and \bottomrule
    m_tab = re.search(r"\\midrule(.*?)\\bottomrule", p7_raw, flags=re.S)
    assert m_tab, f"No solution table found in drill {drill_num:02d}"
    tab_body = m_tab.group(1)
    # Remove \addlinespace
    tab_body = tab_body.replace(r"\addlinespace", "\n")

    sol_map = {}
    cur_q = None
    cur_ans = ""
    cur_code = None
    cur_lines = []

    def flush_sol():
        if cur_q is not None:
            sol_text = clean_latex_text("\n".join(cur_lines))
            sol_map[cur_q] = {
                "answer": cur_ans,
                **({"answerCode": cur_code} if cur_code else {}),
                "solution": sol_text,
            }

    for line in tab_body.splitlines():
        sline = line.strip()
        if not sline:
            continue
        # Remove trailing \\
        sline_no_nl = re.sub(r"\\\\\s*$", "", sline).strip()
        m_row = re.match(r"^(\d+)\s*&\s*(.+?)\s*&\s*(.+)$", sline_no_nl)
        if m_row:
            flush_sol()
            cur_q = int(m_row.group(1))
            col2 = m_row.group(2).strip()
            col3 = m_row.group(3).strip()
            m_b = re.search(r"\\textbf\{([^}]+)\}", col2)
            cur_ans = m_b.group(1).strip() if m_b else clean_latex_text(col2)
            m_code = re.search(r"\\texttt\{([^}]+)\}|\((\d+)\)", col2)
            cur_code = (m_code.group(1) or m_code.group(2)) if m_code else None
            cur_lines = [col3]
        elif sline_no_nl.startswith("&"):
            # Continuation line: & & more text
            parts = sline_no_nl.split("&", 2)
            if len(parts) >= 3:
                cur_lines.append(parts[2].strip())
            elif len(parts) == 2:
                cur_lines.append(parts[1].strip())
    flush_sol()
    assert len(sol_map) == 10, f"Drill {drill_num:02d}: expected 10 solutions, got {len(sol_map)}"

    # Parse each question chunk from q_marked
    q_chunks = re.split(r"(?=\\textbf\{ข้อที่\s*\d+\.)", q_marked)
    questions = []
    for ch in q_chunks:
        m_q = re.match(r"\\textbf\{ข้อที่\s*(\d+)\.\}\s*(.*)", ch, flags=re.S)
        if not m_q:
            continue
        q_num = int(m_q.group(1))
        q_body = m_q.group(2)
        # Strip footer center block at bottom of page
        q_body = re.sub(r"\\begin\{center\}\s*\{\\footnotesize\s*Drill.*?\}\\end\{center\}", "", q_body, flags=re.S)

        fig_m = re.search(r"__QFIG_(\d+)__", q_body)
        q_fig = fig_urls[int(fig_m.group(1))] if fig_m else None
        q_body = re.sub(r"__QFIG_\d+__", "", q_body)

        prompt_raw, choices = extract_choices_from_block(q_body)
        prompt = clean_latex_text(prompt_raw)
        sol_info = sol_map[q_num]
        questions.append({
            "number": q_num,
            "prompt": prompt,
            **({"figureUrl": q_fig} if q_fig else {}),
            **({"choices": choices} if choices else {}),
            "answer": sol_info["answer"],
            **({"answerCode": sol_info["answerCode"]} if "answerCode" in sol_info else {}),
            "solution": sol_info["solution"],
        })

    assert len(questions) == 10, f"Drill {drill_num:02d}: parsed {len(questions)} questions"
    return questions


def main():
    # 1. Resize cover image to public/cover.png
    cover_src = os.path.join(SRC_DIR, "ปกหนังสือ_Figma", "01_ปกหน้า_ONET_ป6.png")
    cover_dst = os.path.join(PUBLIC_DIR, "cover.png")
    with Image.open(cover_src) as im:
        ratio = 640 / im.width
        resized = im.resize((640, int(round(im.height * ratio))), Image.Resampling.LANCZOS)
        resized.save(cover_dst, optimize=True)
    print(f"Saved cover thumbnail: {cover_dst} ({os.path.getsize(cover_dst)} bytes)")

    # 2. Process all 15 .tex files
    tex_files = sorted(
        [p for p in glob.glob(os.path.join(SRC_DIR, "drill_*.tex")) if "(1)" not in os.path.basename(p)],
        key=lambda p: int(re.search(r"drill_(\d+)", os.path.basename(p)).group(1)),
    )
    assert len(tex_files) == 15, f"Expected 15 tex files, got {len(tex_files)}"

    drills_out = []
    thai_digit_re = re.compile(r"[๐-๙]")

    for tex_path in tex_files:
        d_num = int(re.search(r"drill_(\d+)", os.path.basename(tex_path)).group(1))
        raw_tex = open(tex_path, encoding="utf-8").read()

        # Compile TikZ figures first
        fig_urls = compile_tikz_figures(d_num, raw_tex)

        body = raw_tex.split(r"\begin{document}")[-1].split(r"\end{document}")[0]
        pages = body.split(r"\newpage")
        p1 = pages[0]

        # Extract title & indicator line
        m_title = re.search(r"\\textbf\{(Drill\s*\d+:[^}]+)\}", p1)
        full_title = m_title.group(1).strip() if m_title else f"Drill {d_num:02d}"
        short_title = re.sub(r"^Drill\s*\d+:\s*", "", full_title).strip()

        m_meta = re.search(r"ตัวชี้วัด\s*([^|]+)\|", p1)
        indicator = m_meta.group(1).strip() if m_meta else ""

        part = 1 if d_num <= 11 else 2
        score_label = "6.50" if part == 1 else "7.125"
        q_type = "choice" if part == 1 else "numeric"

        # Split Page 1 sections cleanly
        sec1_match = re.search(r"1\.\s*สรุปหลักการคิด.*?\}(.*?)(?=\{\\large\s*\\textbf\{2\.)", p1, flags=re.S)
        sec2_match = re.search(r"2\.\s*จุดตายที่ข้อสอบชอบหลอก.*?\}(.*?)(?=\{\\large\s*\\textbf\{3\.)", p1, flags=re.S)
        sec3_match = re.search(r"3\.\s*ตัวอย่างข้อสอบจริง.*?\}(.*?)(?=\\vfill\s*\\begin\{center\}\s*\{\\footnotesize)", p1, flags=re.S)

        assert sec1_match and sec2_match and sec3_match, f"Missing sections on Page 1 of Drill {d_num:02d}"
        sec1_raw, sec2_raw, sec3_raw = sec1_match.group(1), sec2_match.group(1), sec3_match.group(1)

        p1_fig_count = len(re.findall(r"\\begin\{tikzpicture\}", sec3_raw))

        key_concepts = parse_key_concepts(sec1_raw)
        exam_traps = parse_exam_traps(sec2_raw)
        examples = parse_examples(sec3_raw, fig_urls)
        questions = parse_questions_and_solutions(d_num, raw_tex, fig_urls, p1_fig_count)

        drill_obj = {
            "id": f"drill-{d_num:02d}",
            "number": d_num,
            "part": part,
            "title": full_title,
            "shortTitle": short_title,
            "indicator": indicator,
            "scoreLabel": score_label,
            "questionType": q_type,
            "keyConcepts": key_concepts,
            "examTraps": exam_traps,
            "examples": examples,
            "questions": questions,
        }
        slides, total_dur = build_slides(drill_obj)
        drill_obj["slides"] = slides
        drill_obj["totalDuration"] = total_dur

        # Verify zero Thai numerals in structured outputs
        check_str = json.dumps(drill_obj, ensure_ascii=False)
        assert not thai_digit_re.search(check_str), f"Thai numeral found in Drill {d_num:02d}"
        drills_out.append(drill_obj)

    with open(OUT_JSON, "w", encoding="utf-8") as f:
        json.dump(drills_out, f, ensure_ascii=False, indent=2)

    total_qs = sum(len(d["questions"]) for d in drills_out)
    total_slides = sum(len(d["slides"]) for d in drills_out)
    total_figs = len(os.listdir(FIG_DIR))
    print(f"\nSUMMARY: {len(drills_out)} drills | {total_slides} slides | {total_qs} questions | {total_figs} figures")
    assert len(drills_out) == 15 and total_qs == 150


if __name__ == "__main__":
    main()
