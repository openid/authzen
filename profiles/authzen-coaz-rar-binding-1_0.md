---
title: "COAZ-RAR: COAZ Binding for OAuth 2.0 Rich Authorization Requests - Draft 1"
abbrev: "coaz-rar"
category: std
ipr: none
docname: authzen-coaz-rar-binding-1_0
workgroup: OpenID AuthZEN
consensus: true
v: 3
stand_alone: true
smart_quotes: no
pi: [toc, sortrefs, symrefs, private]
keyword:
 - authorization
 - AuthZEN
 - OAuth
 - rich authorization requests
 - fine-grained authorization
author:
 -
    fullname: "Omri Gazitt"
    organization: "Independent"
    email: "ogazitt@gmail.com"
normative:
  RFC2119:
  RFC8174:
  RFC9396:
  AUTHZEN:
    title: "Authorization API 1.0"
    target: "https://openid.net/specs/authorization-api-1_0-final.html"
    date: 2026-01-11
    author:
      - ins: "OpenID Foundation AuthZEN Working Group"
        org: "OpenID Foundation"
  COAZFW:
    title: "COAZ: A Framework for Mapping Information Models to AuthZEN Authorization Requests"
    target: "https://openid.github.io/authzen/authzen-coaz-framework-1_0.html"
    date: 2026
    author:
      - name: "Alex Olivier"
        org: "Cerbos"
      - name: "Atul Tulshibagwale"
        org: "CrowdStrike"
  ISSUANCE:
    title: "AuthZEN Profile for OAuth 2.0 Token Issuance"
    target: "https://openid.github.io/authzen/authzen-oauth-token-issuance-1_0.html"
    date: 2026
    author:
      - name: "Omri Gazitt"
        org: "Independent"
  RARMETA: I-D.ietf-oauth-rar-metadata-remediation
  CEL:
    title: "Common Expression Language"
    target: "https://cel.dev/"
    date: 2024
    author:
      - name: "Google"
informative:
  RFC8414:
  RFC9728:
  AUTHMETA: I-D.zehavi-oauth-authority-metadata
  COAZMCP:
    title: "COAZ-MCP 2026-07-28: COAZ Binding for the Model Context Protocol 2026-07-28"
    target: "https://openid.github.io/authzen/authzen-coaz-mcp-binding-1_0.html"
    date: 2026
    author:
      - name: "Atul Tulshibagwale"
        org: "CrowdStrike"
      - name: "Alex Olivier"
        org: "Cerbos"
  MCP:
    title: "Model Context Protocol Specification, Version 2026-07-28"
    target: "https://modelcontextprotocol.io/specification/2026-07-28"
    date: 2026
--- abstract

This specification defines COAZ-RAR, the COAZ binding, as defined by the COAZ
Framework {{COAZFW}}, for OAuth 2.0 Rich Authorization Requests {{RFC9396}}.
An authorization details type is typically defined by one party and processed
by another: the authorization server that decides whether to grant an entry of
that type. This binding lets the definer of a type publish, once, how an entry
of that type maps onto an OpenID AuthZEN Authorization API request {{AUTHZEN}}.
The authorization server applies that mapping at token issuance, under the
AuthZEN profile for OAuth 2.0 token issuance {{ISSUANCE}}, so that the Policy
Decision Point is asked about what the entry actually requests. The mapping is
published as a member of the type's entry in the authorization details types
metadata defined by {{RARMETA}}.

--- middle

# Introduction

Rich Authorization Requests {{RFC9396}} let a client ask for structured,
fine-grained access: a payment to a named creditor for a stated amount, read
access to one patient's records, a set of file paths. Each entry in an
`authorization_details` array has a `type`, and the type determines which
members the entry may carry and what they mean.

A type is usually defined by someone other than the authorization server (AS)
that processes it. Open banking and health ecosystems define types that many
servers must handle, which is why {{Section 2.1 of RFC9396}} recommends
collision-resistant type names for APIs "expected to be deployed across
different servers." The resource server (RS) whose API a type describes is
another definer. So is a Model Context Protocol {{MCP}} server, whose tools
are type definitions in all but name.

RFC 9396 leaves the decision to grant an entry to each AS. Two pieces of
adjacent work narrow that gap from different sides:

- The AuthZEN profile for OAuth 2.0 token issuance {{ISSUANCE}} lets an AS
  externalize the issuance decision to a Policy Decision Point (PDP). It
  decomposes an entry along RFC 9396's common data fields (`locations`,
  `actions`, `datatypes`) and asks one question per cell. It does not decompose
  `identifier`, `privileges`, or any type-specific member, so for a type whose
  meaning lives in its own members, such as the creditor and amount of a
  payment, the PDP never sees what the decision is about.

- {{RARMETA}} defines an AS metadata endpoint that publishes a JSON Schema for
  each type, and a challenge with which an RS that refuses a call tells the
  client exactly which entry to request.

Neither says how an entry of a given type becomes an authorization question.
The party that knows is the type's definer. The COAZ Framework {{COAZFW}}
exists for exactly this split between a party that describes an operation and
a party that enforces it: COAZ-MCP {{COAZMCP}} lets an MCP server declare, in
a tool's metadata, how a call to that tool maps onto an AuthZEN request,
so that a gateway with no knowledge of the server's business logic can
enforce it.

This specification is COAZ-RAR, the COAZ binding for authorization details. It
treats an authorization details type as the operation description, and the
types metadata of {{RARMETA}} as the place a mapping is published. The AS
applies the mapping at issuance, to each cell of each requested entry, in
place of the per-cell mapping of {{ISSUANCE}}. It is a companion to
{{ISSUANCE}}. Apart from the mapping, it changes {{ISSUANCE}} only for a type
that declares `authzen_cells` ({{lists}}).

The RS still decides each call for itself ({{call-time}}). The mapping helps
there only as a shared vocabulary: it states the questions a decision about
the type turns on, so the RS can ask its PDP in the same terms.

## Requirements Notation and Conventions

