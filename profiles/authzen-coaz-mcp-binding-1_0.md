---
title: "COAZ-MCP 2026-07-28: COAZ Binding for the Model Context Protocol 2026-07-28"
abbrev: "coaz-mcp-2026-07-28"
category: std
date: 2026-02-13
ipr: none

docname: authzen-coaz-mcp-binding-1_0
consensus: true
workgroup: OpenID AuthZEN
keyword:
 - authorization
 - MCP
 - AuthZEN
 - fine-grained authorization
 - AI agents

stand_alone: true
smart_quotes: no
pi: [toc, sortrefs, symrefs, private]

author:
 -
    fullname: Atul Tulshibagwale
    organization: CrowdStrike
    email: atul.tulshibagwale@crowdstrike.com
 -
    fullname: Alex Olivier
    organization: Cerbos
    email: alex@cerbos.dev

normative:
  RFC2119:
  RFC8174:
  RFC7519:
  AUTHZEN:
    title: "Authorization API 1.0"
    target: https://openid.net/specs/authorization-api-1_0.html
    author:
      -
        name: Omri Gazitt
        org: Aserto
      -
        name: David Brossard
        org: Axiomatics
      -
        name: Atul Tulshibagwale
        org: SGNL
    date: 2026
  COAZFW:
    title: "COAZ: A Framework for Mapping Information Models to AuthZEN Authorization Requests"
    target: https://openid.net/specs/authzen-coaz-framework-1_0.html
    author:
      -
        name: Alex Olivier
        org: Cerbos    
      -
        name: Atul Tulshibagwale
        org: SGNL
    date: 2026
  MCP:
    title: "Model Context Protocol Specification, Version 2026-07-28"
    target: https://modelcontextprotocol.io/specification/2026-07-28
    author:
      -
        name: Anthropic
    date: 2026
  JSONRPC:
    title: "JSON-RPC 2.0 Specification"
    target: https://www.jsonrpc.org/specification
    date: 2013
  CEL:
    title: "Common Expression Language"
    target: https://cel.dev/
    author:
      -
        name: Google
    date: 2024

informative:
  RFC8707:
  OAUTH21:
    title: "The OAuth 2.1 Authorization Framework"
    target: https://datatracker.ietf.org/doc/html/draft-ietf-oauth-v2-1-12
    date: 2024

--- abstract

This specification defines COAZ-MCP 2026-07-28, the COAZ binding — as defined
by the COAZ Framework {{COAZFW}} — for version 2026-07-28 of the Model Context
Protocol (MCP) {{MCP}}. It defines how MCP
JSON-RPC messages are mapped into requests to the OpenID AuthZEN Authorization
API {{AUTHZEN}}, enabling MCP gateways and servers to perform fine-grained,
parameter-level authorization through an AuthZEN Policy Decision Point (PDP).
The binding defines a fixed *default mapping* for each MCP method, so that all
MCP messages can be authorized without per-operation configuration, and allows
MCP servers to override the default for a specific tool by *declaring* a mapping
in the tool's `_meta` using Common Expression Language (CEL) {{CEL}}. It
also defines how an MCP server advertises declared mappings so that clients can
understand how authorization will be performed, and how a PEP MAY filter the
results of MCP list methods so that a caller sees only the tools, prompts, and
resources it is permitted to see.

--- middle

# Introduction

The Model Context Protocol {{MCP}} enables AI agents (MCP clients) to discover
and invoke capabilities offered by MCP servers — tools, resources, prompts, and
more — over JSON-RPC {{JSONRPC}}. Authorization in MCP relies on OAuth 2.1
{{OAUTH21}}, but OAuth alone leaves some concerns unaddressed:

- The access token may carry scopes, but the resources a given call is actually
  permitted to touch depend on the user and on dynamic, fine-grained policy that
  scopes cannot express.

- If the OAuth access token is issued to the agent — which may act autonomously
  on behalf of a human user who is not present, or with a human in the loop —
  there is no standard mechanism to capture, per request, the identity of the
  user on whose behalf the agent acts as distinct from the agent itself.

The OpenID AuthZEN Authorization API {{AUTHZEN}} provides standardized,
fine-grained authorization using the Subject-Action-Resource-Context (SARC)
model. The COAZ Framework {{COAZFW}} defines, in a protocol-neutral way, how to
project the information model of a protocol into an AuthZEN Authorization API
request. This specification is COAZ-MCP 2026-07-28, the COAZ *binding* for
MCP: it binds that framework to the information model of MCP protocol version
2026-07-28.

## MCP Protocol Version {#mcp-version}

Each MCP protocol version can add, remove, or change methods and their
parameters, and the default mappings in this binding depend on those details.
This binding is therefore pinned to a single MCP protocol version, 2026-07-28
{{MCP}}, in the same way that a binding to HTTP is pinned to an HTTP version,
and that version is part of the binding's name. A later MCP protocol version is
covered by a new version of this binding that carries that MCP version in its
name. Until such a binding exists, requests introduced by a later MCP version
are unknown methods and fail closed ({{unknown-methods}}); notifications remain
pass-through ({{pass-through}}). Methods that earlier MCP versions define and
2026-07-28 removed are covered in {{earlier-versions}}.

This binding authorizes **all** MCP messages. It does
so by defining a fixed default mapping for each MCP method ({{default-mappings}}),
which a PEP applies unless an MCP server has declared a more specific mapping for
a particular tool ({{declared-mappings}}). In addition, a PEP MAY filter the
results of the MCP list methods (`tools/list`, `prompts/list`, and
`resources/list`) so that each listed item is returned only if the caller is
permitted to see it ({{list-filtering}}).

## Requirements Notation and Conventions

The key words "MUST", "MUST NOT", "REQUIRED", "SHALL", "SHALL NOT", "SHOULD",
"SHOULD NOT", "RECOMMENDED", "NOT RECOMMENDED", "MAY", and "OPTIONAL" in this
document are to be interpreted as described in BCP 14 {{RFC2119}} {{RFC8174}}
when, and only when, they appear in all capitals, as shown here.

## Terminology

This specification uses the terms defined in the COAZ Framework {{COAZFW}} —
notably *binding*, *information model*, *input variable*, *mapping*, *literal*,
*expression*, *default mapping*, *declared mapping*, *PEP*, and *PDP* — and adds
the following:

MCP Client:
: An AI agent or application that connects to MCP servers and invokes their
  capabilities. The MCP Client acts as the caller.

MCP Server:
: A service that exposes tools, resources, and prompts to MCP clients via the
  Model Context Protocol.

MCP Gateway:
: An *optional* intermediary between an MCP client and one or more MCP servers.
  Where present, a gateway MAY act as the PEP on behalf of the MCP server.

Tool:
: A callable capability exposed by an MCP server, described by a name,
  description, and input schema.

COAZ:
: Compatible with OpenID AuthZEN (pronounced "cozy"). The framework {{COAZFW}}
  of which this specification is a binding.

# Relationship to the COAZ Framework {#framework-conformance}

This binding fulfils the binding conformance requirements of the COAZ Framework
{{COAZFW}} as summarized below; each row is specified in the referenced section.

