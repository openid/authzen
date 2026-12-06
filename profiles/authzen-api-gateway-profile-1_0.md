---
title: "AuthZEN API Gateway Profile: Mapping OpenAPI Operations to AuthZEN Requests - Draft 1"
abbrev: "authzen-api-gateway"
category: std
date: 2026-12-03
ipr: none

docname: authzen-api-gateway-profile-1_0
consensus: true
workgroup: OpenID AuthZEN
keyword:
 - authorization
 - AuthZEN
 - API gateway
 - OpenAPI
 - Swagger
 - REST
 - fine-grained authorization

stand_alone: true
smart_quotes: no
pi: [toc, sortrefs, symrefs, private]

author:
 -
    fullname: Omri Gazitt
    organization: Aserto
 -
    fullname: Roland Baum
    organization: Umbrella Associates
 -
    fullname: David Brossard
    organization: Axiomatics
    email: david.brossard@axiomatics.com

normative:
  RFC2119:
  RFC8174:
  RFC3986:
  RFC6750:
  RFC6901:
  RFC7519:
  RFC9110:
  RFC9457:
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
  OPENAPI:
    title: "OpenAPI Specification"
    target: https://spec.openapis.org/oas/latest.html
    date: 2024

informative:
  RFC8259:
  RFC9113:
  SWAGGER2:
    title: "OpenAPI Specification Version 2.0 (Swagger)"
    target: https://spec.openapis.org/oas/v2.0.html
    date: 2014
  COAZFW:
    title: "COAZ: A Framework for Mapping Information Models to AuthZEN Authorization Requests"
    target: https://openid.net/specs/authzen-coaz-framework-1_0.html
    date: 2026
  COAZMCP:
    title: "COAZ-MCP: COAZ Binding for the Model Context Protocol"
    target: https://openid.net/specs/authzen-coaz-mcp-binding-1_0.html
    date: 2026
  GRAPHQL:
    title: "GraphQL Specification"
    target: https://spec.graphql.org/
    date: 2021

--- abstract

This specification defines how an HTTP API described with OpenAPI {{OPENAPI}}
(formerly Swagger) is mapped to requests to the OpenID AuthZEN Authorization API
{{AUTHZEN}}. It enables API gateways, and other HTTP intermediaries and
middleware, to act as AuthZEN Policy Enforcement Points (PEPs) for REST APIs.
Following the principle of *convention over configuration*, the profile defines
a default mapping that turns any HTTP request into an AuthZEN Access Evaluation
request based on its method, its matched route, and its authenticated subject,
without any per-API configuration. It also defines the `x-authzen-mapping`
OpenAPI extension, with which an API owner can override that default for an
operation, a path, or a whole API — for example, to express that
`POST /expense-reports/{reportId}/approval` means "approve expense report
`{reportId}`". Mapping values use the runtime expression syntax that OpenAPI
already defines, so mappings read naturally alongside the operations they
describe.

--- middle

# Introduction

API gateways are natural AuthZEN Policy Enforcement Points (PEPs). An API
gateway sits in the request path between callers and the services it proxies,
and executes a chain of filters (also called policies, plugins, or middleware)
on every request before forwarding it to the upstream service. One such filter
can call an AuthZEN Policy Decision Point (PDP) and enforce its decision.

The AuthZEN Authorization API {{AUTHZEN}} expresses an authorization question in
terms of a Subject, an Action, a Resource, and a Context. An HTTP request
expresses the same question in different terms: a method, a URI, a set of
headers, a body, and usually a bearer credential. An AuthZEN filter must
translate from one to the other.

Absent a common convention, every gateway vendor and every deployment invents
its own translation, and every policy author must learn it. This profile
defines:

- a **default mapping** from any HTTP request to an AuthZEN request
  ({{default-mapping}}), which a gateway applies without any knowledge of the
  API; and

- an **OpenAPI extension**, `x-authzen-mapping` ({{openapi-extension}}), with
  which the owner of an API describes, alongside each operation, which AuthZEN
  request that operation corresponds to.

Most API gateways already import OpenAPI descriptions to configure routes,
validate requests, and enforce authentication. Carrying the authorization
mapping in the same document lets an API owner define *how* each operation is
authorized, and lets a gateway — often operated by a platform team with no
knowledge of the API's business logic — enforce it with no further
configuration.

## Scenarios

This profile supports two authorization scenarios:

Medium-grained authorization:
: Answering the question "can this subject invoke this REST endpoint?", where an
  *endpoint* is an `{ HTTP method, route }` tuple. The gateway provides defense
  in depth by authorizing the endpoint, while the upstream service remains
  responsible for fine-grained authorization of what the endpoint actually does.
  The default mapping ({{default-mapping}}) addresses this scenario.

