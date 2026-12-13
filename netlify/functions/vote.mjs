// MORAL.EXE voting API
//   POST /api/vote  { case, first, final, voter }  → records one vote, returns that case's totals
//   GET  /api/vote                                  → totals for every case
// Votes are anonymous: "voter" is a random id made in the visitor's browser.

import { getDatabase } from "@netlify/database";

const CASES = new Set(["CASE_0001", "CASE_0002", "CASE_0003", "CASE_0004", "CASE_0005", "CASE_0006"]);
const db = getDatabase();

const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store", ...headers }
  });

async function totals(caseId = null) {
  const rows = caseId
    ? await db.sql`
        SELECT case_id,
               count(*)::int AS total,
               count(*) FILTER (WHERE first_choice = 0)::int AS first0,
               count(*) FILTER (WHERE final_choice = 0)::int AS final0,
               count(*) FILTER (WHERE first_choice <> final_choice)::int AS changed
        FROM votes WHERE case_id = ${caseId} GROUP BY case_id`
    : await db.sql`
        SELECT case_id,
               count(*)::int AS total,
               count(*) FILTER (WHERE first_choice = 0)::int AS first0,
               count(*) FILTER (WHERE final_choice = 0)::int AS final0,
               count(*) FILTER (WHERE first_choice <> final_choice)::int AS changed
        FROM votes GROUP BY case_id`;
  const out = {};
  for (const r of rows) out[r.case_id] = { total: r.total, first0: r.first0, final0: r.final0, changed: r.changed };
  return out;
}

const empty = { total: 0, first0: 0, final0: 0, changed: 0 };

export default async (req) => {
  try {
    if (req.method === "GET") {
      return json(await totals(), 200, { "cache-control": "public, max-age=30" });
    }
    if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

    let body;
    try { body = await req.json(); } catch { return json({ error: "Invalid JSON" }, 400); }
    const { case: caseId, first, final, voter } = body ?? {};
    const okChoice = (v) => v === 0 || v === 1;
    if (!CASES.has(caseId) || !okChoice(first) || !okChoice(final) ||
        typeof voter !== "string" || !/^[a-zA-Z0-9-]{16,64}$/.test(voter)) {
      return json({ error: "Invalid vote" }, 400);
    }

    await db.sql`
      INSERT INTO votes (case_id, voter, first_choice, final_choice)
      VALUES (${caseId}, ${voter}, ${first}, ${final})
      ON CONFLICT (case_id, voter) DO NOTHING`;

    const t = await totals(caseId);
    return json(t[caseId] ?? empty);
  } catch (err) {
    console.error("vote failed", err);
    return json({ error: "Server error" }, 500);
  }
};

export const config = {
  path: "/api/vote",
  // At most 30 requests a minute from one visitor
  rateLimit: { windowLimit: 30, windowSize: 60, aggregateBy: ["ip", "domain"] }
};