The key words "MUST", "MUST NOT", "REQUIRED", "SHALL", "SHALL NOT", "SHOULD",
"SHOULD NOT", "RECOMMENDED", "NOT RECOMMENDED", "MAY", and "OPTIONAL" in this
document are to be interpreted as described in BCP 14 {{RFC2119}} {{RFC8174}}
when, and only when, they appear in all capitals, as shown here.

## Terminology

This specification uses the terms defined in the COAZ Framework {{COAZFW}},
notably binding, information model, input variable, mapping, literal,
expression, default mapping, declared mapping, PEP, and PDP, and the terms
authorization details, authorization details type, and common data fields
defined by {{RFC9396}}. It adds the following:

Entry:
: One object in an `authorization_details` array.

Cell:
: One combination of a `locations` value, an `actions` value, and, where
  present, a `datatypes` value of an entry. {{Section 2.2 of RFC9396}} defines an
  entry as the product of these values; a cell is one element of that product.
  For a type that declares `authzen_cells`, the location or the action of a
  cell can instead come from an element of a list in the entry
  ({{lists}}).

Type Definer:
: The party that defines an authorization details type and its meaning: an
  ecosystem, a resource server operator, or an MCP server.

Prospective Token:
: The set of claims the AS will place in the access token it is about to
  issue, as known before the PDP is asked.

# Relationship to the COAZ Framework

This binding fulfils the binding conformance requirements of the COAZ
Framework {{COAZFW}} as summarized below; each row is specified in the
referenced section. The PEP is the AS, deciding whether to grant an entry
under {{ISSUANCE}}.

| Framework requirement | This binding |
|---|---|
| Information model | `detail`, `cell`, `token`, `params` ({{information-model}}) |
| Mapping location | `authzen_mapping` in the type's metadata entry, else the default ({{declaring}}) |
| Literal/expression discriminator | Framework default: `$` prefix, `$$` escape ({{expressions}}) |
| Expression language | Framework default: CEL {{CEL}} ({{expressions}}) |
| Envelopes | `evaluation` and `evaluations`; `for_each` permitted ({{envelopes}}) |
| Operations in scope | One cell of one entry; no pass-through set ({{operations}}) |
| Default mapping behavior | The per-cell mapping of {{ISSUANCE}} ({{default-mapping}}) |
| Declared mapping behavior | The type definer MAY declare a mapping; it overrides the default for that type ({{declared-mappings}}) |
| Trust-anchored fields | `subject.id`, by verification ({{declared-mappings}}) |
| Error transport | OAuth error responses ({{errors}}) |
| Discoverability | The types metadata endpoint of {{RARMETA}} ({{declaring}}) |

## Architecture {#architecture}

~~~ ascii-art
 Type definer -----> AS types metadata endpoint
 (ecosystem, RS,     { "<type>": { "schema": {...},
  MCP server)                      "authzen_mapping": {...} } }

 +--------+
 |        |                        +----------------+
 |        |  (1) call              |       RS       |
 |        |----------------------->| (or gateway)   |
 |        |<-----------------------|                |
 |        |  (2) 401, remediation  +----------------+
 |        |
 |        |                        +----------------+      +-------+
 |        |  (3) token request     |                | (4)  |       |
 | Client |----------------------->|       AS       |----->|       |
 |        |<-----------------------|                |      |       |
 |        |  token                 +----------------+      |       |
 |        |                                                |  PDP  |
 |        |                        +----------------+      |       |
 |        |  (5) retry             |       RS       | (6)  |       |
 |        |----------------------->| (or gateway)   |----->|       |
 |        |<-----------------------|                |      |       |
 |        |  200                   +----------------+      +-------+
 +--------+
