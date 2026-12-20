(() => {
  const ORCID_RE = /^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/;
  const MAX_EXPERTISE = 20;
  const MAX_EXPERTISE_LEN = 50;

  const form = document.getElementById("profilForm");
  const fieldset = document.getElementById("profilFieldset");
  const porukaEl = document.getElementById("poruka");
  const spremiBtn = document.getElementById("spremi");
  const odustaniBtn = document.getElementById("odustani");

  const imeEl = document.getElementById("ime");
  const prezimeEl = document.getElementById("prezime");
  const ustanovaEl = document.getElementById("ustanova");
  const orcidEl = document.getElementById("orcid");
  const orcidPomocEl = document.getElementById("orcidPomoc");

  const greskaImeEl = document.getElementById("greskaIme");
  const greskaPrezimeEl = document.getElementById("greskaPrezime");
  const greskaOrcidEl = document.getElementById("greskaOrcid");

  const chipsInput = document.getElementById("chipsInput");
  const chipsList = document.getElementById("chips");
  const ekspertizaUnos = document.getElementById("ekspertizaUnos");

  const profilEmailEl = document.getElementById("profilEmail");
  const profilUlogaEl = document.getElementById("profilUloga");

  let initialProfile = null;
  let expertise = [];

  function prikaziPoruku(tip, tekst) {
    if (!porukaEl) return;
    porukaEl.className = `alert alert-${tip}`;
    porukaEl.textContent = tekst;
    porukaEl.hidden = false;
  }

  function sakrijPoruku() {
    if (!porukaEl) return;
    porukaEl.hidden = true;
    porukaEl.textContent = "";
  }

  function postaviGreskuPolja(inputEl, greskaEl, poruka) {
    if (inputEl) inputEl.classList.toggle("invalid", Boolean(poruka));
    if (greskaEl) greskaEl.textContent = poruka || "";
  }

  function ocistiGreske() {
    postaviGreskuPolja(imeEl, greskaImeEl, "");
    postaviGreskuPolja(prezimeEl, greskaPrezimeEl, "");
    postaviGreskuPolja(orcidEl, greskaOrcidEl, "");
  }

  function normalizeOrcid(value) {
    return String(value || "")
      .trim()
      .replace(/^https?:\/\/(www\.)?orcid\.org\//i, "")
      .toUpperCase();
  }

  function renderChips() {
    chipsList.innerHTML = "";
    expertise.forEach((item, index) => {
      const chip = document.createElement("span");
      chip.className = "chip";

      const label = document.createElement("span");
      label.textContent = item;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "chip-x";
      btn.setAttribute("aria-label", `Ukloni ${item}`);
      btn.textContent = "×";
      btn.addEventListener("click", () => {
        expertise.splice(index, 1);
        renderChips();
      });

      chip.appendChild(label);
      chip.appendChild(btn);
      chipsList.appendChild(chip);
    });
  }

  function addExpertiseFromInput() {
    const rawParts = ekspertizaUnos.value.split(",");
    let added = false;

    for (const part of rawParts) {
      const cleaned = part.trim().slice(0, MAX_EXPERTISE_LEN);
      if (!cleaned) continue;
      if (expertise.length >= MAX_EXPERTISE) {
        prikaziPoruku(
          "error",
          `Možete dodati najviše ${MAX_EXPERTISE} područja ekspertize.`,
        );
        break;
      }
      if (!expertise.includes(cleaned)) {
        expertise.push(cleaned);
        added = true;
      }
    }

    if (added) {
      renderChips();
    }
    ekspertizaUnos.value = "";
  }

  function fillForm(profile) {
    initialProfile = profile;
    imeEl.value = profile.firstName || "";
    prezimeEl.value = profile.lastName || "";
    ustanovaEl.value = profile.institution || "";
    orcidEl.value = profile.orcidId || "";

    const isLocked = Boolean(profile.orcidLocked);
    orcidEl.readOnly = isLocked;
    if (orcidPomocEl) {
      orcidPomocEl.textContent = isLocked
        ? "Prijavljeni ste putem ORCID-a pa se identifikator ne može mijenjati."
        : "Format: 0000-0000-0000-0000 (zadnja znamenka može biti X).";
    }

    profilEmailEl.textContent = profile.email || "—";
    profilUlogaEl.textContent = profile.isAdmin ? "Administrator" : "Korisnik";

    expertise = Array.isArray(profile.expertise) ? [...profile.expertise] : [];
    renderChips();
    ocistiGreske();
  }

  function validirajFormu() {
    ocistiGreske();
    let ok = true;

    const firstName = imeEl.value.trim();
    const lastName = prezimeEl.value.trim();
    const orcidNormalized = normalizeOrcid(orcidEl.value);

    if (!firstName) {
      postaviGreskuPolja(imeEl, greskaImeEl, "Ime je obavezno.");
      ok = false;
    } else if (firstName.length > 100) {
      postaviGreskuPolja(
        imeEl,
        greskaImeEl,
        "Ime može imati najviše 100 znakova.",
      );
      ok = false;
    }

    if (!lastName) {
      postaviGreskuPolja(prezimeEl, greskaPrezimeEl, "Prezime je obavezno.");
      ok = false;
    } else if (lastName.length > 100) {
      postaviGreskuPolja(
        prezimeEl,
        greskaPrezimeEl,
        "Prezime može imati najviše 100 znakova.",
      );
      ok = false;
    }

    if (orcidNormalized && !ORCID_RE.test(orcidNormalized)) {
      postaviGreskuPolja(
        orcidEl,
        greskaOrcidEl,
        "ORCID mora biti u formatu 0000-0000-0000-0000 (zadnja znamenka može biti X).",
      );
      ok = false;
    }

    return ok;
  }

  async function loadProfile() {
    sakrijPoruku();
    try {
      const res = await fetch("/api/me", { credentials: "same-origin" });
      if (res.status === 401) {
        window.location.href = "/login";
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        prikaziPoruku("error", data.error || "Greška pri učitavanju profila.");
        return;
      }
      fillForm(data);
      fieldset.disabled = false;
    } catch {
      prikaziPoruku("error", "Nije moguće dohvatiti podatke profila.");
    }
  }

  chipsInput.addEventListener("click", () => ekspertizaUnos.focus());

  ekspertizaUnos.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addExpertiseFromInput();
    } else if (
      e.key === "Backspace" &&
      !ekspertizaUnos.value &&
      expertise.length > 0
    ) {
      expertise.pop();
      renderChips();
    }
  });

  ekspertizaUnos.addEventListener("blur", addExpertiseFromInput);

  imeEl.addEventListener("input", () => {
    postaviGreskuPolja(imeEl, greskaImeEl, "");
    sakrijPoruku();
  });
  prezimeEl.addEventListener("input", () => {
    postaviGreskuPolja(prezimeEl, greskaPrezimeEl, "");
    sakrijPoruku();
  });
  orcidEl.addEventListener("input", () => {
    postaviGreskuPolja(orcidEl, greskaOrcidEl, "");
    sakrijPoruku();
  });

  odustaniBtn.addEventListener("click", () => {
    if (initialProfile) {
      fillForm(initialProfile);
      sakrijPoruku();
    }
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    sakrijPoruku();

    if (ekspertizaUnos.value.trim()) {
      addExpertiseFromInput();
    }

    if (!validirajFormu()) {
      prikaziPoruku("error", "Provjerite označena polja prije spremanja.");
      return;
    }

    const payload = {
      firstName: imeEl.value.trim(),
      lastName: prezimeEl.value.trim(),
      institution: ustanovaEl.value.trim(),
      orcidId: normalizeOrcid(orcidEl.value) || null,
      expertise,
    };

    spremiBtn.disabled = true;
    try {
      const res = await fetch("/api/me", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok) {
        const msg = data.error || "Greška prilikom spremanja profila.";
        const lower = msg.toLowerCase();
        if (lower.includes("orcid")) {
          postaviGreskuPolja(orcidEl, greskaOrcidEl, msg);
        } else if (lower.includes("ime i prezime")) {
          if (!imeEl.value.trim())
            postaviGreskuPolja(imeEl, greskaImeEl, "Ime je obavezno.");
          if (!prezimeEl.value.trim())
            postaviGreskuPolja(
              prezimeEl,
              greskaPrezimeEl,
              "Prezime je obavezno.",
            );
        } else if (lower.includes("ime")) {
          postaviGreskuPolja(imeEl, greskaImeEl, msg);
        } else if (lower.includes("prezime")) {
          postaviGreskuPolja(prezimeEl, greskaPrezimeEl, msg);
        }
        prikaziPoruku("error", msg);
        return;
      }

      fillForm(data);
      prikaziPoruku("success", "Profil je uspješno ažuriran.");
    } catch {
      prikaziPoruku("error", "Greška u komunikaciji sa serverom.");
    } finally {
      spremiBtn.disabled = false;
    }
  });

  loadProfile();
})();
