# Release checklist

## Build and quality
- [ ] `cd engine && python -m pytest -q`
- [ ] `cd extension && npm install`
- [ ] `npm run typecheck`
- [ ] `npm test`
- [ ] `npm run build`
- [ ] Load unpacked extension in Chrome and inspect console output
- [ ] Test on current YouTube comment DOM with comments loaded progressively
- [ ] Verify popup settings take effect without page reload
- [ ] Verify weak signals never auto-collapse
- [ ] Verify individual restore and restore-all actions
- [ ] Verify filtering off restores all content
- [ ] Verify comment text never leaves the browser

## Safety and privacy
- [ ] Review privacy policy and extension permission declarations
- [ ] Confirm no remote scripts, telemetry or hidden network calls
- [ ] Review all page-derived content sinks; use text nodes only
- [ ] Test benign repetitive comments and benign links
- [ ] Review false positives across languages and topics
- [ ] Confirm keyboard accessibility and readable contrast
- [ ] Document tested browser and YouTube versions

## Release rule
Do not describe this prototype as a bot detector or claim a measured detection accuracy until an independently labelled evaluation supports it. Do not publish a release until all build checks and live browser checks pass.