Fine-grained authorization:
: Placing on the gateway the responsibility for deciding whether a subject can
  perform an action on a specific business resource managed by the upstream
  service — for example, "can Alice approve expense report 123?". This scenario
  is addressed in either of two ways:

  - The gateway applies the default mapping, which carries the parsed HTTP
    request in `resource.properties` and `context`, and the PDP policy does the
    "heavy lifting" of interpreting it.

  - The API owner declares a mapping for the operation ({{openapi-extension}})
    that expresses it in business terms, so that the PDP receives
    `{ "action": { "name": "approve" }, "resource": { "type": "expense_report", "id": "123" } }`
    rather than `POST /expense-reports/{reportId}/approval`.

## Principles

Convention over configuration:
: A gateway conforming to this profile can authorize any API with no
  API-specific configuration. Configuration is needed only to depart from the
  convention.

The gateway maps, the PDP decides:
: Mappings select and rename request elements; they do not contain decision
  logic. Mapping values are therefore limited to references to request elements
  and constants ({{mapping-values}}). Conditions belong in PDP policy.

Use what OpenAPI already provides:
: Mapping values reuse the OpenAPI runtime expression syntax, and mappings are
  carried as an ordinary OpenAPI specification extension.

## Scope {#scope}

This profile applies to HTTP {{RFC9110}} APIs in the REST style, in which the
method and the route identify the operation, whether or not they are described
by an OpenAPI document. The following are out of scope for this version:

- GraphQL {{GRAPHQL}}, gRPC, and other APIs that tunnel many operations
  through a single HTTP endpoint;
- authorization or filtering of the HTTP *response* returned by the upstream
  service;
- WebSocket and other long-lived connections after the initial request.

## Requirements Notation and Conventions

The key words "MUST", "MUST NOT", "REQUIRED", "SHALL", "SHALL NOT", "SHOULD",
"SHOULD NOT", "RECOMMENDED", "NOT RECOMMENDED", "MAY", and "OPTIONAL" in this
document are to be interpreted as described in BCP 14 {{RFC2119}} {{RFC8174}}
when, and only when, they appear in all capitals, as shown here.

## Terminology

This specification uses the terms *Subject*, *Action*, *Resource*, *Context*,
*Policy Decision Point (PDP)*, and *Policy Enforcement Point (PEP)* as defined in
{{AUTHZEN}}, and the terms *OpenAPI Description*, *Operation Object*, *Path Item
Object*, *Specification Extension*, and *Runtime Expression* as defined in
{{OPENAPI}}. In addition:

API Gateway:
: An HTTP intermediary that receives requests from callers, applies a chain of
  filters to them, and forwards them to one or more upstream services. In this
  profile, the API gateway acts as the PEP. Everything this profile says about
  an API gateway applies equally to any other HTTP PEP, such as a sidecar proxy
  or in-process middleware.

Upstream Service:
: The HTTP service to which the API gateway forwards a request once it has been
  authorized.

Route:
: A path template against which request paths are matched — for example,
  `/api/v1/pets/{id}`. When the API is described by an OpenAPI document, the
  routes are the templated paths of its Paths Object.

Matched Route:
: The route that the API gateway selected for a particular request.

Path Parameters:
: The values extracted from the request path by matching it against the matched
  route — for example, `{ "id": "123" }` for the path `/api/v1/pets/123` matched
  against `/api/v1/pets/{id}`.

Endpoint:
: The `{ HTTP method, matched route }` tuple. When the API is described by an
  OpenAPI document, an endpoint corresponds to an Operation Object.

Mapping:
: The rules by which the gateway constructs an AuthZEN request from an HTTP
  request: either the default mapping ({{default-mapping}}) or a declared
  mapping ({{openapi-extension}}).

## Architecture

~~~ ascii-art
                    +---------------------+
                    | OpenAPI description |
                    | (x-authzen-mapping) |
                    +----------+----------+
                               | 0. import
                               v
+----------+        +---------------------+          +-----------+
|  Caller  |        |     API Gateway     |          | Upstream  |
|          |        |        (PEP)        |          |  Service  |
+----------+        +---------------------+          +-----------+
     |  1. HTTP request      |                              |
     +---------------------->|                              |
     |                       | 2. authenticate, match route,|
     |                       |    select mapping            |
     |                       |                              |
     |                       | 3. AuthZEN request           |
     |                       +---------------> +----------+ |
     |                       |                 |   PDP    | |
     |                       |<--------------- +----------+ |
     |                       |  permit / deny               |
     |                       |                              |
     |                       | 4. forward (on permit)       |
     |                       +----------------------------->|
     |                       |<-----------------------------+
     |  5. response, or 403  |                              |
     |<----------------------+                              |
