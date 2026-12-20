const tijelo = document.getElementById("korisniciTijelo");
const poruka = document.getElementById("poruka");
const pretraga = document.getElementById("pretraga");

let mojId = null;

async function api(url, options = {}) {
  const res = await fetch(url, {
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (res.status === 204) return null;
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

function znacka(tekst, klasa) {
  const span = document.createElement("span");
  span.className = `badge ${klasa}`;
  span.textContent = tekst;
  return span;
}

function gumb(tekst, onClick, disabled) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "btn btn-small";
  b.textContent = tekst;
  b.disabled = Boolean(disabled);
  b.addEventListener("click", onClick);
  return b;
}

async function izvrsi(fn, uspjeh) {
  try {
    await fn();
    prikaziPoruku(uspjeh, "success");
    await ucitaj();
  } catch (e) {
    prikaziPoruku(e.message, "error");
  }
}

function redak(u) {
  const jaSam = u.id === mojId;
  const tr = document.createElement("tr");

  tr.append(celija(`${u.firstName} ${u.lastName}`, "Ime i prezime"));
  tr.append(celija(u.email || "—", "E-pošta"));

  const uloga = document.createElement("td");
  uloga.dataset.label = "Uloga";
  uloga.append(
    u.isAdmin
      ? znacka("Administrator", "badge-uloga")
      : znacka("Korisnik", "badge-nacrt"),
  );
  tr.append(uloga);

  const stanje = document.createElement("td");
  stanje.dataset.label = "Stanje";
  stanje.append(
    u.isActive
      ? znacka("Aktivan", "badge-prihvacen")
      : znacka("Deaktiviran", "badge-odbijen"),
  );
  tr.append(stanje);

  const akcije = document.createElement("td");
  akcije.style.whiteSpace = "nowrap";
  akcije.append(
    gumb(
      u.isActive ? "Deaktiviraj" : "Aktiviraj",
      () =>
        izvrsi(
          () =>
            api(
              `/api/admin/users/${u.id}/${u.isActive ? "deactivate" : "activate"}`,
              { method: "PATCH" },
            ),
          u.isActive ? "Račun je deaktiviran." : "Račun je aktiviran.",
        ),
      jaSam && u.isActive,
    ),
    " ",
    gumb(
      u.isAdmin ? "Ukloni administratora" : "Postavi administratora",
      () =>
        izvrsi(
          () =>
            api(`/api/admin/users/${u.id}/admin`, {
              method: "PUT",
              body: JSON.stringify({ isAdmin: !u.isAdmin }),
            }),
          "Uloga je promijenjena.",
        ),
      jaSam && u.isAdmin,
    ),
  );
  tr.append(akcije);
  return tr;
}

async function ucitaj() {
  const { users } = await api(
    `/api/admin/users?search=${encodeURIComponent(pretraga.value.trim())}`,
  );
  tijelo.replaceChildren();
  if (!users.length) {
    const tr = document.createElement("tr");
    const td = celija("Nema pronađenih korisnika.");
    td.colSpan = 5;
    td.className = "muted";
    tr.append(td);
    tijelo.append(tr);
    return;
  }
  users.forEach((u) => tijelo.append(redak(u)));
}

let timer;
pretraga.addEventListener("input", () => {
  clearTimeout(timer);
  timer = setTimeout(
    () => ucitaj().catch((e) => prikaziPoruku(e.message, "error")),
    300,
  );
});

(async () => {
  try {
    mojId = (await api("/api/me")).id;
    await ucitaj();
  } catch (e) {
    prikaziPoruku(e.message, "error");
  }
})();