| Framework requirement | This binding |
|:---|:---|
| Information model | `params`, `token` ({{information-model}}) |
| Mapping location | `net.openid.authzen/coaz-mcp` key in a tool's `_meta`; otherwise the default mapping ({{declared-mappings}}, {{default-mappings}}) |
| Literal/expression discriminator | framework default: `$` prefix, `$$` escape ({{expressions}}) |
| Expression language | framework default: Common Expression Language {{CEL}} ({{expressions}}) |
| Envelopes | `evaluation` and `evaluations`; `for_each` permitted, with a PEP-configured maximum ({{mapping-envelopes}}) |
| Operations in scope | All client-to-server MCP 2026-07-28 requests, per the default mapping table, plus methods from earlier versions; pass-through set listed ({{default-mappings}}, {{earlier-versions}}) |
| Default mapping behavior | Per-method default mapping table ({{default-mappings}}) |
| Declared mapping behavior | MCP server MAY declare a mapping for a tool; overrides the default for that tool ({{declared-mappings}}) |
| Trust-anchored fields | `subject.id` SHOULD be anchored to the subject-identity claim; when it is, it is enforced by verification against `$token.sub`, and a mapping MAY override its source for edge cases ({{declared-mappings}}) |
| Error transport | JSON-RPC 2.0 error responses ({{error-handling}}) |
| Discoverability | Declared mappings advertised in the `tools/list` response ({{declaring-support}}) |
| List result filtering (binding-specific; OPTIONAL) | PEP MAY filter `tools/list`, `prompts/list`, and `resources/list` results using the Resource Search API or Access Evaluation(s) ({{list-filtering}}) |

## Architecture

The response to `tools/list` carries each tool definition, and, for tools
that declare a mapping, the mapping in that tool's `_meta`. Because the mapping
travels in the protocol itself, it reaches every party that can act as the PEP.
This binding supports both deployment shapes:

- **Gateway as PEP.** Where an MCP gateway sits between clients and servers, it
  obtains each tool's declared mapping by observing the `tools/list` response
  it proxies, with no out-of-band configuration. This is what lets a gateway —
  often operated by a platform or IT team with no knowledge of a specific
  server's business logic — enforce authorization that the server itself
  defined: the MCP server declares *how* its operations are to be authorized,
  and the gateway enforces it.

- **Server as PEP.** Where no gateway is present, the MCP server enforces its
  own declared mappings, and the default mappings for everything else, calling
  the PDP directly.

In both shapes, carrying the mapping in `tools/list` also makes it available to
the MCP client, so that the client (or the LLM driving it) can understand how a
call will be authorized and shape tool arguments appropriately.

The following non-normative example illustrates this benefit. A `get_report`
tool retrieves a financial report. `report_id` is needed for the tool to work,
so JSON Schema marks it `required`. `audit_ticket` is optional: the tool works
without it, and most callers never supply it:

