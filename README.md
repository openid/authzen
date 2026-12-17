# AuthZEN Repository
This repository contains the output of the [OpenID AuthZEN](https://openid.net/wg/authzen/) working group.

## API spec

The AuthZEN authorization API is versioned in markdown at `api/authorization-api-1_0.md`. A GitHub workflow builds this into HTML. See the "Building the spec" section for more details.

The latest published version of the spec is available [here](https://openid.github.io/authzen).

## Draft IANA Registries Specification

An IETF Internet-Draft that establishes the IANA registries required by the Authorization API: the "AuthZEN" registry group, the PDP Metadata registry, the `authzen-configuration` well-known URI, and the `authzen` URN sub-namespace. It is at `api/draft-tulshibagwale-authzen-registries.md`. The HTML version is available [here](https://openid.github.io/authzen/draft-tulshibagwale-authzen-registries.html).

## Draft COAZ Framework

COAZ (Compatible with OpenID AuthZEN) is a protocol-neutral framework for mapping the information model of an arbitrary protocol or interface into a request to the AuthZEN Authorization API. It is at `profiles/authzen-coaz-framework-1_0.md`. The HTML version is available [here](https://openid.github.io/authzen/authzen-coaz-framework-1_0.html).

## Draft COAZ-MCP Binding

COAZ-MCP 2026-07-28 is the COAZ binding for version 2026-07-28 of the Model Context Protocol (MCP), defining how MCP JSON-RPC messages map into AuthZEN Authorization API requests. It is at `profiles/authzen-coaz-mcp-binding-1_0.md`. The HTML version is available [here](https://openid.github.io/authzen/authzen-coaz-mcp-binding-1_0.html).

## Draft COAZ-RAR Binding

COAZ-RAR is the COAZ binding for OAuth 2.0 Rich Authorization Requests (RFC 9396). It lets the definer of an authorization details type publish, in the type's metadata, how an entry of that type maps onto an AuthZEN Authorization API request, which an authorization server applies at token issuance under the OAuth 2.0 Token Issuance Profile. It is at `profiles/authzen-coaz-rar-binding-1_0.md`. The HTML version is available [here](https://openid.github.io/authzen/authzen-coaz-rar-binding-1_0.html).

## Draft Access Request and Approval Profile
A profile that specifies an approval workflow for handling denials in a structured way.
The HTML version is available [here](https://openid.github.io/authzen/authzen-access-request-approval-profile-1_0.html)

A companion [Access Request Catalog Profile](https://openid.github.io/authzen/authzen-access-request-catalog-profile-1_0.html) defines how request form fields backed by catalogs (applications, entitlements, roles) are described and resolved.

Companion [Bulk Access Requests](https://openid.github.io/authzen/authzen-access-request-bulk-profile-1_0.html) and [Callback Notifications](https://openid.github.io/authzen/authzen-access-request-callback-profile-1_0.html) profiles define multi-item requests and authenticated completion notifications, and an [Actor Delegation](https://openid.github.io/authzen/authzen-access-request-actor-profile-1_0.html) profile defines how a PEP conveys the acting party and request origin.

## Draft Access Request OAuth Profile

The OAuth binding of the Access Request and Approval Profile, in which an approved access request completes as an issued OAuth access token rather than as a re-evaluation. It defines the token issuance completion mode and binds it to three OAuth asynchronous mechanisms: the Deferred Token Response, CIBA, and the Transaction Authorization Challenge. It is at `profiles/authzen-access-request-oauth/authzen-access-request-oauth-profile-1_0.md`. The HTML version is available [here](https://openid.github.io/authzen/authzen-access-request-oauth-profile-1_0.html).

## Draft Obligations Core

An extension that lets a PDP attach mandatory, machine-readable actions -- obligations -- to an authorization decision, which the PEP must carry out in order to honor that decision. It defines the obligation object model, its fail-closed processing, the opt-in (`supported_mandatory_extensions`) and negotiation mechanism by which a PEP commits to enforcing obligations, binding requirements, and discovery. It is at `profiles/authzen-obligations-core-1_0.md`. The HTML version is available [here](https://openid.github.io/authzen/authzen-obligations-core-1_0.html).

## Draft Obligations Core: Standard Types Profile

A profile of the Obligations Core that defines a set of standard obligation types -- `step-up`, `notification`, and `session_termination` -- and the conformance requirements for PDPs and PEPs that implement them. It is at `profiles/authzen-obligations-standard-types-profile-1_0.md`. The HTML version is available [here](https://openid.github.io/authzen/authzen-obligations-standard-types-profile-1_0.html).

## Draft OAuth 2.0 Token Issuance Profile

A profile for using the AuthZEN Authorization API to externalize an authorization server's decision to issue a token, and to let the decision response shape what is issued. It is at `profiles/authzen-oauth/authzen-oauth-token-issuance-1_0.md`. The HTML version is available [here](https://openid.github.io/authzen/authzen-oauth-token-issuance-1_0.html).

## Draft OAuth 2.0 Token Exchange Binding

The binding of the token issuance profile to OAuth 2.0 Token Exchange, covering delegation, impersonation, identity chaining, ID-JAG and Transaction Tokens. It is at `profiles/authzen-oauth/authzen-oauth-token-exchange-1_0.md`. The HTML version is available [here](https://openid.github.io/authzen/authzen-oauth-token-exchange-1_0.html).

## Draft Authorization Claims Profile

A profile that sources the `groups`, `roles` and `entitlements` claims of a JWT access token from AuthZEN Resource Search rather than from a directory or a vendor-specific hook. It is at `profiles/authzen-oauth/authzen-oauth-authorization-claims-1_0.md`. The HTML version is available [here](https://openid.github.io/authzen/authzen-oauth-authorization-claims-1_0.html).

## Interop harness

The `interop` directory contains the interoperability scenarios for AuthZEN. Currently, there is a single scenario based on a "Todo" application. The scenario spec and results can be viewed [here](https://authzen-interop.net).

* `interop/authzen-interop-website` contains the source code for the https://authzen-interop.net micro-site. It is based on the Docusaurus framework.
* `interop/authzen-todo-application` contains the source code for the Todo React front-end hosted at https://todo.authzen-interop.net.
* `interop/authzen-todo-backend` contains the source code for the (TypeScript) Todo backend.

Each of these directories contains a README for further instructions.

## Building the spec

All of the documents in this repository (the API spec, the design patterns document, the profiles and the certification scenario) are written in markdown and rendered to HTML with two tools - `kramdown-rfc` (a Ruby gem), and `xml2rfc` (a python tool).

### The publish workflow

The GitHub workflow in `.github/workflows/jekyll-gh-pages.yml` renders every document and publishes the result to https://openid.github.io/authzen.

* On every pull request against `main`, the workflow renders every document as a build check. Nothing is published.
* On every push to `main` (i.e. each merged PR), the workflow renders every document and then deploys the rendered HTML to GitHub Pages.

Each document is rendered in its own parallel job, driven by a build matrix at the top of the `build-rfc` job. A failure in one document does not stop the others from building, and the failing document is named in the job title (for example `build-rfc (coaz-framework)`).

Each matrix entry has the following fields:

| Field        | Description                                                                                      |
| ------------ | ------------------------------------------------------------------------------------------------ |
| `name`       | A short identifier for the document, used in the job title and the artifact name.               |
| `source`     | The path to the markdown source, relative to the repository root.                                |
| `html`       | The file name of the rendered HTML, as it will appear under https://openid.github.io/authzen.    |
| `extra_html` | (Optional) An additional file name to publish the same HTML under. Only the API spec uses this, to serve as the site's `index.html`. |

The rendered HTML and the intermediate RFC XML for each document are uploaded as a workflow artifact named `rfc-<name>`, so they can be downloaded and inspected from the workflow run for any PR.

### Adding a new document

To publish a new profile or other document, add an entry to the `matrix.include` list in `.github/workflows/jekyll-gh-pages.yml`:

```yaml
- name: my-new-profile
  source: profiles/authzen-my-new-profile-1_0.md
  html: authzen-my-new-profile-1_0.html
```

Once merged to `main`, the document will be available at `https://openid.github.io/authzen/<html>`. Remember to add a link to it in this README as well.

### Building locally

To build locally, ensure that you have both a Python and Ruby distribution.

#### Install dependencies

```sh
gem install kramdown-rfc
pip install xml2rfc
```

#### Build a document

The commands below are the same ones the workflow runs. Substitute the `source` and `html` values from the matrix entry for the document you want to build.

```sh
# Convert from markdown to XML
kramdown-rfc2629 api/authorization-api-1_0.md > api/authorization-api-1_0.xml

# Render XML into HTML
xml2rfc api/authorization-api-1_0.xml --html -o authorization-api-1_0.html

# (Optional) Render XML into plain text
xml2rfc api/authorization-api-1_0.xml --text
```
