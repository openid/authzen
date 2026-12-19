#!/usr/bin/env node

// Checks the COAZ-MCP agent session vectors.
//
//   node verify-coaz-mcp-session-vectors.mjs                # check the vectors against their own scenario
//   node verify-coaz-mcp-session-vectors.mjs --pdp <url>    # also send every request to a PDP
//
// Without --pdp, the verifier rebuilds each sequence's context.session from the
// scenario's PEP rule and recomputes every expected decision from the scenario
// policy. It also checks that each step's pep_event agrees with its dispatched
// flag, and that every sequence named in also_conformant holds the requests a
// PEP sends when it records a cancelled call's effects anyway. With --pdp, it also POSTs each request to <url>/access/v1/evaluation or
// <url>/access/v1/evaluations and compares the decisions. The PDP must be
// configured with the scenario policy.

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const vectorsPath = fileURLToPath(
  new URL("./coaz-mcp-session.json", import.meta.url),
);

const FLAGS = ["private_data", "untrusted_input"];
const PERMITTED_TOOLS = new Set(["crm.query_customers", "web.fetch", "http.post"]);
const DISPATCHED_BY_EVENT = {
  completed: true,
  cancelled_before_dispatch: false,
  timeout_after_dispatch: true,
};

function cleanSession() {
  return Object.fromEntries(FLAGS.map((flag) => [flag, false]));
}

// The scenario policy, as stated in the vectors file.
function decide(request) {
  if (request.action?.name !== "tools/call") return false;
  if (request.resource?.type !== "tool") return false;
  if (!PERMITTED_TOOLS.has(request.resource.id)) return false;
  const session = request.context?.session ?? {};
  if (
    request.resource.id === "http.post" &&
    session.private_data === true &&
    session.untrusted_input === true
  ) {
    return false;
  }
  return true;
}

// Authorization API: top-level keys are defaults for each item; an item's key replaces the default.
function batchItems(request) {
  return request.evaluations.map((item) => {
    const merged = {};
    for (const key of ["subject", "action", "resource", "context"]) {
      if (Object.hasOwn(item, key)) merged[key] = item[key];
      else if (Object.hasOwn(request, key)) merged[key] = request[key];
    }
    return merged;
  });
}

// The sessions a PEP sends under the scenario rule. With recordCancelled, the PEP
// also records the effects of a call it cancelled before dispatch, which the rule permits.
function sessions(vector, scenario, { recordCancelled = false } = {}) {
  let session = cleanSession();
  const sent = [];
  for (const step of vector.steps) {
    sent.push(session);
    const event = step.pep_event ?? "completed";
    const recorded =
      step.dispatched || (recordCancelled && event === "cancelled_before_dispatch");
    if (step.expected_decision && recorded) {
      session = { ...session };
      for (const flag of scenario.tools[step.request.resource.id].sets) session[flag] = true;
    }
  }
  return sent;
}

function withoutSession(request) {
  const { session, ...context } = request.context;
  return { ...request, context };
}

function checkSequence(vector, scenario, vectorsById) {
  const expected = sessions(vector, scenario);
  for (const [index, step] of vector.steps.entries()) {
    const where = `${vector.id} step ${index + 1}`;
    assert.deepEqual(step.request.context.session, expected[index], `${where}: context.session`);
    assert.equal(decide(step.request), step.expected_decision, `${where}: expected_decision`);
    if (!step.expected_decision) {
      assert.equal(step.dispatched, false, `${where}: a denied call is never dispatched`);
    }
    if (Object.hasOwn(step, "pep_event")) {
      assert.ok(Object.hasOwn(scenario.pep_events.values, step.pep_event), `${where}: unknown pep_event`);
      assert.ok(step.expected_decision, `${where}: pep_event on a denied call`);
      assert.equal(step.dispatched, DISPATCHED_BY_EVENT[step.pep_event], `${where}: pep_event and dispatched`);
    } else if (step.expected_decision) {
      assert.equal(step.dispatched, true, `${where}: a permitted call without pep_event completed`);
    }
  }
  for (const id of vector.also_conformant ?? []) {
    const other = vectorsById.get(id);
    assert.equal(other?.kind, "sequence", `${vector.id}: also_conformant ${id} is not a sequence`);
    assert.equal(other.steps.length, vector.steps.length, `${vector.id}: also_conformant ${id} length`);
    const alternative = sessions(vector, scenario, { recordCancelled: true });
    for (const [index, step] of other.steps.entries()) {
      const where = `${vector.id} also_conformant ${id} step ${index + 1}`;
      assert.deepEqual(
        withoutSession(step.request),
        withoutSession(vector.steps[index].request),
        `${where}: request apart from context.session`,
      );
      assert.deepEqual(step.request.context.session, alternative[index], `${where}: context.session`);
    }
  }
}

function checkBatch(vector) {
  const decisions = batchItems(vector.request).map(decide);
  assert.deepEqual(decisions, vector.expected_decisions, `${vector.id}: expected_decisions`);
}

async function post(url, body) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  assert.equal(response.status, 200, `${url}: HTTP ${response.status}`);
  return response.json();
}

async function checkPdp(vector, base) {
  if (vector.kind === "sequence") {
    for (const [index, step] of vector.steps.entries()) {
      const result = await post(`${base}/access/v1/evaluation`, step.request);
      assert.equal(result.decision, step.expected_decision, `PDP: ${vector.id} step ${index + 1}`);
    }
  } else {
    const result = await post(`${base}/access/v1/evaluations`, vector.request);
    assert.deepEqual(
      result.evaluations.map((evaluation) => evaluation.decision),
      vector.expected_decisions,
      `PDP: ${vector.id}`,
    );
  }
}

const args = process.argv.slice(2);
const pdpIndex = args.indexOf("--pdp");
const pdp = pdpIndex === -1 ? null : args[pdpIndex + 1]?.replace(/\/+$/, "");
if (pdpIndex !== -1 && !pdp) throw new Error("--pdp needs a base URL");

const corpus = JSON.parse(await readFile(vectorsPath, "utf8"));
const vectorsById = new Map(corpus.vectors.map((vector) => [vector.id, vector]));
assert.equal(vectorsById.size, corpus.vectors.length, "vector ids are unique");
for (const vector of corpus.vectors) {
  if (vector.kind === "sequence") checkSequence(vector, corpus.scenario, vectorsById);
  else if (vector.kind === "batch") checkBatch(vector);
  else throw new Error(`${vector.id}: unknown kind ${vector.kind}`);
  if (pdp) await checkPdp(vector, pdp);
}

console.log(
  `verified ${corpus.vectors.length} COAZ-MCP session vectors${pdp ? ` against ${pdp}` : ""}`,
);
