const tijelo = document.getElementById("pozivniceTijelo");
const poruka = document.getElementById("poruka");

const STANJA = {
  pending: ["Na čekanju", "badge-recenzija"],
  accepted: ["Prihvaćena", "badge-prihvacen"],
  declined: ["Odbijena", "badge-odbijen"],
};

async function api(url, options = {}) {
  const res = await fetch(url, {
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Došlo je do greške.");
  return data;
}

function prikaziPoruku(tekst, tip) {
  poruka.replaceChildren();
  if (!tekst) return;
  const div = document.createElement("div");
  div.className = `alert alert-${tip}`;
  div.textContent = tekst;
  poruka.append(div);
}

function celija(tekst, label) {
  const td = document.createElement("td");
  if (label) td.dataset.label = label;
  td.textContent = tekst;
  return td;
}

function gumb(tekst, klasa, onClick) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = `btn btn-small ${klasa}`;
  b.textContent = tekst;
  b.addEventListener("click", onClick);
  return b;
}

async function odgovori(id, prihvati) {
  try {
    await api(`/api/invitations/${id}/${prihvati ? "accept" : "decline"}`, {
      method: "POST",
    });
    prikaziPoruku(
      prihvati
        ? "Pozivnica je prihvaćena. Sada ste recenzent."
        : "Pozivnica je odbijena.",
      "success",
    );
    await ucitaj();
  } catch (e) {
    prikaziPoruku(e.message, "error");
  }
}

async function ucitaj() {
  const pozivnice = await api("/api/me/invitations");
  tijelo.replaceChildren();

  if (!pozivnice.length) {
    const tr = document.createElement("tr");
    const td = celija("Nemate pozivnica.");
    td.colSpan = 4;
    td.className = "muted";
    tr.append(td);
    tijelo.append(tr);
    return;
  }

  pozivnice.forEach((p) => {
    const [tekst, klasa] = STANJA[p.status] || [p.status, "badge-nacrt"];
    const tr = document.createElement("tr");
    tr.append(
      celija(p.conference.name || "—", "Konferencija"),
      celija(p.conference.location || "—", "Mjesto"),
    );

    const stanje = document.createElement("td");
    stanje.dataset.label = "Stanje";
    const znacka = document.createElement("span");
    znacka.className = `badge ${klasa}`;
    znacka.textContent = tekst;
    stanje.append(znacka);
    tr.append(stanje);

    const akcije = document.createElement("td");
    if (p.status === "pending") {
      akcije.append(
        gumb("Prihvati", "btn-primary", () => odgovori(p.id, true)),
        " ",
        gumb("Odbij", "", () => odgovori(p.id, false)),
      );
    }
    tr.append(akcije);
    tijelo.append(tr);
  });
}

ucitaj().catch((e) => prikaziPoruku(e.message, "error"));
