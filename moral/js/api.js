// Talks to the voting API (netlify/functions/vote.mjs).
// Every call fails quietly: if the API can't be reached (offline, or the
// preview inside Claude), the game simply shows no results.

import { store } from "../../js/lib/util.js";

export const MIN_VOTES = 10; // below this, results aren't shown

function voterId() {
  let id = store.get("moral.voter");
  if (!id) {
    id = (crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`).replace(/[^a-zA-Z0-9-]/g, "");
    store.set("moral.voter", id);
  }
  return id;
}

async function call(options = {}) {
  try {
    const res = await fetch("/api/vote", options);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export const sendVote = (caseId, first, final) =>
  call({
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ case: caseId, first, final, voter: voterId() })
  });

export const allResults = () => call();