~~~
{: #fig-architecture title="An API gateway acting as an AuthZEN PEP"}

The gateway optionally imports the API's OpenAPI description, including any
`x-authzen-mapping` extensions (step 0). For each request, it authenticates the
caller — typically by validating a bearer token {{RFC6750}} — and matches the
request to a route (step 2). It selects the applicable mapping, constructs the
AuthZEN request, calls the PDP (step 3), and forwards the request upstream only
on a permit (step 4).

# HTTP Request Information Model {#information-model}

The following elements of an HTTP request are relevant to authorization and are
available to mappings:

- the HTTP method;
- the target URI {{RFC3986}} and its components: scheme, host, port, path, and
  query;
- the matched route, the path parameters extracted from it, and, when the API
  is described by an OpenAPI document, the `operationId` of the matched
  operation;
- the HTTP header fields;
- the HTTP message body (OPTIONAL; see {{request-body}});
- the network address of the immediate client;
- the claims of the access token presented by the caller, once validated
  ({{token-validation}}).

Header field names are case-insensitive {{RFC9110}}. Where this profile
represents headers as a JSON object, the gateway MUST lower-case header field
names, consistent with HTTP/2 {{RFC9113}}, and where a header field occurs more
than once, MUST combine the values into a single comma-separated string as
described in {{RFC9110}}.

Query parameters are represented as a JSON object whose members are the
percent-decoded parameter names and values.

> Editor's note: The representation of repeated query parameters (e.g.,
> `?tag=a&tag=b`) is an open issue. Options include exposing only the first
> value, combining values with commas as for headers, or always exposing a list.

## Request Body {#request-body}

The request body may be relevant to fine-grained authorization — for example,
where a `POST` creates a resource whose attributes determine whether the
subject may create it. However, the body can be large, expensive to
deserialize, or streamed, and buffering it delays forwarding the request.

A gateway MAY support exposing the body to mappings. This option SHOULD be
disabled by default and SHOULD be configurable per operation. A gateway SHOULD
also enable it for an operation whose declared mapping references the body
({{mapping-values}}). When the body is exposed:

- The gateway SHOULD determine how to parse the body from its `Content-Type`.
  For `application/json` and media types with the `+json` suffix, the body is
  parsed as JSON {{RFC8259}}. For any other media type, the body is treated as a
  string, or as unavailable if the gateway cannot represent it as a string.
- The gateway SHOULD impose a maximum body size. A request whose body exceeds
  it MUST NOT be forwarded if the applicable mapping references the body.

# Default Mapping {#default-mapping}

A gateway MUST apply the default mapping to a request unless a declared mapping
applies to the matched operation ({{openapi-extension}}). The default mapping
produces an Access Evaluation request (Section 6 of {{AUTHZEN}}), as described
in this section.

## Subject {#default-subject}

An authenticated call to an API gateway typically carries a bearer token
{{RFC6750}} in the `Authorization` header. The most common token is a JWT
{{RFC7519}}, and the claim most commonly used to identify the principal is
`sub`.

The gateway SHOULD validate the access token ({{token-validation}}). By default,
the subject of the AuthZEN request is:

~~~ json
{
  "subject": {
    "type": "identity",
    "id": "<value of the sub claim of the validated token>"
  }
}
~~~

The claim from which `subject.id` is taken is the **subject-identity claim**. A
gateway MUST allow the deployment to designate a claim other than `sub` (for
example, `email`, `preferred_username`, or a claim identifying the user on whose
behalf a client acts), and SHOULD allow it to designate a default subject type
other than `identity` (for example, `user`).

A gateway MAY include additional claims of the validated token in
`subject.properties`. Which claims are included is a deployment choice.

If the request carries no access token where one is required, the gateway
SHOULD reject it ({{error-handling}}) without calling the PDP. A deployment
that intends anonymous requests to be authorized by the PDP MAY declare a
mapping for the relevant operations that sets `subject` to constants — for
example, `{ "type": "anonymous", "id": "anonymous" }`.

> Editor's note: An earlier version of this proposal allowed a gateway that does
> not validate tokens to send the raw JWT as the subject —
> `{ "type": "JWT", "id": "<token>" }` — leaving the PDP to validate it and
> extract the subject, optionally steered by `subject.properties.subject_claim`
> and `subject.properties.subject_type`. That approach sends a bearer
> credential to the PDP and makes the PDP responsible for token validation. The
> working group is invited to decide whether to retain it as an OPTIONAL mode,
> or to define it in a separate JWT subject profile.

## Action {#default-action}

`action.name` is the HTTP method, in upper case (e.g., `GET`).

When the API is described by an OpenAPI document and the matched operation has
an `operationId`, the gateway MUST include it as `action.properties.operationId`.

