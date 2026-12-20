const roleService = require("../services/roleService");

// Konferencije i uloge korisnika, čitano iz baze (prije je bilo u memoriji).
// Oblik povratne vrijednosti ostao je isti: [{ conferenceName, role }]
async function getUserConferences(userId) {
  const { conferences } = await roleService.getUserRoles(Number(userId));
  return conferences.map((c) => ({ conferenceName: c.conferenceName, role: c.role }));
}

module.exports = { getUserConferences };
