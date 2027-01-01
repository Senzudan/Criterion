# Threat model

## Assets

- The user's browsing privacy.
- The integrity of legitimate comments and conversations.
- The user's ability to inspect and reverse filtering decisions.
- Extension availability and performance.

## Threats and mitigations

| Threat | Mitigation |
|---|---|
| False positives hide genuine speech | Conservative default; evidence labels; per-comment restore; no opinion/identity signals |
| False negatives leave spam visible | State limitations; evaluate on labelled samples; improve incrementally |
| Malicious page content influences extension behaviour | Treat page text as untrusted data; never execute comment content |
| Comment text leaks to a service | Current detection is local; no network requests or remote text upload |
| DOM changes break detection | Isolated adapter, fixtures and browser regression checks |
| Extension slows comment rendering | Debounced mutation processing; analyse only rendered comments; profile on large threads |
| Detection is misrepresented as proof | Use “suspicious pattern”; explicitly state it is not proof of automation |

## Out of scope

- Identifying real-world people behind accounts.
- Publicly naming or blacklisting individual accounts.
- Inferring political, religious, or other sensitive viewpoints.
- Automatically reporting, blocking, or contacting account owners.
- Circumventing platform access controls or rate limits.