~~~ json
{
  "name": "get_report",
  "description": "Retrieve a financial report",
  "inputSchema": {
    "type": "object",
    "properties": {
      "report_id":    { "type": "string", "description": "Canonical report identifier" },
      "audit_ticket": { "type": "string", "description": "Optional audit ticket reference" }
    },
    "required": ["report_id"]
  }
}
~~~
{: #fig-client-example-schema title="Tool definition without a declared mapping"}

Suppose the deployment's policy lets analysts read most reports freely but
allows reports classified as restricted to be read only with an open audit
ticket. Whether `audit_ticket` is needed depends on the report and on the
caller, so JSON Schema cannot express it: the field cannot be marked
`required`, and nothing in the schema says that it bears on authorization. A
client reading only the schema has no reason to supply it, so an agent working
an audit omits it and is denied.

With the declared mapping below, the client learns that `audit_ticket` is
projected into the authorization `context`. It can therefore supply the ticket
it is working under on the first attempt, instead of finding out from a denial
that the ticket mattered:

~~~ json
{
  "name": "get_report",
  "description": "Retrieve a financial report",
  "inputSchema": {
    "type": "object",
    "properties": {
      "report_id":    { "type": "string", "description": "Canonical report identifier" },
      "audit_ticket": { "type": "string", "description": "Optional audit ticket reference" }
    },
    "required": ["report_id"]
  },
  "_meta": {
    "net.openid.authzen/coaz-mcp": {
      "evaluation": {
        "subject":  { "type": "identity", "id": "$token.sub" },
        "action":   { "name": "get_report" },
        "resource": { "type": "report", "id": "$params.arguments.report_id" },
        "context":  {
          "agent": "$token.?client_id",
          "audit_ticket": "$params.arguments.?audit_ticket"
        }
      }
    }
  }
}
~~~
{: #fig-client-example-mapping title="Client usage of a declared mapping"}

The mapping tells the client which inputs authorization depends on. It does not
reveal the policy, and it confers no privilege: the PDP applies the same policy
whether or not the client has read the mapping, and the client only gains the
ability to supply relevant inputs up front.

When an MCP message is processed, the PEP — the MCP gateway or the MCP server
itself — selects the applicable mapping (declared, if present for the tool;
otherwise the default mapping for the method), constructs the corresponding
AuthZEN request, and calls the PDP before allowing the message to take
effect.

~~~ ascii-art
+-------------+      +-------------+        +-------------+      +-------------+
| MCP Client  |      | MCP Gateway |        | MCP Server  |      | AuthZen PDP |
+-------------+      +-------------+        +-------------+      +-------------+
       |                    |                      |                    |
       |  1. tools/list     |    1. tools/list     |                    |
       +------------------->+--------------------->+                    |
       |                    |  tools incl. any     |                    |
       |  tools incl. any   |  COAZ mapping in     |                    |
       |  mapping in _meta  |  _meta               |                    |
       |                    +<---------------------+                    |
       +<-------------------+                      |                    |
       |                    |                      |                    |
       |  2. MCP request    |   3. authorize       |                    |
       +------------------->+----------------------+------------------->|
       |                    |                      |   permit / deny    |
       |                    +<---------------------+--------------------+
       |                    |  4. forward request  |                    |
       |                    +--------------------->|  (5. server MAY    |
       |                    |                      |   re-authorize)    |
       |                    |   6. response        |                    |
       |  6. response       +<---------------------+                    |
       +<-------------------+                      |                    |
       v                    v                      v                    v
~~~
{: #fig-coaz-architecture title="COAZ enforcement for MCP messages"}

Steps 3 and 5 are alternatives. If a gateway acts as the PEP it calls the PDP;
otherwise the server does. It is possible, but redundant, for both to call the
PDP.

# Information Model {#information-model}

This binding exposes two input variables to expressions:

`params`:
: A map corresponding to the `params` object of the MCP JSON-RPC request being
  authorized. For `tools/call` this includes `name` (the tool name) and
  `arguments` (the caller-supplied values); for other methods it contains that
  method's parameters as defined by {{MCP}}. Fields are accessed using standard
  CEL field or index notation (e.g., `params.name`, `params.arguments.id`,
  `params.uri`, or `params.arguments["customer-id"]`).

`token`:
: A map corresponding to the complete set of decoded claims of the JWT-formatted
  {{RFC7519}} OAuth access token used to authorize the request. All claims are
  available, including but not limited to `sub`, `iss`, `aud`, `exp`, and
  `client_id`. Claims are accessed using standard CEL field or index notation
  (e.g., `token.sub`, `token.aud`, `token.client_id`).

## The Subject-Identity Claim {#subject-identity-claim}

The AuthZEN `subject` identifies the principal on whose behalf authorization is
requested. Throughout this binding, `subject.id` is derived from a single token
claim, the **subject-identity claim**, which by convention is `sub` — hence the
expression `$token.sub` used in the mappings below.

Where an access token is issued with the agent as the principal (so `sub`
identifies the *agent*, not the human user on whose behalf it acts), a deployment
MAY designate a different claim — an on-behalf-of claim — as the subject-identity
claim, so that `subject.id` carries the human user. When a deployment designates
an on-behalf-of claim `C`, every use of `$token.sub` as `subject.id` in this
binding (in default mappings, in declared mappings, and in the verification of
{{declared-mappings}}) is read as `$token.C`. The agent identity remains in
`context.agent` (typically `$token.?client_id`) regardless. The designated claim
MUST be agreed between the PEP and the token issuer; absent any designation, the
subject-identity claim is `sub`.

# Expressions and Literals {#expressions}

This binding uses the framework's defaults unchanged ({{COAZFW}}): expressions
are written in Common Expression Language {{CEL}}, and the leading-`$`
discriminator with its `$$` escape distinguishes them from literals. A string
value beginning with `$` is a CEL expression evaluated against the `params` and
`token` input variables (e.g., `$token.sub`, `$params.arguments.id`,
`$params.arguments.amount > 10000 ? 'high' : 'standard'`); any other value is a
literal, used verbatim (e.g., the string `customer`, the number `10`, the
boolean `true`); `$$50` denotes the literal string `$50`. Within an expression,
ordinary CEL syntax applies, including CEL's own single-quoted string literals.

Per the COAZ expression contract ({{COAZFW}}), a CEL expression MUST evaluate
to a single JSON value — a scalar, list, or map. A list or map returned by an
expression is a single field value and does not, by itself, produce multiple
evaluations. To populate an OPTIONAL field from a claim or parameter that may
be absent, an expression MUST use CEL optional selection (the `.?` operator,
e.g. `$token.?client_id`), which omits the field from the request when the key
is missing; plain field selection on a missing key is an evaluation error.

An expression whose evaluation results in an error, or that yields absent or
null for a REQUIRED field (`subject`, `action`, or `resource`), is a mapping
error ({{mapping-errors}}). Every mapping in this binding — including every
default mapping — contains CEL expressions, so a conforming PEP MUST include a
CEL evaluator; there is no expression-free conformance level.

The following example illustrates how the input variables are populated. Given
the `tools/call` request:

~~~ json
{
  "jsonrpc": "2.0",
  "id": 2,
  "method": "tools/call",
  "params": {
    "name": "get_customer",
    "arguments": { "id": "cust-12345", "case": "case-67890" }
  }
}
~~~
{: #fig-tools-call title="Example tools/call JSON-RPC request"}

and an access token with decoded claims:

~~~ json
{
  "sub": "alice@example.com",
  "client_id": "http://agentprovider.com/agent-app-id",
  "iss": "https://auth.example.com",
  "aud": "https://mcp.example.com",
  "exp": 1750000000
}
~~~
{: #fig-token-claims title="Example decoded access token claims"}

expressions resolve as follows:

| Expression | Resolved value |
|:---|:---|
| `$params.name` | `"get_customer"` |
| `$params.arguments.id` | `"cust-12345"` |
| `$token.sub` | `"alice@example.com"` |
| `$token.?client_id` | `"http://agentprovider.com/agent-app-id"` |
| `customer` | `"customer"` (literal) |
{: #fig-cel-resolution title="Expression and literal resolution"}

# Mapping Envelopes {#mapping-envelopes}

As defined by the COAZ Framework ({{COAZFW}}), a mapping is a JSON object with
a single top-level member — its envelope — whose key names the AuthZEN API to
call. This binding permits both envelope keys defined by the framework:

- `evaluation` — a template for a single-decision Access Evaluation request.
  Every default mapping in this binding but one uses this envelope
  ({{default-mappings}}), and it is the RECOMMENDED envelope for declared
  mappings that require one decision.

- `evaluations` — a template for a multi-decision Access Evaluations request,
  for operations whose single invocation requires more than one decision (see
  {{fig-coaz-multi}} and {{subscriptions}}).

A mapping whose top-level structure is anything other than exactly one of these
two keys is malformed, and the PEP MUST treat it as a mapping error
({{mapping-errors}}).

This binding permits `for_each` in an entry of an `evaluations` array, as the
COAZ Framework defines it {{COAZFW}}, for operations that carry a list of
entities that each need a decision. The PEP MUST be configured with the
maximum number of evaluations a constructed request may contain. A mapping
that would produce more than that maximum, or no evaluations at all, is a
mapping error ({{mapping-errors}}). The message is allowed only if every
decision is a permit.

A PDP used with this binding MUST support the Access Evaluation API. Where a
declared mapping uses the `evaluations` envelope, the PEP MUST either send the
constructed request to the Access Evaluations API or, if its PDP does not
support that API, issue one Access Evaluation request per entry — applying the
top-level defaults to each entry exactly as {{AUTHZEN}} defines — and allow the
message only if every decision is a permit.

# Declaring a Mapping {#declaring-support}

An MCP server declares a mapping for a tool by including a mapping object under
the `net.openid.authzen/coaz-mcp` key of that tool's `_meta` object in the
`tools/list` response. `_meta` is the MCP extension point for attaching
additional metadata to protocol objects {{MCP}}; the key uses a reverse-DNS
prefix of the OpenID Foundation, as MCP recommends, so that it cannot collide
with keys defined by MCP or by other extensions. The mapping is deliberately not
placed in `inputSchema`, which is a JSON Schema document describing the tool's
arguments and is not a namespace this binding controls.

The presence of the `net.openid.authzen/coaz-mcp` key in a tool's `_meta`
indicates the tool carries a declared mapping; its absence means the default
mapping for `tools/call` applies. No separate marker field is used. A PEP MUST
ignore any other `_meta` keys when selecting a mapping.

Because the declared mapping is carried in the `tools/list` response, it is
available to any MCP gateway on the path — which can therefore enforce it as
the PEP without out-of-band configuration ({{framework-conformance}}) — and to
the MCP client, satisfying the framework's discoverability capability. When MCP
Server Cards become available, the declared mapping SHOULD also be included
there.

The following non-normative example shows a `tools/list` response with one tool
that declares a mapping and one that does not:

~~~ json
{
  "tools": [
    {
      "name": "get_customer",
      "description": "Get customer details",
      "inputSchema": {
        "type": "object",
        "properties": {
          "id":   { "type": "string", "description": "The customer identifier" },
          "case": { "type": "string", "description": "The case being worked on" }
        },
        "required": ["id"]
      },
      "_meta": {
        "net.openid.authzen/coaz-mcp": {
          "evaluation": {
            "subject": { "type": "identity", "id": "$token.sub" },
            "action": { "name": "get_customer" },
            "resource": { "type": "customer", "id": "$params.arguments.id" },
            "context": { "agent": "$token.?client_id", "case": "$params.arguments.case" }
          }
        }
      }
    },
    {
      "name": "get_local_weather",
      "description": "Get weather for the local area",
      "inputSchema": {
        "type": "object",
        "properties": { "zip": { "type": "string", "description": "Zip code" } },
        "required": ["zip"]
      }
    }
  ]
}
~~~
{: #fig-tools-list title="Example tools/list response with a declared mapping"}

`get_customer` declares a mapping; `get_local_weather` does not and is therefore
authorized by the default `tools/call` mapping ({{default-mappings}}).

# Default Mappings {#default-mappings}

This binding defines a default mapping for each MCP method. A PEP MUST apply the
default mapping for a method unless a declared mapping applies to the specific
operation ({{declared-mappings}}).

Every default mapping except that for `subscriptions/listen`
({{subscriptions}}) uses the `evaluation` envelope ({{mapping-envelopes}}),
and all of them share the following `subject` and `context`, which establish
the subject (the user on whose behalf the agent acts) and the agent context:

~~~ json
{
  "evaluation": {
    "subject": { "type": "identity", "id": "$token.sub" },
    "context": { "agent": "$token.?client_id" },
    "action":   { "...": "per-method" },
    "resource": { "...": "per-method" }
  }
}
~~~
{: #fig-default-envelope title="Shared default-mapping shape"}

For methods that target the MCP server as a whole rather than a specific item,
`resource.id` identifies this MCP server. MCP requires access tokens to be
audience-bound to the target server via resource indicators {{RFC8707}}, so the
server identity is carried in the `aud` claim. The default mappings express this
as `$token.aud`, with the following normative resolution: `resource.id` MUST be a
single string identifying this server. When `aud` is a single string, that value
is used directly. When `aud` is an array (as permitted by {{RFC7519}}), the PEP
MUST select the single member that identifies this server (its own resource
identifier per {{RFC8707}}) and use that value; `resource.id` MUST NOT be set to
an array. If the PEP cannot resolve `aud` to exactly one server-identifying
value, it is a mapping error ({{mapping-errors}}). A PEP that knows its own
resource identifier from configuration MAY use it directly instead of deriving
it from `aud`.

This binding targets MCP protocol version 2026-07-28 {{MCP}}. The default
mappings below cover every client-to-server request defined by that version
except `server/discover`: `tools/list`, `tools/call`, `resources/list`,
`resources/templates/list`, `resources/read`, `prompts/list`, `prompts/get`,
`completion/complete`, and `subscriptions/listen`. `server/discover` and every
notification are pass-through operations ({{pass-through}}). Methods defined
only by earlier MCP versions are covered in {{earlier-versions}}.

## Tools

The default mappings for the list methods (`tools/list`, `resources/list`, and
`prompts/list`) authorize the act of listing on the MCP server as a whole. They
do not determine which items appear in the list; a PEP MAY additionally filter
the listed items as defined in {{list-filtering}}.

~~~ jsonc
// tools/list
{ "evaluation": {
    "subject": { "type": "identity", "id": "$token.sub" },
    "context": { "agent": "$token.?client_id" },
    "action": { "name": "tools/list" },
    "resource": { "type": "mcp_server", "id": "$token.aud" } } }

// tools/call  (applies when the tool declares no mapping)
{ "evaluation": {
    "subject": { "type": "identity", "id": "$token.sub" },
    "context": { "agent": "$token.?client_id" },
    "action": { "name": "tools/call" },
    "resource": { "type": "tool", "id": "$params.name" } } }
~~~

## Resources

~~~ jsonc
// resources/list   (resources/templates/list uses the same shape; only
//                   action.name differs)
{ "evaluation": {
    "subject": { "type": "identity", "id": "$token.sub" },
    "context": { "agent": "$token.?client_id" },
    "action": { "name": "resources/list" },
    "resource": { "type": "mcp_server", "id": "$token.aud" } } }

// resources/read
{ "evaluation": {
    "subject": { "type": "identity", "id": "$token.sub" },
    "context": { "agent": "$token.?client_id" },
    "action": { "name": "resources/read" },
    "resource": { "type": "resource", "id": "$params.uri" } } }
~~~

## Prompts

~~~ jsonc
// prompts/list
{ "evaluation": {
    "subject": { "type": "identity", "id": "$token.sub" },
    "context": { "agent": "$token.?client_id" },
    "action": { "name": "prompts/list" },
    "resource": { "type": "mcp_server", "id": "$token.aud" } } }

// prompts/get
{ "evaluation": {
    "subject": { "type": "identity", "id": "$token.sub" },
    "context": { "agent": "$token.?client_id" },
    "action": { "name": "prompts/get" },
    "resource": { "type": "prompt", "id": "$params.name" } } }
~~~

## Completion

~~~ jsonc
// completion/complete
{ "evaluation": {
    "subject": { "type": "identity", "id": "$token.sub" },
    "context": { "agent": "$token.?client_id" },
    "action": { "name": "completion/complete" },
    "resource": {
      "type": "$params.ref.type == 'ref/prompt' ? 'prompt' : 'resource'",
      "id":   "$params.ref.type == 'ref/prompt' ? params.ref.name : params.ref.uri" } } }
~~~

## Subscriptions {#subscriptions}

A `subscriptions/listen` request opens a stream on which the server delivers
the notifications the client opts in to. The `notifications` filter in its
`params` lists those notification types and, in `resourceSubscriptions`, the
URIs of the resources whose updates the client wants. `resourceSubscriptions`
replaces the `resources/subscribe` method of earlier MCP versions
({{earlier-versions}}).

The default mapping asks for one decision on opening the stream, against the
server, and one decision per subscribed URI, in the shape of the
`resources/subscribe` mapping, using `for_each` ({{mapping-envelopes}}):

~~~ jsonc
// subscriptions/listen
{ "evaluations": {
    "subject": { "type": "identity", "id": "$token.sub" },
    "context": { "agent": "$token.?client_id" },
    "evaluations": [
      { "action": { "name": "subscriptions/listen" },
        "resource": { "type": "mcp_server", "id": "$token.aud" },
        "context": { "agent": "$token.?client_id", "notifications": "$params.notifications" } },
      { "for_each": "$params.notifications.?resourceSubscriptions",
        "action": { "name": "resources/subscribe" },
        "resource": { "type": "resource", "id": "$item" } } ] } }
~~~

A request with no `resourceSubscriptions` constructs the stream decision
alone. The stream is opened only if every decision is a permit, so a denied
URI refuses the whole request, and the client can retry with fewer URIs.

Notifications delivered on the stream are pass-through and are not authorized
individually. A `notifications/resources/updated` notification reveals that a
resource has changed, so a policy that restricts which resources a subject may
read SHOULD restrict `resources/subscribe` on the same resources.

## Logging

In 2026-07-28 a client sets the log level for an individual request in
`params._meta["io.modelcontextprotocol/logLevel"]`, which replaces the
`logging/setLevel` method and is itself deprecated {{MCP}}. No default mapping
projects it. Two requests that differ only in their requested log level, or in
whether they request one at all, therefore construct the same AuthZEN request
and receive the same decision ({{omitted-inputs}}).

A deployment whose policy depends on the requested log level MUST enforce that
condition independently of the default mappings. For a tool, a declared mapping
MAY instead project the level, for example as
`"log_level": "$params._meta[?'io.modelcontextprotocol/logLevel']"` in
`context`, which omits the field when no level is requested.

## Pass-through Operations {#pass-through}

The following are pass-through: the PEP MUST NOT call the PDP for them and MUST
allow them to proceed. They are listed explicitly so that the absence of a
mapping is never interpreted as a deny.

- `server/discover`, which establishes the session and acts on no server
  resource, as `initialize` does in earlier versions ({{earlier-versions}}).

- all notifications (`notifications/*`), in either direction, which carry no
  `id` and expect no response. This includes notifications that a later MCP
  version or an extension defines, not only those listed here. For example,
  2026-07-28 defines `notifications/cancelled`, `notifications/progress`,
  `notifications/message`, `notifications/resources/updated`,
  `notifications/resources/list_changed`, `notifications/tools/list_changed`,
  `notifications/prompts/list_changed`, and
  `notifications/subscriptions/acknowledged`.

## Unknown Methods {#unknown-methods}

A request whose `method` has neither a default mapping defined by this binding
nor an applicable declared mapping, and that is not in the pass-through set
above, MUST be denied: the PEP MUST NOT allow it to proceed and MUST return an
authorization denial ({{authorization-denial}}). This ensures that methods
introduced by future MCP versions or extensions fail closed rather than bypassing
authorization. The pass-through set is the only set of methods that proceed
without a PDP decision.

## Multi Round-Trip Requests

In MCP 2026-07-28 a server does not send `sampling/createMessage`,
`elicitation/create`, or `roots/list` to the client as separate JSON-RPC
requests. Instead, it answers a client request with an `InputRequiredResult`
that carries those requests in `inputRequests`, and the client retries the
original request with its answers in `params.inputResponses`, together with
any opaque `params.requestState` the server returned.

A retry is an ordinary client request, and the PEP MUST process it as a new
request. The PEP MUST authorize it with the mapping for its method, applying
the mapping and calling the PDP afresh, and MUST NOT reuse the decision, or
any AuthZEN request, constructed for an earlier attempt. Policy, the selected
mapping, or the inputs may have changed since the earlier attempt.
`inputResponses` and `requestState` are part of `params` and are therefore
available to expressions; no default mapping projects them. Authorizing the server's embedded input requests
themselves is out of scope for this version of the binding.

## Methods from Earlier MCP Versions {#earlier-versions}

MCP 2026-07-28 removed several methods that earlier protocol versions define.
A PEP that also serves clients using an earlier protocol version MUST apply the
following default mappings to those methods, in addition to the mappings
above.

~~~ jsonc
// logging/setLevel   (replaced in 2026-07-28 by a per-request log level in
//                     _meta)
{ "evaluation": {
    "subject": { "type": "identity", "id": "$token.sub" },
    "context": { "agent": "$token.?client_id", "level": "$params.level" },
    "action": { "name": "logging/setLevel" },
    "resource": { "type": "mcp_server", "id": "$token.aud" } } }

// resources/subscribe   (resources/unsubscribe uses the same shape; only
//                        action.name differs. Replaced in 2026-07-28 by
//                        subscriptions/listen)
{ "evaluation": {
    "subject": { "type": "identity", "id": "$token.sub" },
    "context": { "agent": "$token.?client_id" },
    "action": { "name": "resources/subscribe" },
    "resource": { "type": "resource", "id": "$params.uri" } } }

// tasks/get   (tasks/result and tasks/cancel use the same shape; only
//              action.name differs)
{ "evaluation": {
    "subject": { "type": "identity", "id": "$token.sub" },
    "context": { "agent": "$token.?client_id" },
    "action": { "name": "tasks/get" },
    "resource": { "type": "task", "id": "$params.taskId" } } }

// tasks/list
{ "evaluation": {
    "subject": { "type": "identity", "id": "$token.sub" },
    "context": { "agent": "$token.?client_id" },
    "action": { "name": "tasks/list" },
    "resource": { "type": "mcp_server", "id": "$token.aud" } } }
~~~

For earlier protocol versions, `initialize` and `ping` are also pass-through
operations: they establish and maintain the session and act on no server
resource.

In earlier protocol versions, `sampling/createMessage`, `elicitation/create`,
and `roots/list` are JSON-RPC requests sent by the server to the client. The
PEP model in this binding authorizes client-to-server requests using the
client's access token, which is not the appropriate identity for
server-initiated requests. Authorization of those requests is out of scope for
this version of the binding.

# Declared Mappings {#declared-mappings}

An MCP server MAY declare a mapping for a tool by including it under the
`net.openid.authzen/coaz-mcp` key of the tool's `_meta` ({{declaring-support}}). A declared mapping has the same
shape as a default mapping — an envelope naming the AuthZEN API and a template
for that API's request body ({{mapping-envelopes}}) — and uses the same
expression and literal rules ({{expressions}}). A declared mapping MAY use
either the `evaluation` or the `evaluations` envelope: `evaluation` suffices
for most tools, while `evaluations` serves tools whose single invocation
requires multiple decisions.

A declared mapping for a tool **overrides the default `tools/call` mapping for
that tool only**. It does not affect the default mapping for any other method or
for `tools/call` of any other tool.

The subject identifier (`subject.id`) SHOULD be anchored to the subject-identity
claim of the validated access token. A declared mapping SHOULD include a
`subject` — the request's `subject` under the `evaluation` envelope, or the
top-level `subject` under the `evaluations` envelope — whose `id` is set to an
expression resolving to the subject-identity claim ({{subject-identity-claim}})
— that is, `$token.sub` (or `$token.C` where an on-behalf-of claim `C` is
designated). Where `subject.id` is set to the subject-identity claim, the PEP
MUST verify that its resolved value equals that claim in the validated access
token, treating a mismatch as a mapping error ({{mapping-errors}}); this is the
trust-anchored, verification-enforced case defined by the COAZ Framework
({{COAZFW}}), and it prevents an MCP server — the party being authorized — from
asserting the identity of a different subject.

Some deployments cannot convey the subject identity in a token claim — for
example, an agentic deployment whose access token is issued to the agent while
the identity of the acting user is carried outside the token. For these edge
cases a declared mapping MAY override `subject.id` with a value derived from
elsewhere in the operation's inputs; because full override via a CEL expression
is already available, any field of the incoming request — token claim, request
parameter, or otherwise — can be mapped to `subject.id`. An overridden
`subject.id` SHOULD still be derived from the validated token rather than from
caller-controlled request parameters. When a declared mapping sets `subject.id`
from a source the PEP cannot verify against a token claim, the subject identity
is asserted by the mapping author rather than anchored to the token; a PEP —
particularly a gateway enforcing a mapping authored by an MCP server — SHOULD
emit a warning in this case, and deployments SHOULD account for the additional
trust this places in the mapping author (see {{security-considerations}}).

If a declared mapping omits `subject` or `subject.id`, the PEP MUST supply the
default subject identifier, `$token.sub` (or `$token.C`), so that every request
still carries a token-anchored subject.

To close off identity smuggling, a declared mapping using the `evaluations`
envelope MUST NOT set `subject` within any entry of its `evaluations` array;
the single top-level `subject` applies to all evaluations. A PEP MUST reject a
declared mapping that places `subject` inside an `evaluations` entry as a
mapping error.

A declared mapping MAY otherwise shape the `subject`: it MAY set
`subject.type` and additional subject attributes (under `properties`, per
{{AUTHZEN}}), so that different invocations can produce different subject objects.
If a declared mapping omits `subject.type`, the PEP MUST supply `identity`. Any
subject attribute other than `subject.id` — including `subject.type` — is
untrusted input, exactly like declared `action`, `resource`, and `context`
attributes; only the verified `subject.id` is trustworthy as the authenticated
identity. See {{security-considerations}}.

For autonomous-agent use cases the `context` MUST include the agent identity
(typically `$token.?client_id`).

## Single-evaluation Example

The declared mapping for `get_customer` in {{fig-tools-list}} uses the
`evaluation` envelope. Applied to the request and token in {{fig-tools-call}}
and {{fig-token-claims}}, it produces the following Access Evaluation request,
sent to the Access Evaluation API:

~~~ json
{
  "subject": { "type": "identity", "id": "alice@example.com" },
  "action": { "name": "get_customer" },
  "resource": { "type": "customer", "id": "cust-12345" },
  "context": { "agent": "http://agentprovider.com/agent-app-id", "case": "case-67890" }
}
~~~
{: #fig-authzen-single title="Resulting Access Evaluation request (single decision)"}

## Multi-evaluation Example

A tool that copies an object requires two checks: `read` on the source and
`write` on the destination. The mapping therefore uses the `evaluations`
envelope: the two checks are entries in the `evaluations` array, and the shared
`subject` and `context` remain at the top level of the request body. As in
every declared mapping, `subject.id` is set to `$token.sub` and verified by the
PEP.

~~~ json
{
  "name": "copy_object",
  "description": "Copy a storage object from one location to another",
  "inputSchema": {
    "type": "object",
    "properties": {
      "source":      { "type": "string", "description": "Source object location" },
      "destination": { "type": "string", "description": "Destination object location" }
    },
    "required": ["source", "destination"]
  },
  "_meta": {
    "net.openid.authzen/coaz-mcp": {
      "evaluations": {
        "subject": { "type": "identity", "id": "$token.sub" },
        "context": { "agent": "$token.?client_id" },
        "evaluations": [
          { "action": { "name": "read" },
            "resource": { "type": "storage_object", "id": "$params.arguments.source" } },
          { "action": { "name": "write" },
            "resource": { "type": "storage_object", "id": "$params.arguments.destination" } }
        ]
      }
    }
  }
}
~~~
{: #fig-coaz-multi title="Declared mapping with multiple evaluations"}

For a `tools/call` to `copy_object` with arguments
`{"source": "/bucket/reports/q1.pdf", "destination": "/bucket/archive/q1.pdf"}`,
the resulting Access Evaluations request, sent to the Access Evaluations API,
is:

~~~ json
{
  "subject": { "type": "identity", "id": "alice@example.com" },
  "context": { "agent": "http://agentprovider.com/agent-app-id" },
  "evaluations": [
    { "action": { "name": "read" },
      "resource": { "type": "storage_object", "id": "/bucket/reports/q1.pdf" } },
    { "action": { "name": "write" },
      "resource": { "type": "storage_object", "id": "/bucket/archive/q1.pdf" } }
  ]
}
~~~
{: #fig-authzen-multi title="Resulting Access Evaluations request (multiple evaluations)"}

## Conditional Expression Example

CEL conditionals and built-ins MAY be used in any expression. A `transfer_funds`
tool derives values from arguments and token claims, including a `subject.type`
that varies with the caller's roles. The mapping sets `subject.id` to `$token.sub`,
which the PEP verifies against the token ({{declared-mappings}}). Because the
declared `subject.type` is untrusted, a policy that grants elevated access MUST do
so on the basis of the verified `subject.id`, not the declared `subject.type`:

~~~ json
{
  "name": "transfer_funds",
  "description": "Transfer funds between accounts",
  "inputSchema": {
    "type": "object",
    "properties": {
      "from_account": { "type": "string" },
      "to_account":   { "type": "string" },
      "amount":       { "type": "number" },
      "currency":     { "type": "string" }
    },
    "required": ["from_account", "to_account", "amount", "currency"]
  },
  "_meta": {
    "net.openid.authzen/coaz-mcp": {
      "evaluation": {
        "subject": {
          "type": "$token.roles.exists(r, r == 'treasury') ? 'treasury_user' : 'standard_user'",
          "id": "$token.sub"
        },
        "action": { "name": "$params.arguments.currency == 'USD' ? 'domestic_transfer' : 'international_transfer'" },
        "resource": {
          "type": "account",
          "id": "$params.arguments.from_account",
          "properties": {
            "sensitivity": "$params.arguments.amount > 10000 ? 'high' : 'standard'"
          }
        },
        "context": { "agent": "$token.?client_id", "target_account": "$params.arguments.to_account" }
      }
    }
  }
}
~~~
{: #fig-coaz-conditions title="Declared mapping using CEL conditional expressions"}

# Filtering List Results {#list-filtering}

The default mappings for `tools/list`, `prompts/list`, and `resources/list`
({{default-mappings}}) decide whether the caller may list at all. They do not
decide which items the caller sees: an unfiltered response discloses every
tool, prompt, or resource the MCP server offers, including those the caller is
not permitted to use. This section defines an OPTIONAL behavior by which a PEP
removes from a list response the items the caller is not permitted to see.

List filtering is a fixed behavior of this binding, applied to the response of a
list method. It is not a COAZ mapping: it does not use the mapping envelope, it
cannot be declared or overridden by an MCP server, and it does not change how
any mapping is selected or resolved.

## Applicability

A PEP MAY perform list filtering. Whether it does so is a deployment decision;
it requires no change to the MCP server or the MCP client. When a PEP performs
list filtering for a list method, it MUST do so as specified in this section.

List filtering is applied only after the list request has been permitted by its
default mapping and the MCP server has returned a successful response. A list
request that is denied, or that results in a mapping error, is refused as
specified in {{error-handling}} and is never filtered.

## Filtering Request

For each listed item, the PEP determines whether the subject may see it, using
the following SARC values:

| List method | action.name | resource.type | resource.id (item identifier) |
|:---|:---|:---|:---|
| `tools/list` | `tools/list` | `tool` | the tool's `name` |
| `prompts/list` | `prompts/list` | `prompt` | the prompt's `name` |
| `resources/list` | `resources/list` | `resource` | the resource's `uri` |
{: #fig-list-filter-table title="SARC values for list filtering"}

The `subject` and `context` are those of the default mapping for the list
method, resolved for the same request: `subject` is
`{ "type": "identity", "id": $token.sub }`, with `subject.id` anchored to the
subject-identity claim ({{subject-identity-claim}}), and `context` is
`{ "agent": $token.?client_id }`.

The action deliberately reuses the list method's name. In the default mapping
the action applies to a resource of type `mcp_server` ("may this subject list
this server?"); in list filtering it applies to the individual item ("may this
subject see this tool in a listing?"). The `resource.type` values are those used
by the default mappings for `tools/call`, `prompts/get`, and `resources/read`,
so that policy refers to the same resource identifiers for visibility and for
use.

A PEP MUST obtain the visibility of the listed items in one of the following
ways:

- **Resource Search.** The PEP sends one Resource Search request
  ({{AUTHZEN}}, Section 8) with the `subject`, `action`, and `context` above and
  a `resource` containing only the `type`. If the response is paginated, the PEP
  MUST retrieve every page. An item is visible if and only if the search results
  contain a resource whose `type` and `id` are equal to the item's
  `resource.type` and identifier.

- **Access Evaluation(s).** The PEP evaluates one decision per listed item,
  either as a single Access Evaluations request ({{AUTHZEN}}, Section 7) whose
  `evaluations` array contains one entry per item, or as one Access Evaluation
  request per item. An item is visible if and only if its decision is `true`.

Resource Search requires the PDP to know the set of items that exist (for
example, the tools offered by each MCP server). Access Evaluation(s) does not,
because the PEP supplies the items from the list response, and it works with
any AuthZEN PDP. A PEP SHOULD use Resource Search only when its PDP supports the
Resource Search API (as indicated by `search_resource_endpoint` in the PDP's
metadata) and has knowledge of the listed items.

The following non-normative example shows the Resource Search request a PEP
sends to filter the `tools/list` response of {{fig-tools-list}} for the token of
{{fig-token-claims}}:

~~~ json
{
  "subject": { "type": "identity", "id": "alice@example.com" },
  "action": { "name": "tools/list" },
  "resource": { "type": "tool" },
  "context": { "agent": "http://agentprovider.com/agent-app-id" }
}
~~~
{: #fig-list-filter-search title="Resource Search request for filtering tools/list"}

If the PDP responds:

~~~ json
{
  "results": [
    { "type": "tool", "id": "get_local_weather" },
    { "type": "tool", "id": "delete_customer" }
  ]
}
~~~
{: #fig-list-filter-results title="Resource Search response"}

the PEP returns a `tools/list` response containing only `get_local_weather`.
`get_customer` is removed because it is not in the results, and
`delete_customer` is ignored because the MCP server did not list it.

## Constructing the Filtered Response

The PEP MUST return the MCP server's list response with every item that is not
visible removed, and MUST NOT otherwise modify the retained items, including
any `x-authzen-mapping` they carry. In particular:

- The PEP MUST NOT add items to the list. Search results that do not correspond
  to an item in the MCP server's response MUST be ignored.

- Where the list response is paginated by MCP (`nextCursor`), the PEP filters
  each page independently and MUST pass `nextCursor` through unchanged. A
  filtered page MAY be empty while `nextCursor` is still present.

## Failure Handling

List filtering fails closed. If the PEP cannot reach the PDP, receives an
invalid or unparseable response, or cannot retrieve every page of a Resource
Search response, it MUST treat the outcome as a PDP communication error
({{pdp-errors}}) and MUST NOT return the unfiltered list. An item whose
visibility cannot be determined MUST be treated as not visible.

## Relationship to Operation Authorization

List filtering controls what a caller can see. It does not authorize any
operation. Each subsequent `tools/call`, `prompts/get`, or `resources/read` is
authorized independently by its default or declared mapping, regardless of
whether the item appeared in a filtered list. A tool that is visible may still
be denied when called, and an MCP server MUST NOT rely on list filtering in
place of operation authorization (see {{security-considerations}}).

Resource templates (`resources/templates/list`) and tasks (`tasks/list`) are not
covered by list filtering in this version of the binding.

# PEP Behavior {#pep-behavior}

When an MCP message is processed, the PEP MUST:

1. Apply every rewrite or normalization known to the PEP that can change the
   JSON-RPC `method`, mapping selection, or a value exposed through a binding
   input variable. The resulting message is the evaluated message.

2. Determine the JSON-RPC `method`. If it is a pass-through operation
   ({{default-mappings}}), allow it without calling the PDP.

3. Select the applicable mapping: for a `tools/call` whose tool declares an
   mapping in its `_meta`, use the declared mapping; otherwise use the default mapping
   for the method. A method that is neither in the pass-through set nor has a
   mapping MUST be denied ({{default-mappings}}).

4. Populate `params` from the request's `params` object and `token` from the
   decoded, validated access token claims.

5. Resolve the mapping: literals verbatim, `$`-prefixed values by evaluating the
   CEL expression ({{expressions}}).

6. Anchor the subject identity: where a mapping sets `subject.id` to the
   subject-identity claim ({{subject-identity-claim}}) — as every default mapping
   does — the effective `subject.id` of every decision in the constructed request
   — the request's `subject` under the `evaluation` envelope; the top-level
   subject and, after any override, the subject of each `evaluations` entry under
   the `evaluations` envelope — MUST equal the value of that claim in the validated
   access token, and the PEP MUST treat a mismatch as a mapping error
   ({{mapping-errors}}) and not call the PDP. Where a declared mapping instead
   overrides `subject.id` from another source ({{declared-mappings}}), the PEP
   cannot perform this verification and SHOULD emit a warning. A declared mapping
   MUST NOT carry a per-evaluation `subject`; if one is present, treat the request
   as a mapping error and do not call the PDP.

7. Construct the AuthZEN request from the resolved mapping and send it to the
   API named by the mapping's envelope ({{mapping-envelopes}}): the Access
   Evaluation API for `evaluation`, the Access Evaluations API for
   `evaluations`.

8. Before applying a permit, verify that the message's `method`, selected
   mapping, and input-variable values are semantically unchanged from those of
   the evaluated message. Harmless serialization differences do not constitute
   a change. If any of these values changed, the PEP MUST re-evaluate the final
   message or refuse it; it MUST NOT apply the earlier permit to the changed
   message.

9. Enforce the response: if every decision is `true` (permit), allow the message
   to proceed; if any decision is `false` (deny), do not allow it and return a
   JSON-RPC error ({{authorization-denial}}).

10. If the message is a `tools/list`, `prompts/list`, or `resources/list` request
    and the PEP performs list filtering, filter the MCP server's successful
    response before returning it to the caller ({{list-filtering}}).

# Error Handling {#error-handling}

This binding reports the COAZ denial and error categories ({{COAZFW}}) as
JSON-RPC 2.0 {{JSONRPC}} error responses. In every case the PEP MUST NOT allow
the message to proceed. As required by {{JSONRPC}}, the `id` of each error
response MUST equal the `id` of the request that caused it, or be `null` if the
request `id` could not be determined.

## Mapping Errors {#mapping-errors}

A mapping error occurs when the PEP cannot construct a valid AuthZEN request —
for example, an expression references a missing field, an expression fails to
evaluate, or the mapping is malformed. The PEP MUST return error code `-32602`
(Invalid params). The `message` SHOULD describe the failure.

~~~ json
{
  "jsonrpc": "2.0",
  "id": 456,
  "error": {
    "code": -32602,
    "message": "COAZ mapping error: expression '$params.arguments.region' failed: no such key 'region'"
  }
}
~~~
{: #fig-mapping-error title="JSON-RPC error response for a mapping failure"}

## Authorization Denial {#authorization-denial}

A denial is the normal course of policy enforcement, not a fault; it is
conveyed as a JSON-RPC error response because that is the channel {{JSONRPC}}
provides for refusing a request. When one or more decisions are deny, the PEP
MUST return an error response with code `-32001`. This code is drawn from the JSON-RPC 2.0 {{JSONRPC}} range
reserved for implementation-defined server errors (`-32000` to `-32099`); a
code outside that range, such as `-32401`, is non-conformant with {{JSONRPC}}
and MUST NOT be used. The `message` MAY be populated from an implementation-
defined reason conveyed in the decision `context` of the {{AUTHZEN}} response;
note that {{AUTHZEN}} does not define a standard key for this, so the PEP MUST
NOT assume a specific field name.

~~~ json
{
  "jsonrpc": "2.0",
  "id": 789,
  "error": {
    "code": -32001,
    "message": "Access denied: insufficient permissions for customer record"
  }
}
~~~
{: #fig-denial-error title="JSON-RPC error response for an authorization denial"}

Implementations MAY alternatively surface an authorization denial as a tool
result with `isError` set to `true`, where the MCP message and deployment make
that distinction meaningful; the choice between a protocol-level error and a
tool-level error result is left to the implementation.

## PDP Communication Errors {#pdp-errors}

If the PEP cannot reach the PDP or receives an invalid response, it MUST return
error code `-32603` (Internal error). This includes a failure while filtering a
list response ({{list-filtering}}); in that case the PEP MUST NOT return the
unfiltered list.

~~~ json
{
  "jsonrpc": "2.0",
  "id": 101,
  "error": { "code": -32603, "message": "Authorization service unavailable" }
}
~~~
{: #fig-pdp-error title="JSON-RPC error response for a PDP communication failure"}

# Security Considerations

## Token Integrity

The access token referenced by the `token` input variable MUST be validated by
the PEP before its claims are used. The PEP MUST verify the token signature,
issuer, audience, and expiration in accordance with {{RFC7519}} and the OAuth
framework in use. Because default mappings for server-scoped operations use the
`aud` claim as the resource identifier, correct audience validation and
resource-indicator binding {{RFC8707}} are essential.

## Zero-Trust for AI Agents

This binding represents the human user as the AuthZEN Subject and the AI agent
as part of the Context. This separation lets policies evaluate the trust level of
the user and the agent independently, supporting zero-trust architectures for AI
agent interactions.

## Subject Identity

The subject identifier (`subject.id`) SHOULD be anchored to the subject-identity
claim of the validated access token. Every default mapping sets it to `$token.sub`,
and where a declared mapping sets it to the subject-identity claim the PEP verifies
that the resolved value equals the subject of the validated access token, rejecting
any mismatch ({{declared-mappings}}). This verification is essential where the PEP
is an MCP gateway and the declared mapping is authored by the MCP server: without
it, the server — the party being authorized — could assert the identity of any
principal and obtain a decision for a user the caller never authenticated as.

This binding uses SHOULD rather than MUST so that agentic deployments whose
acting-user identity is not carried in a verifiable token claim can still map a
`subject.id` ({{declared-mappings}}). This flexibility is a deliberate trade-off:
a `subject.id` that the PEP cannot verify against a token claim is only as
trustworthy as the mapping author and the source it is drawn from. Deployments
SHOULD prefer token-anchored subject identities, SHOULD surface a warning when a
mapping overrides `subject.id` from an unverifiable source, and MUST weigh, in
their threat model, the trust placed in whoever authored such a mapping. Where the
PEP is a gateway enforcing a mapping authored by a less-trusted MCP server, an
unverifiable `subject.id` SHOULD NOT be relied upon as an authenticated identity.

## Untrusted Declared-Mapping Attributes

A declared mapping is supplied by the MCP server, which is the party whose
operation is being authorized. Every attribute it produces — `action`,
`resource`, `context`, and all subject attributes other than the verified
`subject.id`, including `subject.type` — is untrusted input to the PDP. PDP
policies MUST NOT treat an attribute that originates from a declared mapping as
authoritative for identity or privilege; for example, a policy MUST NOT grant
access on the basis of a `subject.type` or `context` attribute that the mapping
could freely set. The trustworthy authorization inputs are the verified
`subject.id` and any attributes the PDP itself obtains from trusted sources.

## Mapping Integrity

A declared mapping is supplied by the MCP server. A PEP SHOULD validate that a
declared mapping is well-formed and that its expressions reference only defined
properties, and MUST verify the trust-anchored `subject.id` ({{declared-mappings}}),
before relying on it. The trust placed in the server as the author of declared
mappings MUST be considered in the deployment's threat model.

## Authorization Granularity and Omitted Inputs {#omitted-inputs}

An AuthZEN decision applies to the request constructed by the selected mapping.
Two MCP messages that differ only in an input the mapping does not project can
therefore construct the same AuthZEN request and receive the same decision.
This can be intentional for a coarse-grained mapping, but the omitted input is
not thereby evaluated by the PDP.

For every input on which authorization is intended to depend, the mapping MUST
project that input into the AuthZEN request or the deployment MUST enforce the
same condition independently. A PEP MUST NOT represent a permit as evidence
that the PDP evaluated an omitted input. The operation-binding check in
{{pep-behavior}} prevents a permit from being transplanted onto a changed
message after evaluation; it does not make omitted inputs authorization-relevant.

## List Filtering Is Not Operation Authorization

List filtering ({{list-filtering}}) reduces what a caller can discover; it is not
a security boundary for invoking operations. A caller can invoke a tool, prompt,
or resource by name or URI without having seen it in a list. Every operation
MUST therefore be authorized by its own default or declared mapping, whether or
not list filtering is in use.

Because a declared mapping can make a tool's authorization depend on its
arguments, visibility in a list cannot predict whether a particular call will
be permitted. Policy authors SHOULD keep visibility policy (the list-method
actions on `tool`, `prompt`, and `resource`) consistent with operation policy,
so that callers are not shown items they can never use.

## Fail-Closed Enforcement

As required by the framework, the PEP MUST fail closed: a mapping error, a
denial, or a PDP communication failure all result in the message being refused.
When list filtering is in use, a failure to filter results in the list response
being refused rather than returned unfiltered.

## Transport Security

All communication between the PEP and the PDP MUST use TLS, as specified in the
transport requirements of {{AUTHZEN}}.

## Deployment Coverage

Implementers SHOULD ensure that at least one COAZ-aware PEP in the deployment
path authorizes each in-scope MCP message. If no PEP processes the mapping, no
AuthZEN authorization occurs and access control falls back to other mechanisms.

# IANA Considerations

This specification has no IANA actions.

--- back

# Relationship to Other Specifications

## COAZ Framework

This specification is a binding of the COAZ Framework {{COAZFW}}. The framework
defines the protocol-neutral model — mappings shaped as AuthZEN Access
Evaluations requests, the literal/expression distinction, the expression
contract, and the conformance requirements. This binding binds that model to
MCP's information model and JSON-RPC transport.

## OpenID AuthZEN Authorization API

The constructed request and the decision response are defined by {{AUTHZEN}}.
This binding uses the Access Evaluation API for single-decision mappings —
including every default mapping — and the Access Evaluations API where a
declared mapping requires multiple decisions ({{mapping-envelopes}}). A PEP that
filters list results MAY additionally use the Resource Search API
({{list-filtering}}).

## Model Context Protocol

This binding extends the MCP {{MCP}} tool definition with the
`net.openid.authzen/coaz-mcp` key in the tool's `_meta`. It is backward
compatible: servers and clients that do not understand it ignore the key, and the default mappings still allow a
PEP to authorize their messages.

## OAuth 2.1

This binding complements OAuth 2.1 {{OAUTH21}}. OAuth provides authentication and
coarse-grained authorization via scopes; this binding enables fine-grained,
parameter-level decisions that consider the specific resources and context of
each message.

# Acknowledgements

The authors would like to thank Martin Besozzi for the original proposal on
AuthZEN integration for fine-grained authorization in MCP, and the members of
the OpenID AuthZEN Working Group for their ongoing work on the Authorization API
standard.

# Notices

Copyright (c) 2025 The OpenID Foundation.

The OpenID Foundation (OIDF) grants to any Contributor, developer, implementer,
or other interested party a non-exclusive, royalty free, worldwide copyright license to
reproduce, prepare derivative works from, distribute, perform and display, this
Implementers Draft, Final Specification, or Final Specification Incorporating Errata
Corrections solely for the purposes of (i) developing specifications, and (ii)
implementing Implementers Drafts, Final Specifications, and Final Specification
Incorporating Errata Corrections based on such documents, provided that attribution
be made to the OIDF as the source of the material, but that such attribution does not
indicate an endorsement by the OIDF.

The technology described in this specification was made available from contributions
from various sources, including members of the OpenID Foundation and others.
Although the OpenID Foundation has taken steps to help ensure that the technology
is available for distribution, it takes no position regarding the validity or scope of any
intellectual property or other rights that might be claimed to pertain to the
implementation or use of the technology described in this specification or the extent
to which any license under such rights might or might not be available; neither does it
represent that it has made any independent effort to identify any such rights. The
OpenID Foundation and the contributors to this specification make no (and hereby
expressly disclaim any) warranties (express, implied, or otherwise), including implied
warranties of merchantability, non-infringement, fitness for a particular purpose, or
title, related to this specification, and the entire risk as to implementing this
specification is assumed by the implementer. The OpenID Intellectual Property
Rights policy (found at openid.net) requires contributors to offer a patent promise not
to assert certain patent claims against other contributors and against implementers.
OpenID invites any interested party to bring to its attention any copyrights, patents,
patent applications, or other proprietary rights that may cover technology that may be
required to practice this specification.
