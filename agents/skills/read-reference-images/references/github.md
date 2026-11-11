# GitHub image references

## Identify the source

| Reference | Retrieval route |
| --- | --- |
| Repository `blob` or `raw` URL, including `raw.githubusercontent.com` | Repository Contents API at the intended ref |
| `github.com/user-attachments/assets/...` in a PR, issue, or comment | Parent resource's rendered HTML, then the image `src` |
| `private-user-images.githubusercontent.com/...` with a signed query | Media retrieval tool or direct download; refresh from the parent if expired |

Use the repository, path, and ref from the task or verified metadata. Branch
names can contain slashes, so do not infer the ref by splitting an arbitrary raw
URL at the first slash. Use the PR head commit for files being reviewed unless
the reference intentionally selects another revision.

## Repository files

Use a suitable GitHub connector first. When its binary or header support is
insufficient, `gh api` can use the existing GitHub authentication.

The Contents API's JSON response includes `download_url`. For private files this
can contain a temporary authentication token. Capture that response internally,
download promptly, and obtain a fresh URL for another attempt if it expires.
Do not print the URL or save it in documentation or review comments.

The raw media type can retrieve the bytes directly without handling a separate
download URL. For a PNG repository file, an equivalent CLI pattern is:

```sh
image_file="$(mktemp)"
gh api 'repos/OWNER/REPO/contents/PATH?ref=REF' \
  -H 'Accept: application/vnd.github.raw+json' > "$image_file"
```

Check the command result and file content before opening `image_file` with the
image viewer. Encode repository paths and refs correctly when constructing an
endpoint; use a client's structured parameters when available.

## PR, issue, and comment attachments

An attachment is not a repository file. Do not pass its UUID to the Contents API
or assume it has a repository path.

Request the parent resource with `Accept: application/vnd.github.full+json` or
`application/vnd.github.html+json`. The default raw representation may omit
`body_html`; a connector returning only Markdown does not exhaust this route.
For inline PR review comments, use
`application/vnd.github-commitcomment.full+json` or
`application/vnd.github-commitcomment.html+json` instead.

Use the endpoint matching the source:

| Source | REST endpoint |
| --- | --- |
| PR description | `repos/OWNER/REPO/pulls/NUMBER` |
| Issue description | `repos/OWNER/REPO/issues/NUMBER` |
| PR conversation or issue comment | `repos/OWNER/REPO/issues/comments/COMMENT_ID` |
| Inline PR review comment | `repos/OWNER/REPO/pulls/comments/COMMENT_ID` |

For example, capture this command's stdout inside tool orchestration rather than
displaying it, because `body_html` can contain signed URLs:

```sh
gh api 'repos/OWNER/REPO/pulls/NUMBER' \
  -H 'Accept: application/vnd.github.full+json' \
  --jq .body_html
```

Parse the returned HTML and extract the relevant `<img src="...">` values.
GitHub can rewrite the original `user-attachments` link into a
`private-user-images.githubusercontent.com` URL with a `jwt` query parameter.
Use the actual returned `src`; do not manufacture a CDN URL from the attachment
UUID or substitute the enclosing link's `href`.

Decode HTML entities, such as `&amp;`, once at the attribute boundary. Preserve
the signed query exactly and fetch the image promptly. Prefer an available
private-user-content download tool when its supported host matches the returned
URL. Otherwise use an allowed backend download route without forwarding the
GitHub API authorization header to the image host.

Some connectors return the downloaded PNG or JPEG as base64 in a JSON field
rather than as image content. Decode or forward that field to an image viewer;
do not print it. Verify image bytes and inspect the pixels before reporting the
visual check complete.

If the signed URL expires, request fresh `body_html` and retry once. An API access
failure, missing image source, and image download failure are different results;
report the one actually observed before requesting user assistance.

## Official references

- [Repository Contents API](https://docs.github.com/en/rest/repos/contents#get-repository-content)
- [Pull request representations](https://docs.github.com/en/rest/pulls/pulls#get-a-pull-request)
- [Issue representations](https://docs.github.com/en/rest/issues/issues#get-an-issue)
- [Issue comments](https://docs.github.com/en/rest/issues/comments#get-an-issue-comment)
- [Pull request review comments](https://docs.github.com/en/rest/pulls/comments#get-a-review-comment-for-a-pull-request)