When the request body is exposed ({{request-body}}), the gateway includes it as
`action.properties.body`: the parsed JSON value for JSON media types, and a
string otherwise.

~~~ json
{
  "action": {
    "name": "POST",
    "properties": {
      "operationId": "updatePet",
      "body": { "name": "Rex", "species": "dog" }
    }
  }
}
~~~

## Resource {#default-resource}

By default, the resource is the matched route:

- `resource.type`: `route`
- `resource.id`: the matched route, as it appears in the OpenAPI Paths Object
  or the gateway configuration (e.g., `/api/v1/pets/{id}`).

Together, `action.name` and `resource.id` identify the endpoint, which is
sufficient for medium-grained authorization.

If the gateway did not match the request to a route — for example, because it
is configured with prefix matching only — it MAY instead identify the resource
by its URI:

- `resource.type`: `uri`
- `resource.id`: the target URI.

> Editor's note: Should the URI-based `resource.id` include the query? Including
> it makes the identifier differ between requests that differ only in the order
> of query parameters.

The gateway MUST include the following members in `resource.properties`:

| HTTP request element | AuthZEN field | Type |
|:---|:---|:---|
| Target URI | `resource.properties.uri` | String |
| Scheme | `resource.properties.scheme` | String |
| Host (without port) | `resource.properties.hostname` | String |
| Normalized path ({{path-normalization}}) | `resource.properties.path` | String |
| Matched route (omitted if none) | `resource.properties.route` | String |
| Path parameters | `resource.properties.params` | Object |
| Query parameters | `resource.properties.query` | Object |
{: #fig-resource-properties title="Required resource properties"}

The gateway SHOULD include the network address of the immediate client as
`resource.properties.ip`, and MAY include additional members describing the
request (for example, `port`).

## Context {#default-context}

The gateway MUST include the request header fields in `context.headers`, as a
JSON object ({{information-model}}), except those excluded under
{{sensitive-headers}}.

## Default Mapping Example

Given the following request, received over TLS from `10.1.2.3`:

~~~ http-message
PUT /api/v1/pets/123?format=json HTTP/1.1
Host: example.com
Authorization: Bearer eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9...
Content-Type: application/json
X-Tenant-ID: acmecorp

{ "name": "Rex", "species": "dog" }
~~~
{: #fig-http-request title="Example HTTP request"}

matched against the operation `updatePet` on the route `/api/v1/pets/{id}`,
with an access token whose validated claims are:

~~~ json
{
  "sub": "1234567890",
  "email": "john.doe@acmecorp.com",
  "name": "John Doe",
  "iss": "https://idp.acmecorp.com",
  "aud": "https://example.com",
  "client_id": "pet-portal",
  "iat": 1516239022,
  "exp": 1516242622
}
~~~
{: #fig-token-claims title="Example validated access token claims"}

and with the request body exposed, the default mapping produces the following
Access Evaluation request:

~~~ json
{
  "subject": { "type": "identity", "id": "1234567890" },
  "action": {
    "name": "PUT",
    "properties": {
      "operationId": "updatePet",
      "body": { "name": "Rex", "species": "dog" }
    }
  },
  "resource": {
    "type": "route",
    "id": "/api/v1/pets/{id}",
    "properties": {
      "uri": "https://example.com/api/v1/pets/123?format=json",
      "scheme": "https",
      "hostname": "example.com",
      "path": "/api/v1/pets/123",
      "route": "/api/v1/pets/{id}",
      "params": { "id": "123" },
      "query": { "format": "json" },
      "ip": "10.1.2.3"
    }
  },
  "context": {
    "headers": {
      "host": "example.com",
      "content-type": "application/json",
      "x-tenant-id": "acmecorp"
    }
  }
}
~~~
{: #fig-default-example title="Access Evaluation request produced by the default mapping"}

The `authorization` header is not included in `context.headers`
({{sensitive-headers}}).

# The x-authzen-mapping OpenAPI Extension {#openapi-extension}

An API owner declares how operations map to AuthZEN requests with the
`x-authzen-mapping` specification extension {{OPENAPI}}. A mapping declared this
way is a **declared mapping**.

## Placement and Precedence {#placement}

`x-authzen-mapping` MAY appear on:

- an **Operation Object**, where it applies to that operation;
- a **Path Item Object**, where it applies to every operation of that path;
- the root **OpenAPI Object**, where it applies to every operation of the API.

For a given operation, the gateway constructs the effective mapping by starting
from the default mapping ({{default-mapping}}) and overlaying, in order, the
mapping declared on the OpenAPI Object, on the Path Item Object, and on the
Operation Object. Overlaying merges JSON objects member by member, recursively;
any other value — including an array — replaces the value it overlays. A member
whose value is `null` removes the member it overlays.

This lets an API owner override only what differs from the convention. For
example, a mapping on the OpenAPI Object can set `resource.type` for the whole
API, while each operation sets only its `action.name` and `resource.id`.

A gateway MAY also allow the gateway operator to attach a mapping to a route or
an endpoint in the gateway's own configuration, for APIs that have no OpenAPI
description or whose description cannot be changed. Such a mapping MUST have
the format defined in this section, and is overlaid after the mapping declared
on the Operation Object.

Specification extensions are also permitted at the same locations in Swagger
2.0 {{SWAGGER2}}. A gateway MAY honor `x-authzen-mapping` in Swagger 2.0
documents with the semantics defined here.

## Structure {#structure}

The value of `x-authzen-mapping` is a JSON object (or its YAML equivalent)
whose members mirror an AuthZEN Access Evaluation request:

`subject`, `action`, `resource`, `context`:
: OPTIONAL. Templates for the corresponding members of the AuthZEN request, with
  the structure defined in {{AUTHZEN}}. Any string value within them MAY be a
  mapping value expression ({{mapping-values}}).

`evaluations`:
: OPTIONAL. An array of objects, each of which MAY contain `subject`, `action`,
  `resource`, and `context` templates. When present, the operation requires one
  decision per entry ({{multiple-decisions}}).

Custom attributes of `subject`, `action`, and `resource` MUST be placed under
their `properties` member, as defined in {{AUTHZEN}}.

After overlaying and resolving, the effective mapping MUST yield a valid AuthZEN
request: for each decision, `subject.type`, `subject.id`, `action.name`, and
`resource.type` and `resource.id` MUST be present.

## Mapping Values {#mapping-values}

A string value in a mapping is either a **constant** or an **expression**.

- A string that begins with `$` and is one of the expressions listed in
  {{fig-expressions}} is an expression. It is replaced by the value it
  references, which MAY be a string, number, boolean, object, or array.

- A string that contains one or more expressions enclosed in braces — such as
  `urn:pet:{$request.path.id}` — is a template. Each braced expression is
  replaced by the string form of the value it references, and the result is a
  string.

- A string that begins with `$$` denotes a constant beginning with a single `$`.

- Any other value is a constant and is used verbatim.

Expressions follow the Runtime Expression syntax of {{OPENAPI}}, extended by
this profile with references to the matched route, the validated token, and
whole collections of parameters:

| Expression | Value | Source |
|:---|:---|:---|
| `$method` | The HTTP method | {{OPENAPI}} |
| `$url` | The target URI | {{OPENAPI}} |
| `$request.path.`*name* | The path parameter *name* | {{OPENAPI}} |
| `$request.query.`*name* | The query parameter *name* | {{OPENAPI}} |
| `$request.header.`*name* | The header field *name* (case-insensitive) | {{OPENAPI}} |
| `$request.body` | The request body ({{request-body}}) | {{OPENAPI}} |
| `$request.body#`*pointer* | The member of the JSON body identified by the JSON Pointer {{RFC6901}} *pointer* | {{OPENAPI}} |
| `$request.path` | All path parameters, as an object | This profile |
| `$request.query` | All query parameters, as an object | This profile |
| `$request.header` | All header fields, as an object ({{sensitive-headers}} applies) | This profile |
| `$route` | The matched route | This profile |
| `$path` | The normalized request path ({{path-normalization}}) | This profile |
| `$operationId` | The `operationId` of the matched operation | This profile |
| `$client.ip` | The network address of the immediate client | This profile |
| `$token` | All claims of the validated access token, as an object | This profile |
| `$token#`*pointer* | The claim identified by the JSON Pointer {{RFC6901}} *pointer* | This profile |
{: #fig-expressions title="Mapping value expressions"}

For example, `$token#/sub` references the `sub` claim, and
`$request.body#/items/0/sku` references the `sku` member of the first element of
the `items` array in a JSON body.

If an expression references an element that is not present in the request —
for example, an optional query parameter that was not sent — the member in which
it appears is omitted from the constructed AuthZEN request. If that member is
required ({{structure}}), the gateway cannot construct a valid request; this is
a mapping error ({{mapping-errors}}).

A string that begins with a single `$` but is not a valid expression makes the
mapping invalid. A gateway SHOULD detect invalid mappings when it loads the
OpenAPI description rather than when it processes a request.

Mappings intentionally offer no conditional or computational operators. Logic
that depends on the values of request elements belongs in PDP policy.

> Editor's note: The COAZ Framework {{COAZFW}} uses Common Expression Language
> (CEL) for mapping values. The working group may wish to consider whether this
> profile should additionally allow CEL expressions for deployments that need
> computed values, at the cost of a second expression syntax.

## Single Decision Example

The following OpenAPI fragment declares a mapping for one operation and leaves
another to the default mapping:

~~~ yaml
openapi: 3.1.0
info: { title: Expenses API, version: "1.0" }
x-authzen-mapping:
  context:
    tenant: "$request.header.X-Tenant-ID"
paths:
  /expense-reports/{reportId}/approval:
    post:
      operationId: approveExpenseReport
      parameters:
        - { name: reportId, in: path, required: true, schema: { type: string } }
      x-authzen-mapping:
        action: { name: approve }
        resource:
          type: expense_report
          id: "$request.path.reportId"
          properties: null
  /expense-reports:
    get:
      operationId: listExpenseReports
~~~
{: #fig-openapi-single title="OpenAPI description with declared mappings"}

For the request:

~~~ http-message
POST /expense-reports/er-42/approval HTTP/1.1
Host: api.example.com
Authorization: Bearer eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9...
X-Tenant-ID: acmecorp
~~~

with the token in {{fig-token-claims}}, the effective mapping yields:

~~~ json
{
  "subject": { "type": "identity", "id": "1234567890" },
  "action": {
    "name": "approve",
    "properties": { "operationId": "approveExpenseReport" }
  },
  "resource": { "type": "expense_report", "id": "er-42" },
  "context": {
    "headers": { "host": "api.example.com", "x-tenant-id": "acmecorp" },
    "tenant": "acmecorp"
  }
}
~~~
{: #fig-single-result title="Access Evaluation request from a declared mapping"}

The subject and `context.headers` come from the default mapping; `context.tenant`
from the API-level mapping; and the action and resource from the
operation-level mapping, which also removes the default `resource.properties`.
`listExpenseReports` declares nothing at operation level, so it is authorized by
the default mapping plus the API-level `context.tenant`.

## Multiple Decisions {#multiple-decisions}

Some operations require more than one decision. For example, moving a document
between folders requires permission to remove it from the source and to add it
to the destination:

~~~ yaml
paths:
  /folders/{sourceId}/documents/{docId}/move:
    post:
      operationId: moveDocument
      x-authzen-mapping:
        resource: null
        evaluations:
          - action: { name: remove_document }
            resource: { type: folder, id: "$request.path.sourceId" }
          - action: { name: add_document }
            resource: { type: folder, id: "$request.query.destination" }
~~~
{: #fig-openapi-multi title="Declared mapping with multiple decisions"}

When the effective mapping contains `evaluations`, the gateway constructs an
Access Evaluations request (Section 7 of {{AUTHZEN}}). The members `subject`,
`action`, `resource`, and `context` at the top level of the effective mapping
become the top-level defaults of that request, and each entry of `evaluations`
becomes an entry of the request's `evaluations` array, with the default and
override semantics defined by {{AUTHZEN}}. The gateway SHOULD set
`options.evaluations_semantic` to `deny_on_first_deny`.

For `POST /folders/f-1/documents/d-9/move?destination=f-2`, the gateway sends:

~~~ json
{
  "subject": { "type": "identity", "id": "1234567890" },
  "action": { "name": "POST", "properties": { "operationId": "moveDocument" } },
  "context": { "headers": { "host": "api.example.com" } },
  "evaluations": [
    { "action": { "name": "remove_document" },
      "resource": { "type": "folder", "id": "f-1" } },
    { "action": { "name": "add_document" },
      "resource": { "type": "folder", "id": "f-2" } }
  ],
  "options": { "evaluations_semantic": "deny_on_first_deny" }
}
~~~
{: #fig-multi-result title="Access Evaluations request from a declared mapping"}

The gateway MUST forward the request only if every decision is a permit. If the
PDP does not support the Access Evaluations API, as indicated by the absence of
`access_evaluations_endpoint` in its metadata {{AUTHZEN}}, the gateway MUST
instead issue one Access Evaluation request per entry, applying the top-level
defaults to each entry as {{AUTHZEN}} defines.

An entry of `evaluations` MUST NOT contain `subject`; the subject of every
decision is the top-level subject ({{subject-anchoring}}).

## Collection Operations and the Search APIs {#search}

Operations that return a collection — such as `GET /expense-reports` — are
authorized under this profile like any other operation: the gateway decides
whether the subject may invoke the operation at all. Determining *which* members
of the collection the subject may see corresponds to the AuthZEN Resource
Search API, and is the responsibility of the upstream service, since filtering
the response is out of scope ({{scope}}).

> Editor's note: The working group may wish to define a way for an operation to
> declare its corresponding Search API request — for example, an
> `x-authzen-search` extension — so that an upstream service, or a future
> response-filtering extension of this profile, can obtain it from the OpenAPI
> description.

## Discoverability

Because `x-authzen-mapping` is carried in the OpenAPI description, it is
available to any party that has the description: gateways that import it,
developer portals that render it, and API consumers, including AI agents, that
read it to understand how a call will be authorized.

# Subject Anchoring {#subject-anchoring}

The subject identifier is the one value in the AuthZEN request that the PDP
relies on as authenticated. It MUST therefore come from the validated access
token, not from the parts of the request the caller controls.

Under the default mapping, `subject.id` is the subject-identity claim
({{default-subject}}). A declared mapping SHOULD NOT set `subject.id`; if it
does not, the default applies. Where a declared mapping does set `subject.id`:

- If its value is `$token#/` followed by the subject-identity claim, the gateway
  uses it as is.

- If its value is a constant — for example, for anonymous access — the gateway
  uses it as is.

- If its value references any other element of the request, the gateway MUST
  treat the mapping as invalid unless the deployment has explicitly allowed it
  for that operation, and SHOULD log a warning when loading such a mapping. A
  deployment SHOULD allow this only where the referenced element is set by a
  trusted component — for example, a header that the gateway itself sets after
  authentication and strips from incoming requests.

A declared mapping MAY set `subject.type` and `subject.properties`. Such values
are not authenticated ({{untrusted-attributes}}).

# PEP Behavior {#pep-behavior}

When a request reaches the AuthZEN filter, the gateway MUST:

1. Apply every rewrite and normalization that the gateway performs before
   routing, including path normalization ({{path-normalization}}). The result
   is the evaluated request.

2. Match the evaluated request to a route and, where an OpenAPI description is
   available, to an operation.

3. If the deployment has explicitly configured the endpoint as exempt from
   authorization (for example, a health check or CORS preflight), forward the
   request without calling the PDP. The absence of a declared mapping MUST NOT
   be treated as an exemption.

4. Validate the access token, if any ({{token-validation}}).

5. Determine the effective mapping ({{placement}}) and resolve its values
   ({{mapping-values}}).

6. Apply the rules of {{subject-anchoring}}.

7. Send the resulting Access Evaluation or Access Evaluations request to the
   PDP.

8. Before forwarding on a permit, ensure that no filter that runs after the
   AuthZEN filter has changed the method, path, or any request element the
   mapping referenced. If one has, the gateway MUST re-evaluate the changed
   request or refuse it.

9. Forward the request upstream if every decision is a permit; otherwise
   respond as defined in {{error-handling}}.

A gateway MAY act on information returned in the decision `context` — for
example, to add a header to the upstream request — but such behavior is outside
the scope of this profile.

# Error Handling {#error-handling}

In every case below, the gateway MUST NOT forward the request upstream. The
gateway SHOULD include a Problem Details {{RFC9457}} body, and MUST NOT disclose
in it information about the policy or the PDP beyond what the deployment has
chosen to disclose.

## Missing or Invalid Credentials

If the request carries no access token where one is required, or the token
fails validation, the gateway SHOULD respond with status `401` (Unauthorized)
and a `WWW-Authenticate` header as defined in {{RFC6750}}, without calling the
PDP.

## Mapping Errors {#mapping-errors}

If the gateway cannot construct a valid AuthZEN request because the request
lacks an element the mapping requires — for example, a query parameter — it
MUST respond with status `400` (Bad Request). If the mapping itself is
invalid, the gateway MUST respond with status `500` (Internal Server Error).

## Authorization Denial {#authorization-denial}

If any decision is a deny, the gateway MUST respond with status `403`
(Forbidden). A deployment that does not wish to disclose whether a resource
exists MAY respond with `404` (Not Found) instead.

## PDP Communication Errors {#pdp-errors}

If the gateway cannot reach the PDP, times out, or receives an invalid
response, it MUST respond with status `503` (Service Unavailable) or `502`
(Bad Gateway).

~~~ http-message
HTTP/1.1 403 Forbidden
Content-Type: application/problem+json

{
  "type": "about:blank",
  "title": "Forbidden",
  "status": 403
}
~~~
{: #fig-denial title="Response to an authorization denial"}

An API owner MAY document the `401` and `403` responses on the operations of
the OpenAPI description, so that API consumers know to expect them.

# Security Considerations

## Token Validation {#token-validation}

The gateway MUST validate the access token before using its claims, verifying
at least its signature, issuer, audience, and expiration in accordance with
{{RFC7519}} and the OAuth profile in use. A gateway MUST NOT populate the
subject, or resolve `$token` expressions, from a token it has not validated.

## Untrusted Request Attributes {#untrusted-attributes}

Apart from the subject identifier anchored to the validated token
({{subject-anchoring}}), every attribute of the constructed AuthZEN request is
derived from the HTTP request, which the caller controls: path, path
parameters, query, headers, and body. PDP policies MUST NOT treat such
attributes as authoritative for identity or privilege — for example, a policy
MUST NOT grant access on the basis of a header such as `X-User-Role` that the
caller can set. Trustworthy inputs are the anchored subject identifier, the
validated token claims, and attributes the PDP obtains from its own sources.

## Path Normalization {#path-normalization}

Differences between how the gateway and the upstream service interpret a path
are a common source of authorization bypass. Before matching a route, the
gateway MUST remove dot segments as defined in {{RFC3986}} and decode
percent-encoded unreserved characters, and MUST reject requests whose path
contains encoded path separators (`%2F`) or encoded dot segments unless the
deployment explicitly permits them. The gateway MUST forward to the upstream
service the same path it evaluated.

## Sensitive Headers {#sensitive-headers}

The `Authorization`, `Proxy-Authorization`, and `Cookie` header fields carry
credentials. The gateway MUST NOT include them in `context.headers` under the
default mapping or in the value of `$request.header`, and SHOULD allow the
deployment to exclude additional header fields. A declared mapping can still
reference one of them by name with `$request.header.`*name*; deployments SHOULD
avoid sending credentials to the PDP.

## Authorization Granularity

An AuthZEN decision applies to the request constructed by the mapping. Two HTTP
requests that differ only in an element the mapping does not include — for
example, the body, when it is not exposed — produce the same AuthZEN request and
receive the same decision. For every element on which authorization is meant to
depend, the mapping MUST include it or the upstream service MUST enforce the
corresponding condition itself.

## Integrity of the OpenAPI Description

Declared mappings determine how operations are authorized; altering them can
weaken or bypass authorization. A gateway MUST obtain OpenAPI descriptions
containing `x-authzen-mapping` only from sources trusted by the deployment, and
SHOULD treat changes to them with the same controls as changes to gateway
configuration.

## Fail-Closed Enforcement

A mapping error, a denial, and a PDP communication error all result in the
request not being forwarded. A gateway MUST NOT forward a request in the absence
of a permit decision for every decision requested, except for endpoints the
deployment has explicitly exempted ({{pep-behavior}}).

## Transport Security

All communication between the gateway and the PDP MUST use TLS, as specified in
{{AUTHZEN}}.

## Deployment Coverage

The gateway authorizes only requests that pass through it. Deployments SHOULD
ensure that the upstream service cannot be reached except through the gateway.

# Performance Considerations {#performance-considerations}

API gateway filters are in the path of every request and are typically expected
to add no more than a few milliseconds of latency. To meet this expectation:

- Gateways SHOULD parse and validate mappings when loading the OpenAPI
  description, not per request.
- Gateways SHOULD use persistent connections to the PDP.
- The request body SHOULD remain unexposed unless a mapping references it
  ({{request-body}}).
- A gateway MAY cache decisions, keyed by the complete constructed AuthZEN
  request. A cached decision MUST NOT be reused for a different AuthZEN
  request, and MUST NOT be used after the access token from which the subject
  was derived has expired.

# IANA Considerations

This specification has no IANA actions.

--- back

# Relationship to Other Specifications

## OpenID AuthZEN Authorization API

The constructed requests and the decision responses are defined by
{{AUTHZEN}}. This profile uses the Access Evaluation API for operations that
require one decision and the Access Evaluations API for operations that require
several ({{multiple-decisions}}).

## OpenAPI

This profile defines the `x-authzen-mapping` specification extension {{OPENAPI}}
and reuses OpenAPI's Runtime Expression syntax, which it extends with the
expressions listed in {{fig-expressions}}. Tools that do not understand the
extension ignore it, and gateways can still authorize operations that do not
carry it by applying the default mapping.

## COAZ

The COAZ Framework {{COAZFW}} defines a protocol-neutral model for mapping an
information model into AuthZEN requests, and COAZ-MCP {{COAZMCP}} applies it to
the Model Context Protocol. This profile addresses the same problem for
OpenAPI-described HTTP APIs, but uses OpenAPI-native expressions and an
overlay model suited to OpenAPI documents. MCP traffic carried over HTTP is
better authorized under {{COAZMCP}}, which understands its JSON-RPC methods,
than under this profile, which would see only `POST` requests to a single
route.

# Acknowledgements

This specification is based on the original "AuthZEN REST API Gateway Profile"
proposal by Omri Gazitt. The authors thank the members of the OpenID AuthZEN
Working Group for their ongoing work on the Authorization API standard.

# Notices

Copyright (c) 2026 The OpenID Foundation.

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
