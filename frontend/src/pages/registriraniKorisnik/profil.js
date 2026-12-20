const forma = document.getElementById("profilForm");
const polje = document.getElementById("profilFieldset");
const poruka = document.getElementById("poruka");

const inIme = document.getElementById("ime");
const inPrezime = document.getElementById("prezime");
const inUstanova = document.getElementById("ustanova");
const inOrcid = document.getElementById("orcid");
const inEkspertiza = document.getElementById("ekspertizaUnos");
const chipsEl = document.getElementById("chips");
const chipsInput = document.getElementById("chipsInput");

const MAX_KLJUCNIH = 20;
const ORCID_RE = /^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/;

let spremljeno = null; // zadnje stanje profila sa servera
let kljucneRijeci = [];

// ---------- pomoćne funkcije ----------

function prikaziPoruku(tekst, vrsta) {
  poruka.textContent = tekst;
  poruka.className = "alert alert-" + vrsta;
  poruka.hidden = false;
  poruka.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function sakrijPoruku() {
  poruka.hidden = true;
}

function postaviGresku(inputEl, errorId, tekst) {
  document.getElementById(errorId).textContent = tekst || "";
  inputEl.classList.toggle("invalid", Boolean(tekst));
}

function normalizirajOrcid(v) {
  return v
    .trim()
    .replace(/^https?:\/\/(www\.)?orcid\.org\//i, "")
    .toUpperCase();
}

// ---------- ključne riječi (chipovi) ----------

function iscrtajChipove() {
  chipsEl.innerHTML = "";
  kljucneRijeci.forEach(function (rijec, i) {
    const chip = document.createElement("span");
    chip.className = "chip";
    chip.appendChild(document.createTextNode(rijec));

    const x = document.createElement("button");
    x.type = "button";
    x.className = "chip-x";
    x.setAttribute("aria-label", "Ukloni „" + rijec + "“");
    x.textContent = "×";
    x.addEventListener("click", function () {
      kljucneRijeci.splice(i, 1);
      iscrtajChipove();
    });

    chip.appendChild(x);
    chipsEl.appendChild(chip);
  });
}

function dodajKljucnu(tekst) {
  const rijec = tekst.trim();
  if (!rijec) return;

  const postoji = kljucneRijeci.some(function (r) {
    return r.toLowerCase() === rijec.toLowerCase();
  });
  if (postoji) return;

  if (kljucneRijeci.length >= MAX_KLJUCNIH) {
    prikaziPoruku("Najviše " + MAX_KLJUCNIH + " područja ekspertize.", "error");
    return;
  }

  kljucneRijeci.push(rijec);
  iscrtajChipove();
}

inEkspertiza.addEventListener("keydown", function (e) {
  if (e.key === "Enter" || e.key === ",") {
    e.preventDefault();
    dodajKljucnu(inEkspertiza.value);
    inEkspertiza.value = "";
  } else if (
    e.key === "Backspace" &&
    inEkspertiza.value === "" &&
    kljucneRijeci.length
  ) {
    kljucneRijeci.pop();
    iscrtajChipove();
  }
});

// zalijepljeni popis odvojen zarezima
inEkspertiza.addEventListener("paste", function (e) {
  const tekst = (e.clipboardData || window.clipboardData).getData("text");
  if (tekst.includes(",")) {
    e.preventDefault();
    tekst.split(",").forEach(dodajKljucnu);
  }
});

// gubitak fokusa također dodaje upisani pojam
inEkspertiza.addEventListener("blur", function () {
  dodajKljucnu(inEkspertiza.value);
  inEkspertiza.value = "";
});

// klik bilo gdje u okviru fokusira unos
chipsInput.addEventListener("click", function () {
  inEkspertiza.focus();
});

// ---------- punjenje forme ----------

function popuniFormu(p) {
  inIme.value = p.firstName || "";
  inPrezime.value = p.lastName || "";
  inUstanova.value = p.institution || "";
  inOrcid.value = p.orcidId || "";
  kljucneRijeci = (p.expertise || []).slice();
  iscrtajChipove();

  // korisnik koji se prijavljuje ORCID-om ne smije mijenjati identifikator
  inOrcid.readOnly = Boolean(p.orcidLocked);
  if (p.orcidLocked) {
    document.getElementById("orcidPomoc").textContent =
      "Prijavljeni ste putem ORCID-a pa se identifikator ne može mijenjati.";
  }

  document.getElementById("profilEmail").textContent =
    p.email || "— (nije postavljena)";
  const uloga = document.getElementById("profilUloga");
  uloga.textContent = p.isAdmin ? "Administrator" : "Korisnik";

  postaviGresku(inIme, "greskaIme", "");
  postaviGresku(inPrezime, "greskaPrezime", "");
  postaviGresku(inOrcid, "greskaOrcid", "");
}

function osvjeziSidebar(p) {
  const avatar = document.querySelector(".user-box .avatar");
  const ime = document.querySelector(".user-box .user-name");
  const org = document.querySelector(".user-box .user-org");
  if (avatar) {
    avatar.textContent =
      (p.firstName || "").charAt(0) + (p.lastName || "").charAt(0);
  }
  if (ime) ime.textContent = p.firstName + " " + p.lastName;
  if (org) org.textContent = p.institution || "";
}

// ---------- učitavanje ----------

async function ucitaj() {
  try {
    const res = await fetch("/api/me?t=" + Date.now(), {
      credentials: "include",
      cache: "no-store",
    });

    if (res.status === 401) {
      window.location.href = "/login";
      return;
    }
    if (!res.ok) {
      prikaziPoruku(
        "Profil se trenutno ne može učitati (" + res.status + ").",
        "error",
      );
      return;
    }

    spremljeno = await res.json();
    popuniFormu(spremljeno);
    polje.disabled = false;
  } catch (err) {
    console.error("Greška pri učitavanju profila:", err);
    prikaziPoruku("Došlo je do mrežne greške pri učitavanju profila.", "error");
  }
}

// ---------- validacija i spremanje ----------

function validiraj() {
  let ok = true;

  const ime = inIme.value.trim();
  const prezime = inPrezime.value.trim();
  const orcid = normalizirajOrcid(inOrcid.value);

  postaviGresku(inIme, "greskaIme", ime ? "" : "Ime je obavezno.");
  postaviGresku(
    inPrezime,
    "greskaPrezime",
    prezime ? "" : "Prezime je obavezno.",
  );
  if (!ime || !prezime) ok = false;

  if (orcid && !ORCID_RE.test(orcid)) {
    postaviGresku(
      inOrcid,
      "greskaOrcid",
      "Neispravan ORCID. Očekivani format: 0000-0000-0000-0000.",
    );
    ok = false;
  } else {
    postaviGresku(inOrcid, "greskaOrcid", "");
  }

  return ok;
}

forma.addEventListener("submit", async function (e) {
  e.preventDefault();
  sakrijPoruku();

  // dovrši upisani, ali još nedodani pojam
  dodajKljucnu(inEkspertiza.value);
  inEkspertiza.value = "";

  if (!validiraj()) return;

  const tijelo = {
    firstName: inIme.value.trim(),
    lastName: inPrezime.value.trim(),
    institution: inUstanova.value.trim(),
    orcidId: normalizirajOrcid(inOrcid.value),
    expertise: kljucneRijeci,
  };

  polje.disabled = true;
  try {
    const res = await fetch("/api/me", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(tijelo),
    });

    let data = {};
    try {
      data = await res.json();
    } catch (err) {
      console.error("Server nije vratio JSON:", err);
    }

    if (res.status === 401) {
      window.location.href = "/login";
      return;
    }

    if (!res.ok) {
      prikaziPoruku(
        data.error || "Spremanje nije uspjelo (" + res.status + ").",
        "error",
      );
      return;
    }

    spremljeno = data;
    popuniFormu(spremljeno);
    osvjeziSidebar(spremljeno);
    prikaziPoruku("Profil je uspješno spremljen.", "success");
  } catch (err) {
    console.error("Greška pri spremanju profila:", err);
    prikaziPoruku("Došlo je do mrežne greške pri spremanju.", "error");
  } finally {
    polje.disabled = false;
  }
});

document.getElementById("odustani").addEventListener("click", function () {
  if (!spremljeno) return;
  sakrijPoruku();
  inEkspertiza.value = "";
  popuniFormu(spremljeno);
});

ucitaj();
