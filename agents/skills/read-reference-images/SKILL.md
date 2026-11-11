---
name: read-reference-images
description: >-
  Retrieve and inspect images referenced by a task, including screenshots and
  design references in GitHub PRs, issues, and private documents. Use when reading
  linked or embedded images for code review, UI comparison, or document analysis,
  especially raw/blob URLs, attachments, expired links, and browser login or 404
  failures. Check existing authenticated API and CLI routes before requesting
  login or re-upload. Does not generate or edit images.
---

# Read reference images

Retrieve the actual image and inspect its pixels before making visual claims.
Limit retrieval to images relevant to the user's task and respect explicit
instructions to omit image inspection.

## Choose the access route

- For a local image, use the available local image viewer.
- For a service-hosted image, prefer its connector or media retrieval tool.
  If that tool cannot expose rendered HTML, file bytes, or the required request
  headers, use an existing authenticated API client or CLI for that operation.
- For a public image, use an available image-reading or HTTP retrieval tool.
- Use the browser when the relevant service retrieval routes are unavailable or
  fail, or when the task requires browser interaction.

A private image failing in an unauthenticated browser does not establish that
the image is inaccessible. Before requesting browser login, a screenshot, or a
re-upload, check whether an existing connector or authenticated CLI can retrieve
the image or a fresh download URL. A browser session and backend credentials can
have different access states.

## Resolve the image from its source

Distinguish a repository file, an uploaded attachment, a document asset, and a
rendered page. Their retrieval endpoints can differ even within one service.

For GitHub references, read [references/github.md](references/github.md). It
covers repository raw/blob URLs, Contents API downloads, and PR or issue
attachments resolved through rendered `body_html`.

For other services, use the linked parent document or the provider's documented
file, attachment, or rendered-content endpoint to obtain the image. Do not assume
GitHub endpoint shapes or media types apply to another provider. Resolve relative
URLs against the documented source context rather than guessing a repository path.

When rendered HTML provides the download URL, extract the image's `src` and
decode HTML entities in that attribute. Preserve the URL's query parameters.
Keep signed URLs in memory or temporary protected data rather than echoing them
into logs, chat, or permanent files. Avoid printing raw HTML that embeds them.
Send provider credentials only to their intended API origin; an external image
host should receive only the download URL unless its documented API requires
separate authentication.

If a short-lived URL fails as expired, obtain a fresh URL from its source and
retry the download once. Do not repeatedly retry the same stale URL.

## Verify retrieval and inspection

Confirm that the response contains image bytes, rather than a login page, JSON
error, or HTML error page. Then inspect it with the available image tool. For
base64 responses, forward decoded image content to that tool instead of printing
the encoded data. If a tool needs a local file, use a temporary location outside
the project unless the user requested a saved asset.

Treat retrieval and visual inspection as separate steps. A successful request,
an extracted URL, alt text, or a filename alone does not complete image review.
Compare only what the available reference supports; a PR screenshot does not by
itself establish an independent design specification.

When the relevant routes remain blocked, report the specific failed route and
request only the missing access or source needed to continue. Continue unrelated
work and state any visual checks left unverified.
