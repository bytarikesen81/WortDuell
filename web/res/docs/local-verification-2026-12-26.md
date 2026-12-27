# WortDuell MVC - Local verification

This report records the local verification performed on 26 December 2026 before and during the language-policy refactor. The repository was not committed, pushed, deployed, or rebased.

## Baseline and refactor scope

The active `web/` application contains the MVC modules, eleven style sheets, six vocabulary JSON files, and the Node test suite. Runtime identifiers, comments, documentation, HTML IDs, CSS classes, and custom properties were converted to professional English. User-facing German/Turkish text, vocabulary data, alternatives, and linguistic fixtures were preserved.

Legacy JSON keys, storage keys, URL parameters, MQTT topics, peer identifiers, and the AudioWorklet processor name remain stable at explicit compatibility boundaries. `src/controller/network/protocol.js` serializes and deserializes those contracts so the application can use descriptive runtime fields internally.

## Verification results

- `npm.cmd test`: 21/21 tests passed on Node.js 22.16.0 and npm 10.9.2.
- Compatibility tests cover game snapshots, room settings, every game message, presence, relay envelopes, stored voice preferences, and idempotent connection adaptation.
- The legacy and modular data sets retain 1,820 words, 311 questions, 15 categories, 15 single pools, and 2 mixed pools.
- The answer regression matrix covers all vocabulary records, both directions, article modes, spoken modes, and question records.
- A headless Chrome comparison covered home, category selection, solo room/game, and local two-player room/game at 390px and 1440px. Visible text, element geometry, and selected computed styles had no differences and no runtime errors.

## Known verification limits

Real online matchmaking, MQTT, PeerJS/WebRTC, physical microphones, speech recognition, voice chat, mobile devices, and AudioWorklet fallback still require an environment with those services and devices. Existing product observations about countdown overflow, pending rematch navigation, and heartbeat startup remain documented but were not changed in this language-only refactor.