~~~
{: #fig-architecture title="Policy-driven issuance and access"}

1. The client calls the RS with a token that does not cover the call.
2. The RS answers with the remediation challenge of {{RARMETA}}, naming the
   entry the client needs.
3. The client requests a token for that entry.
4. The AS splits the entry into cells as {{ISSUANCE}} does, applies the
   type's mapping to each cell, and asks the PDP. It issues a token for what
   the PDP permits. **This step is what this binding defines.**
5. The client retries the call with the new token.
6. The RS asks the PDP before permitting the call, in the vocabulary the
   mapping defines ({{call-time}}).

Steps 1 and 2 are absent when a client requests an entry without having been
refused, as with a standing grant. Step 6 occurs on every call the token
covers.

Both decisions, whether to issue the token and whether to permit the call,
are policy decisions made by a PDP through the same Authorization API. The
type's mapping is what lets the two be asked in the same terms, so that
policy about a type can be written once.

The PDP at step 4 and the PDP at step 6 need not be the same. In a
cross-domain deployment the AS's PDP holds the policy of the organization
whose user or agent is asking, and the RS's PDP holds the policy of the
organization that owns the resource. The mapping gives them a common
vocabulary without requiring a common policy.

# Information Model {#information-model}

This binding exposes four input variables to expressions:

`detail`:
: A map holding the entry being evaluated, with every member it carries,
  including `type`, after any enrichment by the AS ({{enrichment}}).

`cell`:
: The cell being evaluated ({{cells}}): a map with a `location` key
  (string), an `action` key (string), a `datatype` key (string) that is present only when the cell has a datatype,
  and a `name` key (string) holding the action name {{ISSUANCE}} forms for the
  cell: the action alone, or the action and datatype joined by a colon. For a
  type that declares `authzen_cells`, `cell` also has an `item` key holding
  the list element the cell came from ({{lists}}).

`token`:
: A map of the claims of the token about to be issued ({{prospective-token}}).

`params`:
: The entry in the shape COAZ-MCP {{COAZMCP}} exposes for `tools/call`: a
  map whose `name` is the tool's name for a type adopted from an MCP tool and
  the entry's `type` otherwise, and whose `arguments` is the entry without its
  `type` member. It exists so that a mapping written for an MCP tool runs
  unchanged when that tool is also used as an authorization details type
  ({{mcp-tools}}).

## Cells {#cells}

The cells of an entry and their order are those of the
Authorization Detail Tuple section of {{ISSUANCE}}, including its substitutions
for absent members: an absent `locations` takes each requested target, an
absent `actions` takes the reserved name `authorization_detail`, and an absent
`datatypes` yields cells without a `datatype` key. Unless the type declares
`authzen_cells` ({{lists}}), this binding does not change how many cells
an entry has; it changes only how each cell becomes evaluations.

## Lists of Permissions {#lists}

Some types put what the client wants in a list. The `files` type of
{{Section 2.1 of RFC9396}} (Figure 4) is one:

~~~ json
{
  "type": "https://scheme.example.org/files",
  "locations": ["https://example.com/files"],
  "permissions": [
    { "path": "/myfiles/A", "access": ["read"] },
    { "path": "/myfiles/A/X", "access": ["read", "write"] }
  ]
}
~~~
{: #fig-files-entry title="RFC 9396 Figure 4"}

This entry asks for three things: read `/myfiles/A`, read `/myfiles/A/X`,
and write `/myfiles/A/X`. {{ISSUANCE}} only splits an entry along
`locations`, `actions`, and `datatypes`, so on its own it asks the PDP one
question about the whole entry, and one refused path refuses all of them.

To let the AS grant some of them and not others, the type definer declares
the list in the type's metadata ({{declaring}}):

~~~ json
"authzen_cells": {
  "items": "permissions",
  "locations": "path",
  "actions": "access"
}
~~~

This tells the AS that each element of `permissions` is its own request,
that an element's `path` is its location, and that its `access` is its
actions. The AS asks the PDP one question for each path and access value,
using the type's mapping (the default mapping, if none is declared). If the
PDP denies write on `/myfiles/A/X`, the AS removes `write` from that element
and grants the rest ({{ex-files}}).

The members of `authzen_cells` are:

`items`:
: REQUIRED. String. The name of the list: a member of the entry whose value
  is an array of objects.

`locations`:
: OPTIONAL. String. The name of the member of each element that holds its
  locations.

`actions`:
: OPTIONAL. String. The name of the member of each element that holds its
  actions.

`datatypes`:
: OPTIONAL. String. The name of the member of each element that holds its
  datatypes.

`locations`, `actions`, and `datatypes` are named after the common data
fields of {{Section 2.2 of RFC9396}}, and each says which member of an
element plays that field's role. Each value is a member name, not a path or
an expression. The member it names holds either a string, which is one
value, or a non-empty array of strings.

An element asks for every combination of its values, just as an entry does.
For each element, in order, the AS forms one cell for each combination of a
location, an action, and a datatype (if there are any datatypes):

- If `authzen_cells` names a member for that field, the values come from
  that member of the element.
- If it does not, the values come from the entry, as {{ISSUANCE}} forms
  them.

For the `files` entry above, that gives three cells: (`/myfiles/A`,
`read`), (`/myfiles/A/X`, `read`), and (`/myfiles/A/X`, `write`).

`cell.item` holds the element, so a declared mapping can read members of it
that `authzen_cells` does not name. The default mapping needs nothing more
than `cell.location` and `cell.name`, so a type like `files` needs no
declared mapping.

The following are mapping errors ({{errors}}):

- `items` is missing from the entry, is not an array of objects, or is
  empty.
- An element is missing a member that `authzen_cells` names, or that member
  is not a string or a non-empty array of strings.

The AS MUST limit the number of cells it forms for one entry, and MUST reject
an entry over that limit with `invalid_authorization_details` before asking
the PDP, for the reasons {{ISSUANCE}} gives under Request Amplification.

Declaring `authzen_cells` says two things about the type: that an element
asks for every combination of its values, and that removing values or
elements makes the grant smaller. Both are true for files. The second is not
true for a bulk payment, where removing a line changes the payment, or for a
list of required approvers, where removing one makes the grant bigger. Types
like those do not declare it, and are granted all or nothing.

`authzen_cells` reaches one level down: the list is a member of the entry,
and the members it names are members of each element. A list inside an
element is not split further; it is part of the element, and is decided
with it. A type that needs to narrow at a deeper level has other options:

- The client sends several entries, each small enough to be decided whole.
- The type is decided whole, using `for_each` where it needs one decision
  per element ({{envelopes}}).
- The PDP returns the narrowed entry itself, in the `authorization_details`
  key of {{ISSUANCE}} ({{narrowing}}).
- The type definer reshapes the type, so that what should be narrowed sits
  one level down.

## Narrowing a List {#narrowing}

When the PDP denies some cells of an entry whose type declares
`authzen_cells`, the AS removes what was denied. This replaces "A Denied
Cell Narrows an Entry" of {{ISSUANCE}} for such an entry. For each element:

1. Group the element's cells by the values they take from the element. Cells
   that differ only in values taken from the entry are in the same group. A
   group survives only if every cell in it was permitted.
2. If no group survives, remove the element.
3. If the surviving groups are every combination of the values they use,
   keep the element, with each named member reduced to those values.
4. Otherwise, replace the element with several copies of it, each reduced as
   in step 3, that together hold exactly the surviving groups.

A member that held a string still holds a string, and a member that held an
array still holds an array. Nothing else in the entry or its elements
changes. The AS never widens an element to cover a group that did not
survive, so it can never grant something the PDP did not permit.

For `files`, each element names one path, so step 3 always applies: denying
write on `/myfiles/A/X` leaves that element with `"access": ["read"]`. Step
4 is needed only when an element names two members that each hold several
values. Suppose a type's element is:

~~~ json
{ "paths": ["/a", "/b"], "access": ["read", "write"] }
~~~

with `"locations": "paths"` and `"actions": "access"`, and the PDP denies
write on `/b`. Three groups survive: (`/a`, `read`), (`/a`, `write`), and
(`/b`, `read`). No single element holds exactly those, so the AS replaces it
with two, for example:

~~~ json
[
  { "paths": ["/a"], "access": ["read", "write"] },
  { "paths": ["/b"], "access": ["read"] }
]
~~~

An entry with no elements left is dropped, like an entry whose cells were all
denied, and {{ISSUANCE}} says what happens if no entry is left in the
request.

A PDP may instead return the entry it permits, in the `authorization_details`
key of {{ISSUANCE}}. For an entry of such a type, the structural check of
{{ISSUANCE}} also requires that no element grow:

- Every member of the entry other than the list is unchanged.
- Each returned element matches one requested element in every member that
  `authzen_cells` does not name.
- In each member that `authzen_cells` names, it holds at least one of that
  requested element's values and no others, with the same JSON type.

The returned list may hold more elements than the request did, and in any
order.

## The Prospective Token {#prospective-token}

At issuance there is no token yet. The AS binds `token` to the
claims it will place in the token it is about to issue: at least the
subject-identity claim ({{declared-mappings}}), `client_id`, and `aud`, and
any other claim it will mint that does not depend on the PDP's response.
Claims that the PDP's response would add, such as those of the `claims` key
of {{ISSUANCE}}, are not available.

A mapping MUST use optional selection (`.?`) for any claim other than the
subject-identity claim, so that an AS that does not mint the claim produces
an absent value rather than a mapping error. A claim that is absent is left
out of the request, not refused. A policy that requires the claim must deny
when it is absent.

A mapping does not list the claims it needs. Optional selection already
keeps a mapping usable on an AS that does not mint a claim, without a new
metadata member or a check between the type definer and the AS.

## Enrichment {#enrichment}

{{Section 7.1 of RFC9396}} allows an AS to enrich an entry with values the user
selects during the interaction, such as a specific record. `detail` MUST be
the entry after enrichment. A mapping that selects a member
the client did not send, such as `identifier`, would otherwise fail on every
request from a client that relies on enrichment.

# Expressions and Literals {#expressions}

This binding uses the framework's defaults unchanged: expressions are written
in CEL {{CEL}}, a string value beginning with `$` is an expression, and `$$`
escapes a literal `$`. An expression yields **absent** by CEL optional
selection or by `optional.none()`, and the containing member is omitted.

Every mapping in this binding, including the default, contains expressions, so
a conforming AS MUST include a CEL evaluator. The AS SHOULD compile
a type's mapping when it adopts the type ({{declaring}}) rather than per
request.

# Mapping Envelopes {#envelopes}

This binding permits both envelope keys defined by the framework:

- `evaluation`, for a cell that needs one decision. The default mapping uses
  it, and it is RECOMMENDED for declared mappings that need one decision.

- `evaluations`, for a cell that needs several, such as a transfer that must be
  authorized both as a debit of the source account and as a payment to the
  payee. The `evaluations` array MUST be a literal array; an expression in its
  place is a mapping error, as Section 2.6 of {{COAZFW}} requires.

Any other envelope key is a mapping error.

An entry of an `evaluations` array may carry `for_each`, as Section 2.7.1 of
{{COAZFW}} defines it. It repeats that evaluation once for each element of a
list in the entry ({{ex-patients}}). The AS MUST be configured with a
maximum number of evaluations per cell. These evaluations also count toward
any limit it applies to the batch under {{ISSUANCE}}.

A cell is permitted only if all of its evaluations are permits, so with
`for_each` one denied element refuses the whole cell. If a denied element
should instead remove just that element from the grant, the type declares
`authzen_cells` ({{lists}}) rather than using `for_each`.

## Operations in Scope {#operations}

The COAZ operation for this binding is **one cell of one entry**. A mapping is
applied once per cell, and the cell is permitted only if every evaluation the
mapping produces for it is a permit, which is the fail-closed rule of the
framework applied to the cell.

The number of cells is set by the entry, by {{ISSUANCE}}, and by
`authzen_cells` where declared, not by the mapping. That is how this binding
keeps the number of decisions fixed by the envelope, as the framework
requires, while an entry still yields as many questions as its product
contains. How the cells of an
entry combine into what is granted, and what the AS does when some are
denied, is defined by {{ISSUANCE}} ("A Denied Cell Narrows an Entry") and is
outside this binding.

There is no pass-through set. Every cell of every entry is authorized. An
entry whose type the AS does not support is rejected under {{Section 5 of RFC9396}}
before any mapping is selected.

# Declaring a Mapping {#declaring}

A type's mapping is published in the response of the
`authorization_details_types_metadata_endpoint` of {{RARMETA}}, as a member of
the object describing that type:

`authzen_mapping`:
: OPTIONAL. A COAZ mapping, as defined by {{COAZFW}} and constrained by this
  binding, for entries of this type.

`authzen_cells`:
: OPTIONAL. Names a list in entries of this type whose elements are decided
  one by one ({{lists}}). It can be declared with or without
  `authzen_mapping`.

The AS selects the mapping for a type as follows:

1. If the type's metadata object has an `authzen_mapping` member, use it.

2. Otherwise, use the default mapping ({{default-mapping}}).

The mapping is not read from the type's `schema`. A JSON Schema describes the
entry's members and is not a namespace this binding controls, which is also
why COAZ-MCP carries a tool's mapping in the tool's `_meta` rather than in its
input schema.

The mapping is authored by the type definer, which is the authority for it
as it is for the type's schema. The type definer may be an ecosystem, an RS,
or an MCP server. An AS operator **adopts** the mapping in the same act by
which it adopts the type's schema today, and takes it on as configuration; the
AS does not fetch a mapping from a type definer at request time. The AS's
types metadata endpoint is where others can read the mapping, not the source
of its authority. Its readers are RSs and other ASes that use the type and
want the same mapping from the type's members to an evaluation request.
Where one type is used by several RSs,
possibly under different operators, the type and its mapping are their shared
vocabulary.

The types metadata endpoint is not access-controlled. Publishing a mapping
there discloses which members of a type the policy considers, which is the
shape of the authorization question and not the policy that answers it. An AS
that considers even that shape sensitive can omit `authzen_mapping` from the
metadata it publishes; it needs only its own configured copy.

# Default Mapping {#default-mapping}

Where a type declares no mapping, the AS applies the following default to
each cell. It is the per-cell mapping of the Authorization Detail Tuple
section of {{ISSUANCE}}, expressed as a COAZ mapping:

~~~ json
{
  "evaluation": {
    "action": { "name": "$cell.name" },
    "resource": { "type": "$detail.type", "id": "$cell.location" }
  }
}
~~~
{: #fig-default title="The default mapping"}

For example, the `customer_information` entry of {{Section 2.2 of RFC9396}}
(Figure 5) asks for read and write access to contacts and photos:

~~~ json
{
  "type": "customer_information",
  "locations": ["https://example.com/customers"],
  "actions": ["read", "write"],
  "datatypes": ["contacts", "photos"]
}
~~~
{: #fig-default-entry title="RFC 9396 Figure 5"}

The entry has one location, two actions, and two datatypes, so the AS forms
four cells and asks the PDP four questions. Each has `resource.type`
`customer_information` and `resource.id` `https://example.com/customers`:

| `cell.action` | `cell.datatype` | `action.name` |
|---|---|---|
| `read` | `contacts` | `read:contacts` |
| `read` | `photos` | `read:photos` |
| `write` | `contacts` | `write:contacts` |
| `write` | `photos` | `write:photos` |

The first of them is:

~~~ json
{
  "action": { "name": "read:contacts" },
  "resource": {
    "type": "customer_information",
    "id": "https://example.com/customers"
  }
}
~~~

If the PDP denies `write:photos`, the AS grants the other three. One entry
cannot say "these three but not the fourth", so {{ISSUANCE}} has the AS split
them into several entries, in the shape of RFC 9396 Figure 6.

The subject and the top-level context are supplied by the AS, as
{{ISSUANCE}} defines ({{declared-mappings}}). Where {{ISSUANCE}} declines to
compound a datatype into an action name (a `datatypes` value containing a
colon), `cell.name` is the action alone.

The default asks about the location, not about a specific resource, even
when the entry has an `identifier`. Using `identifier` as `resource.id` would
give a collection and its members the same `resource.type`, would drop the
location from the question, and would make the default differ from the
per-cell mapping of {{ISSUANCE}}. A type whose decisions depend on a
specific resource declares a mapping instead, which can give the resource
its own type ({{granularity}}).

# Declared Mappings {#declared-mappings}

A type definer MAY declare a mapping for a type. A declared mapping overrides
the default for every cell of every entry of that type, and for no other type.

`subject.id` comes from the **subject-identity claim** of the token, as
COAZ-MCP {{COAZMCP}} defines it: `sub`, unless the deployment designates an
on-behalf-of claim in its place, for a token whose `sub` is the agent rather
than the user it acts for. This document writes `$token.sub` for it; where a
claim `C` is designated, read `$token.C`.

`subject.id` is trust-anchored, enforced by verification. A declared mapping
MAY set `subject.id`; if it does, it MUST set it to the subject-identity
claim, and the AS MUST verify that the resolved value equals the subject
{{ISSUANCE}} places in the request. A mismatch is a mapping error. If a
declared mapping omits `subject` or `subject.id`, the AS supplies them as it
would for the default mapping.

COAZ-MCP lets a declared mapping take `subject.id` from elsewhere in some
deployments. This binding does not: the AS decides whom it is issuing a token
to, and a type definer cannot name someone else.

A declared mapping using the `evaluations` envelope MUST NOT set `subject` in
any entry of its `evaluations` array; the AS MUST treat one that does as a
mapping error.

Every attribute a declared mapping supplies other than the verified
`subject.id`, including `subject.type` and every `properties` member, is
untrusted input under Section 2.9 of {{COAZFW}}. A policy that grants on the
basis of an elevated role or privilege MUST rely on the verified `subject.id`,
not on a declared `subject.type`.

## Payment Initiation {#ex-payment}

The `payment_initiation` entry of {{Section 2 of RFC9396}} (Figure 2):

~~~ json
{
  "type": "payment_initiation",
  "actions": ["initiate", "status", "cancel"],
  "locations": ["https://example.com/payments"],
  "instructedAmount": { "currency": "EUR", "amount": "123.50" },
  "creditorName": "Merchant A",
  "creditorAccount": { "iban": "DE02100100109307118603" },
  "remittanceInformationUnstructured": "Ref Number Merchant"
}
~~~
{: #fig-payment-entry title="RFC 9396 Figure 2"}

What the policy cares about is the creditor and the amount. Both are
type-specific members, and the default mapping does not look at them. The
declared mapping puts the creditor in the resource and the amount, a
parameter of the act, in `action.properties`:

~~~ json
{
  "evaluation": {
    "action": {
      "name": "$cell.action",
      "properties": {
        "amount": "$detail.instructedAmount.amount",
        "currency": "$detail.instructedAmount.currency"
      }
    },
    "resource": {
      "type": "creditor_account",
      "id": "$detail.creditorAccount.iban"
    },
    "context": { "agent": "$token.?client_id" }
  }
}
~~~
{: #fig-payment title="A declared mapping for payment_initiation"}

A mapping can branch per action where actions concern different entities; a
`cancel` cell, for instance, might be asked about the payment rather than the
creditor. The CEL conditional operator serves for that, as COAZ-MCP's examples
show.

For the `initiate` cell of this entry, the AS produces:

~~~ json
{
  "action": {
    "name": "initiate",
    "properties": { "amount": "123.50", "currency": "EUR" }
  },
  "resource": {
    "type": "creditor_account",
    "id": "DE02100100109307118603"
  },
  "context": { "agent": "fintech-app" }
}
~~~

## Two Decisions per Cell {#ex-two}

An instant transfer type, illustrative and not from {{RFC9396}}. Its entries
carry no common data fields at all:

~~~ json
{
  "type": "https://scheme.example.org/instant_transfer",
  "debtor_account": { "account_id": "acc-7731" },
  "creditor_account": { "pix_key": "merchant@example.com" },
  "instructed_amount": { "amount": "250.00", "currency": "BRL" }
}
~~~
{: #fig-two-entry title="An instant transfer entry"}

With no `actions`, the entry is one cell with the action
`authorization_detail` ({{cells}}). The transfer has to be allowed twice:
as a debit of the source account, and as a payment to the payee. The mapping
ignores the cell's action and asks both questions:

~~~ json
{
  "evaluations": {
    "context": { "agent": "$token.?client_id" },
    "evaluations": [
      {
        "action": {
          "name": "debit",
          "properties": {
            "amount": "$detail.instructed_amount.amount",
            "currency": "$detail.instructed_amount.currency"
          }
        },
        "resource": {
          "type": "account",
          "id": "$detail.debtor_account.account_id"
        }
      },
      {
        "action": {
          "name": "pay",
          "properties": {
            "amount": "$detail.instructed_amount.amount",
            "currency": "$detail.instructed_amount.currency"
          }
        },
        "resource": {
          "type": "pix_key",
          "id": "$detail.creditor_account.pix_key"
        }
      }
    ]
  }
}
~~~
{: #fig-two title="A declared mapping with two decisions per cell"}

The AS grants the entry only if the PDP permits both.

## One Decision per Element, Decided Whole {#ex-patients}

The HelseID trust framework type in Appendix A of {{RARMETA}} lists the care
units a practitioner needs access to, in a `patients` array. {{RARMETA}}
gives the type's schema but no example entry, so the following is
illustrative, and leaves out the type's other required members
(`practitioner` and `care_relationship`):

~~~ json
{
  "type": "nhn:tillitsrammeverk:parameters",
  "patients": [
    {
      "point_of_care": { "id": "4001", "system": "urn:example" },
      "department": { "id": "D-12", "system": "urn:example" }
    },
    {
      "point_of_care": { "id": "4001", "system": "urn:example" },
      "department": { "id": "D-31", "system": "urn:example" }
    }
  ]
}
~~~
{: #fig-patients-entry title="An entry with two care units"}

The mapping asks one question per care unit. The action name and resource
type are illustrative:

~~~ json
{
 "evaluations": {
  "context": { "agent": "$token.?client_id" },
  "evaluations": [
   {
    "for_each": "$detail.patients",
    "action": { "name": "access" },
    "resource": {
     "type": "department",
     "id": "$item.department.id",
     "properties": {
      "point_of_care": "$item.point_of_care.id"
     }
    }
   }
  ]
 }
}
~~~
{: #fig-patients title="A declared mapping using for_each"}

For the entry above, the AS sends two evaluations, one with `resource.id`
`D-12` and one with `D-31`. Because of `for_each`, the entry is granted only
if both are permitted.

If access to just one of the units would still be useful to the client, the
type definer declares `"authzen_cells": {"items": "patients"}` instead, and
writes the same mapping without `for_each`, using `cell.item` where it used
`item`. A denied unit is then removed from the entry, and the other is
granted.

## Files {#ex-files}

The `files` entry of {{Section 2.1 of RFC9396}} (Figure 4):

~~~ json
{
  "type": "https://scheme.example.org/files",
  "locations": ["https://example.com/files"],
  "permissions": [
    { "path": "/myfiles/A", "access": ["read"] },
    { "path": "/myfiles/A/X", "access": ["read", "write"] }
  ]
}
~~~

The type declares `authzen_cells` and no mapping:

~~~ json
"authzen_cells": {
  "items": "permissions",
  "locations": "path",
  "actions": "access"
}
~~~
{: #fig-files-axis title="The authzen_cells member for the files type"}

The AS forms three cells, and the default mapping turns each into one
evaluation:

| `cell.location` | `cell.action` |
|---|---|
| `/myfiles/A` | `read` |
| `/myfiles/A/X` | `read` |
| `/myfiles/A/X` | `write` |

If the PDP denies `write` on `/myfiles/A/X`, the AS removes `write` from that
element ({{narrowing}}) and grants:

~~~ json
{
  "type": "https://scheme.example.org/files",
  "locations": ["https://example.com/files"],
  "permissions": [
    { "path": "/myfiles/A", "access": ["read"] },
    { "path": "/myfiles/A/X", "access": ["read"] }
  ]
}
~~~
{: #fig-files-granted title="The files entry after one denied cell"}

## Class and Instance {#granularity}

The `customer_information` type of {{Section 2.2 of RFC9396}}, with
`identifier` allowed. A client asking for a standing grant sends an entry
like Figure 5 of RFC 9396, with no `identifier`:

~~~ json
{
  "type": "customer_information",
  "locations": ["https://example.com/customers"],
  "actions": ["read"],
  "datatypes": ["contacts"]
}
~~~

A client that wants access to one customer sends the same entry with
`"identifier": "c-77"` added, or the AS adds it when the user picks the
customer during the interaction ({{enrichment}}). The mapping asks about the
collection in the first case and about the customer in the second:

~~~ json
{
 "evaluation": {
  "action": { "name": "$cell.name" },
  "resource": {
   "type":
    "$has(detail.identifier) ? 'customer' : 'customer_information'",
   "id":
    "$has(detail.identifier) ? detail.identifier : cell.location"
  }
 }
}
~~~
{: #fig-class-instance title="One mapping, two levels of detail"}

For the standing grant, the PDP is asked `read:contacts` on
`customer_information:https://example.com/customers`, which a policy may
answer by role. For the one customer, it is asked `read:contacts` on
`customer:c-77`, which a policy may answer by the subject's relationship to
that customer. A PDP that does not hold the relation between a customer and
the collection can be given it by the mapping, as a resource property set
only when `identifier` is present.

A token granted on the class does not cover every customer in it. The RS
still decides each call itself ({{call-time}}).

## MCP Tools as Authorization Details Types {#mcp-tools}

An MCP tool can be used as an authorization details type: its `type` is a URI
naming the tool, its members are the tool's arguments, and its schema is the
tool's `inputSchema`. An AS that adopts a tool as a type takes the tool's
declared mapping, under the `net.openid.authzen/coaz-mcp` key of the tool's
`_meta` {{COAZMCP}}, as the type's `authzen_mapping`, in the same act by
which it takes the tool's `inputSchema` as the type's `schema`.

The `params` variable lets that mapping run unchanged at the AS:
`params.name` is the tool's name and `params.arguments` is the entry without
its `type`, as they would be in a `tools/call` at an MCP gateway. The one
difference is the subject. A COAZ-MCP mapping MAY take `subject.id` from
outside the token for some deployments; this binding does not allow that
({{declared-mappings}}), so such a mapping is a mapping error at the AS.

An entry built from the arguments of a specific call, such as one an MCP
gateway puts in a remediation challenge, gives the AS a decision on those
concrete arguments at issuance, which it otherwise does not have.

# AS Behavior {#pep-behavior}

When an AS processes a token request carrying `authorization_details` under
{{ISSUANCE}}, it MUST, for each entry:

1. Apply any enrichment ({{enrichment}}).

2. Select the type's mapping ({{declaring}}).

3. Form the entry's cells ({{cells}}), or, for a type that declares
   `authzen_cells`, as {{lists}} defines.

4. For each cell, populate the input variables ({{information-model}}),
   resolve the mapping, verify the trust-anchored `subject.id`
   ({{declared-mappings}}), and add the resulting evaluations to the batch in
   place of the evaluation {{ISSUANCE}} would form for that cell.

The AS then sends the batch, including the gate tuples {{ISSUANCE}} defines,
and composes the result as {{ISSUANCE}} defines, treating a cell as permitted
only if every evaluation the mapping produced for it is a permit. An entry of a
type that declares `authzen_cells` is narrowed as {{narrowing}} defines. The
response shaping and no-broadening rules of {{ISSUANCE}} are unchanged, and
its structural check is unchanged except as {{narrowing}} adds to it.

# Error Handling {#errors}

The framework's three categories are reported as follows.

| Category | Reported as |
|---|---|
| Mapping error | `invalid_authorization_details` {{RFC9396}} |
| Authorization denial | As {{ISSUANCE}} defines for denied cells and gates |
| PDP communication error | As {{ISSUANCE}} defines: HTTP 503 with `Retry-After` |

A mapping error is reported as `invalid_authorization_details` because the
entry, as received and enriched, cannot be evaluated; the client can do
nothing with it but change the entry. An AS MUST NOT relay the text of a
mapping error to the client, for the same reason {{ISSUANCE}} forbids
relaying PDP reasons.

# Authorization at the Resource Server {#call-time}

This section is non-normative.

This binding governs issuance. It does not change how an RS authorizes a
call. A token issued under it is evidence of what was granted, not that a
given call is permitted now: policy and relationships can change during the
token's life, and a grant on a class of resources does not cover every
member of it. The RS decides each call as it otherwise would.

The mapping is still useful to the RS as a vocabulary. It states the
questions a decision about the type turns on, so an RS that asks its PDP in
the same terms lets one policy answer both decisions. An RS that defined the
type can write those calls in its own code.

A PEP that did not define the type, such as a gateway in front of the RS,
can apply the mapping itself once it has an entry for the call. Where the
call carries the entry's members directly, as the arguments of an MCP
`tools/call` do ({{mcp-tools}}), that is straightforward; COAZ-MCP
{{COAZMCP}} covers that case. How any other HTTP request corresponds to an
entry is outside this document.

# Guidance for Mapping Authors {#guidance}

This section is non-normative.

| The member is | Put it in | Example |
|---|---|---|
| An entity the decision is about | `resource` (`type` and `id`) | `creditor_account:DE02...` |
| The specific resource, when the entry names one | `resource.id`, from `identifier` | `customer:c-77` |
| A quantity or parameter of the act | `action.properties` | `{"amount": "123.50", "currency": "EUR"}` |
| A second entity the act touches | A second evaluation | a debit of the source and a payment to the payee |
| A filter the client placed on its request | `resource.properties` | a sensitivity filter on a records request |
| An assertion about who is asking | `subject.properties` or `context` | a practitioner role |

Entities belong in the five-tuple because every PDP, including one that
reasons over relationships, can use them. A quantity does not: an amount has
no identity and no relationships, and a relationship-based engine takes such a
value as request context for a condition rather than as an object.
Section 5.3.1 of {{AUTHZEN}} provides for it directly: action properties "can include ...
parameters of the action that is being requested."

Do not reduce a value the policy might compare into a category in the mapping.
A mapping that sends `"sensitivity": "high"` for any amount over a threshold
lets the PDP distinguish small payments from large ones, but not 25,000 from
60,000. COAZ-MCP's discussion of authorization granularity applies equally
here: an input a mapping does not project is not evaluated by the PDP.

An assertion about who is asking, carried in an entry, is client-supplied and
untrusted. The AS has to verify it against an authoritative source; the
mapping cannot make it trustworthy.

# Security Considerations

## Trust in the Type Definer

A declared mapping determines what the PDP is asked. A mapping that omits a
decision-critical member, or projects it lossily, yields permits that do not
reflect that member. An AS that adopts a type relies on the type definer
for its mapping, and the trust it places there is the same trust it already
places in the type's schema; deployments SHOULD review a mapping when adopting
a type, as they would review the schema.

A type definer that is also the RS addressed by the resulting token can, by a
poor mapping, only weaken tokens addressed to itself, provided the AS
restricts each token's audience to the evaluated resource as {{ISSUANCE}}
requires.

## Entries Are Client-Supplied

Every entry reaches the AS through the client, including one an RS built for
a remediation challenge, and the client can alter it. The AS evaluates the
entry it receives, so an altered entry yields at most a token for what the
altered entry describes, and only if policy permits that.

## Staleness

A permit at issuance holds for the life of the token, and policy or
relationships can change in that time. The RS's own authorization of each
call ({{call-time}}) is what bounds the consequence. This binding does not
make an issuance decision a substitute for a decision at the RS.

## Fail-Closed Enforcement

As the framework requires, a mapping error, a denial, or a PDP communication
failure results in the cell, and therefore the corresponding part of the
grant, being refused.

# IANA Considerations

This document has no IANA actions.

{{RARMETA}} does not establish a registry for the members of an authorization
details type metadata object. Should it establish one, `authzen_mapping` and
`authzen_cells` ({{declaring}}) are candidates for registration there.

--- back

# Relationship to Other Specifications

## COAZ Framework and COAZ-MCP

This document is a binding of {{COAZFW}} and follows the structure of
{{COAZMCP}}. It reuses COAZ-MCP's `params` variable and its subject-identity
claim, so that a tool's declared mapping, carried in the tool's `_meta`, can
be adopted as a type's `authzen_mapping` and used unchanged ({{mcp-tools}}).

## AuthZEN Profile for OAuth 2.0 Token Issuance

{{ISSUANCE}} defines the issuance decision this binding plugs into: the batch,
the gate tuples, the cell decomposition, and how decisions shape the token.
This binding replaces the per-cell mapping for types that declare a mapping;
its default mapping is that per-cell mapping. For types that declare
`authzen_cells`, it also changes how an entry is split into cells and how a
denied cell narrows it, and adds to the structural check.

## OAuth 2.0 RAR Metadata and Error Remediation

{{RARMETA}} defines the types metadata endpoint where a mapping is published,
and the remediation challenge with which an RS tells a client which entry to
request. This binding adds a member to the type metadata that endpoint
publishes: the type definer's mapping, which the AS adopts as configuration
and applies in its issuance decision ({{declaring}}).

## OAuth 2.0 Authority Metadata

{{AUTHMETA}} publishes, in protected resource metadata {{RFC9728}}, what the
actions of a scope or authorization details type mean. That is information a
PDP can use when answering; a mapping is how a PEP forms the question. The two
are complementary and independent.

# Test Vectors {#vectors}

Test vectors for the AS side of this binding are published at
<https://github.com/ogazitt/oauth-authzen/tree/main/test-vectors/coaz-rar>.
Each gives an AS's adopted types metadata and a token request, and lists the
cells of each entry, the evaluations each cell's mapping produces, the PDP's
decision for each, and the resulting grant or error. The gate tuples and
the top-level `subject` and `context` of {{ISSUANCE}} are left out.

An AS conforms on a vector if it produces the listed cells and evaluations
in order and, given the listed decisions, the listed result. Where an entry
or element narrows into several, any split that holds exactly the same
combinations conforms.

# Open Issues

This section is to be removed before publication. Each item is tracked as
an issue in the editor's repository.

1. {{RARMETA}} has no extension point for type metadata members, so
   `authzen_mapping` and `authzen_cells` have no registered home.
   ([#16](https://github.com/ogazitt/oauth-authzen/issues/16))
   **Proposed resolution:** {{RARMETA}} adds a rule that a consumer ignores
   type metadata members it does not understand, and a registry of type
   metadata members modeled on the authorization server metadata registry
   of {{RFC8414}}. Both members are registered there
   ({{iana-considerations}}). The change is proposed to {{RARMETA}} in
   [its pull request #20](https://github.com/yaron-zehavi/oauth-rich-authorization-requests-metadata/pull/20),
   which its editor supports, and is under discussion on the OAuth WG
   mailing list.

2. `authzen_cells` narrows one level down ({{lists}}). Is there a
   deployed type that needs to narrow a list inside an element, which none
   of the options listed there serves?
   ([#22](https://github.com/ogazitt/oauth-authzen/issues/22))

# Acknowledgments
{:numbered="false"}

The approach follows COAZ-MCP, by Atul Tulshibagwale and Alex Olivier, and
builds on Yaron Zehavi's work on authorization details type metadata and
remediation.

# Document History
{:numbered="false"}

Draft 1 continues the individual draft `draft-gazitt-authzen-coaz-rar`,
adopted by the AuthZEN Working Group on 2026-12-17. Its `-01` made the
changes below.

## Since -00
{:numbered="false"}

* Scoped to token issuance. The AS is the only enforcement point this
  document defines; the RS's use of the mapping is described in a
  non-normative section ({{call-time}}).
* Permits `for_each` in an `evaluations` entry, for one decision per list
  element with the entry decided whole ({{envelopes}}).
* Adds `authzen_cells`, which lets a type declare a list whose elements are
  decided one by one, each with its own locations, actions, and datatypes,
  and defines how a denied cell narrows or splits an element ({{lists}},
  {{narrowing}}).
* Aligns with COAZ-MCP 2026-07-28: a tool's mapping now comes from its
  `_meta`, and is no longer read from a type's `schema`; `params` matches a
  `tools/call`; `subject.id` uses the subject-identity claim.
* Requires optional selection for every token claim other than the
  subject-identity claim.
* Adds test vectors for the AS ({{vectors}}).
* Adds a worked example of the default mapping, and opens each example with
  the entry it is about.

# Notices
{:numbered="false"}

Copyright (c) 2026 The OpenID Foundation.

The OpenID Foundation (OIDF) grants to any Contributor, developer, implementer,
or other interested party a non-exclusive, royalty free, worldwide copyright
license to reproduce, prepare derivative works from, distribute, perform and
display, this Implementers Draft, Final Specification, or Final Specification
Incorporating Errata Corrections solely for the purposes of (i) developing
specifications, and (ii) implementing Implementers Drafts, Final
Specifications, and Final Specification Incorporating Errata Corrections based
on such documents, provided that attribution be made to the OIDF as the source
of the material, but that such attribution does not indicate an endorsement by
the OIDF.

The technology described in this specification was made available from
contributions from various sources, including members of the OpenID Foundation
and others. Although the OpenID Foundation has taken steps to help ensure that
the technology is available for distribution, it takes no position regarding
the validity or scope of any intellectual property or other rights that might
be claimed to pertain to the implementation or use of the technology described
in this specification or the extent to which any license under such rights
might or might not be available; neither does it represent that it has made
any independent effort to identify any such rights. The OpenID Foundation and
the contributors to this specification make no (and hereby expressly disclaim
any) warranties (express, implied, or otherwise), including implied warranties
of merchantability, non-infringement, fitness for a particular purpose, or
title, related to this specification, and the entire risk as to implementing
this specification is assumed by the implementer. The OpenID Intellectual
Property Rights policy (found at openid.net) requires contributors to offer a
patent promise not to assert certain patent claims against other contributors
and against implementers. OpenID invites any interested party to bring to its
attention any copyrights, patents, patent applications, or other proprietary
rights that may cover technology that may be required to practice this
specification.
