(() => {
  const get = id => document.getElementById(id);
  const sheet = get("sheet");
  const launch = get("launch");
  const bench = get("workbench");
  const form = get("project-form");
  const nameField = get("project-name");
  const title = get("console-title");
  const result = get("result");
  const download = get("download");
  const proof = get("proof-hover");
  const exploded = get("explode");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)");
  const proofDrawing = new AnvilDrawing(get("proof-drawing"), true);
  const workDrawing = new AnvilDrawing(get("anvil-drawing"));
  let fileUrl = "";

  const patterns = {
    workflow: {
      name: "Workflow",
      description: "Turn a repeatable task into a sequence with a trigger, an action, and a review.",
      stages: [
        ["Trigger", "Capture the event and the minimum inputs needed to begin."],
        ["Action", "Transform the inputs into one repeatable unit of work."],
        ["Review", "Check the result against the acceptance criteria before handoff."]
      ],
      test: "Run one ordinary case, one missing-input case, and the same event twice. Record the expected outcome for each."
    },
    research: {
      name: "Research",
      description: "Trace a question from source collection to an evidence-backed brief.",
      stages: [
        ["Question", "Define the question, scope, and evidence that would answer it."],
        ["Sources", "Collect relevant material and record where each claim came from."],
        ["Synthesis", "Write a brief with citations, open questions, and confidence limits."]
      ],
      test: "Trace each conclusion to a source. Mark conflicting accounts and separate direct evidence from inference."
    },
    interface: {
      name: "Interface",
      description: "Shape a user goal into screen states and an interaction ready to test.",
      stages: [
        ["Intent", "State the user’s goal and the action that completes it."],
        ["States", "Map the entry, active, empty, error, and completed states."],
        ["Prototype", "Connect the states and test the core task with keyboard and touch."]
      ],
      test: "Walk one person through the primary task. Record where they pause, how they recover, and whether the success state is clear."
    }
  };

  const isApple = /Mac|iPhone|iPad|iPod/i.test(navigator.userAgentData?.platform || navigator.platform);
  get("shortcut").textContent = isApple ? "[CMD+I]" : "[CTRL+I]";
  launch.setAttribute("aria-keyshortcuts", isApple ? "Meta+I" : "Control+I");

  function hideProof() {
    proof.classList.remove("is-visible");
  }
  function showProof() {
    if (bench.open || !finePointer.matches) return;
    proof.classList.add("is-visible");
    proofDrawing.draw();
  }
  function openBench() {
    if (bench.open) return;
    launch.focus({ preventScroll: true });
    hideProof();
    bench.showModal();
    title.focus({ preventScroll: true });
    workDrawing.draw();
  }
  launch.addEventListener("click", openBench);
  launch.addEventListener("pointerenter", showProof);
  launch.addEventListener("pointerleave", hideProof);
  launch.addEventListener("focus", () => { if (launch.matches(":focus-visible")) showProof(); });
  launch.addEventListener("blur", hideProof);
  document.addEventListener("keydown", event => {
    if (!(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey || event.key.toLowerCase() !== "i") return;
    if (bench.open || event.defaultPrevented) return;
    event.preventDefault();
    openBench();
  });

  const cross = get("registration");
  sheet.addEventListener("pointermove", event => {
    if (reduced.matches || !finePointer.matches) return;
    const bounds = sheet.getBoundingClientRect();
    const x = ((event.clientX - bounds.left) / bounds.width - .5) * 16;
    const y = ((event.clientY - bounds.top) / bounds.height - .5) * 12;
    cross.style.transform = "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px)";
  });
  sheet.addEventListener("pointerleave", () => { cross.style.transform = ""; });

  function setExploded(value) {
    exploded.setAttribute("aria-pressed", String(value));
    get("view-readout").textContent = value ? "Exploded" : "Assembled";
    workDrawing.setExploded(value);
  }
  exploded.addEventListener("click", () => setExploded(exploded.getAttribute("aria-pressed") !== "true"));

  form.addEventListener("change", event => {
    if (event.target.name === "pattern") get("pattern-description").textContent = patterns[event.target.value].description;
  });
  nameField.addEventListener("input", () => nameField.setCustomValidity(""));

  function makeBrief(name, pattern) {
    const lines = [
      "# " + name, "", "HEPHAESTUS / FOUNDRY.SYSTEMS", "", "## Agent pattern",
      "", pattern.name + " — " + pattern.description, "", "## Build sequence", ""
    ];
    for (const [stage, description] of pattern.stages) {
      lines.push("### " + stage, "", description, "");
    }
    lines.push("## Acceptance check", "", pattern.test, "");
    return lines.join("\n");
  }

  form.addEventListener("submit", event => {
    event.preventDefault();
    const name = nameField.value.trim();
    if (!name) {
      nameField.setCustomValidity("Enter a project name.");
      nameField.reportValidity();
      return;
    }
    nameField.value = name;
    const pattern = patterns[new FormData(form).get("pattern")];
    const list = get("stage-list");
    list.replaceChildren();
    for (const [stage, description] of pattern.stages) {
      const item = document.createElement("li");
      const label = document.createElement("strong");
      const detail = document.createElement("small");
      label.textContent = stage;
      detail.textContent = description;
      item.append(label, detail);
      list.append(item);
    }
    if (fileUrl) URL.revokeObjectURL(fileUrl);
    const file = new Blob([makeBrief(name, pattern)], { type: "text/markdown;charset=utf-8" });
    fileUrl = URL.createObjectURL(file);
    download.href = fileUrl;
    const basename = name.normalize("NFKC").replace(/[^\p{L}\p{N}_-]+/gu, "-").replace(/^-+|-+$/g, "") || "Hephaestus";
    download.download = basename + "-blueprint.md";
    get("result-name").textContent = name + " / " + pattern.name + " agent";
    title.textContent = "Blueprint ready";
    get("launch-label").textContent = "Open project";
    get("estimate-label").textContent = "Current project:";
    get("estimate-value").textContent = name;
    get("work-status").textContent = "";
    form.hidden = true;
    result.hidden = false;
    setExploded(true);
    title.focus({ preventScroll: true });
  });
  get("edit").addEventListener("click", () => {
    title.textContent = "Project setup";
    form.hidden = false;
    result.hidden = true;
    get("work-status").textContent = "";
    setExploded(false);
    nameField.focus();
  });
  download.addEventListener("click", () => { get("work-status").textContent = "Download started."; });
})();
