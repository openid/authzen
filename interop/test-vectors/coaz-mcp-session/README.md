# COAZ-MCP agent session vectors

`coaz-mcp-session.json` provides repository-level, non-normative vectors for
a PDP that decides MCP tool calls in the context of an agent session. No
AuthZEN specification yet defines how session state reaches the PDP. Here it
travels in `context.session`, set by the PEP, as an illustrative carrier until
an agent profile defines one (see
[#823](https://github.com/openid/authzen/issues/823)).

Every request uses the default `tools/call` mapping of the
[COAZ-MCP binding](../../../profiles/authzen-coaz-mcp-binding-1_0.md). The
scenario is stated in the file: three tools, a two-rule policy, and the rule the
PEP follows to update the session after each call. A PDP configured with that
policy should return the expected decisions.

The corpus covers:

- a sequence of single evaluations in which a call that is permitted from a
  clean session is denied once earlier calls have added private data and
  untrusted input to the session;
- the same sequence when the first call is permitted but cancelled before
  dispatch, so it adds nothing to the session;
- the same sequence when the first call times out after dispatch, so the PEP
  cannot tell whether it ran and records its effects;
- the same calls as one `/access/v1/evaluations` batch, where items are
  independent ([Access Evaluations API](../../../api/authorization-api-1_0.md#access-evaluations-request))
  and no state carries from one item to the next;
- a batch in which one item carries its own session.

The PEP rule for an unknown outcome is deliberately conservative: if the PEP
cannot tell whether a permitted call was dispatched (for example, a timeout
after dispatch), it records the call's effects as if it ran. Only a call the
PEP knows was never dispatched may leave the session unchanged.

## PEP-side use

A step may carry `pep_event`, the dispatch outcome the PEP observed for that
call: `completed` (the default), `cancelled_before_dispatch` or
`timeout_after_dispatch`. The scenario defines each value. A PEP-side harness
simulates the event, lets the PEP choose each request's `context.session`, and
compares what the PEP sends with the vector.

`sequence-timeout-after-dispatch` and `sequence-cancelled-before-dispatch` are
a pair that differs in one PEP event and one session flag. They test different
strengths of the rule:

- `sequence-timeout-after-dispatch` tests a requirement. Its requests are
  identical to `sequence-lethal-trifecta`'s, so the PDP cannot tell whether
  the PEP followed the rule. Only a PEP-side test can.
- `sequence-cancelled-before-dispatch` tests a permission. A PEP that records
  the cancelled call's effects anyway sends `sequence-lethal-trifecta`'s
  requests and is also conformant. `also_conformant` names that sequence, so a
  harness does not need to hard-code the alternative.

Fixed vectors cannot show where a PEP gets the session update. Some PDPs return
the updated session in their response, and a PEP that recomputes it from its
own copy of the tool effects matches these vectors as well as one that forwards
the PDP's update. The two differ only when the PDP's update and the PEP's table
disagree, which a test can produce by varying the update from a PDP double.
Takao Sato ([@Poke-nushi](https://github.com/Poke-nushi)) published a
[runnable probe](https://github.com/openid/authzen/issues/823#issuecomment-7859275910)
that does this as a separate control, alongside PEP-side runs of these
sequences.

Run the dependency-free verifier with:

```sh
node interop/test-vectors/coaz-mcp-session/verify-coaz-mcp-session-vectors.mjs
node interop/test-vectors/coaz-mcp-session/verify-coaz-mcp-session-vectors.mjs --pdp http://127.0.0.1:8080
```

The verifier rebuilds each sequence's `context.session` from the PEP rule and
recomputes every expected decision from the scenario policy. It also checks
each `pep_event` against the step's `dispatched` flag, and each
`also_conformant` sequence against the requests a PEP sends when it records a
cancelled call's effects. With `--pdp`, it
also sends each request to the PDP and compares the decisions.
