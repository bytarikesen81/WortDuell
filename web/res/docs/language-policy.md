# Language and Naming Policy

This policy supersedes earlier instructions that permitted Turkish source identifiers or Turkish developer documentation. Conversation with the project owner remains Turkish. Technical artifacts are English.

## Required language

Use professional English for source identifiers, exports/imports, module names, internal state and events, code comments, JSDoc, technical errors, developer logs, test titles/helpers, scripts, configuration descriptions, README files, architecture documents, and repository instructions.

Choose names by responsibility rather than literal translation. For example, category parsing uses `splitCategories`, answer checking uses `validateAnswer`, and connection setup uses `establishConnection`. Prefer explicit units such as `durationSeconds`, `remainingTimeMs`, and `questionId`. Standard platform terminology and established acronyms such as URL, CSS, JSON, MQTT, and WebRTC may remain when unambiguous.

| Artifact | Convention | Examples |
|---|---|---|
| Variable, parameter, property | camelCase | `gameState`, `currentRecord`, `durationSeconds` |
| Function or method | camelCase, action-oriented | `submitAnswer`, `renderGameScreen` |
| Boolean | Predicate/capability prefix | `isEnabled`, `hasChatSupport`, `canSubmitAnswer`, `shouldTransmitAudio` |
| Class | PascalCase | `AudioPacketProcessor` |
| Immutable constant or lookup table | UPPER_SNAKE_CASE | `CATEGORY_NAMES`, `RELAY_TOPIC_PREFIX` |
| JavaScript/CSS/JSON filename | kebab-case | `game-controller.js`, `language-policy.md` |
| Directory | lowercase kebab-case | `controller`, `network` |
| HTML ID | camelCase | `answerInput`, `roomCategories` |
| CSS class | kebab-case | `question-card`, `level-category` |
| CSS custom property | kebab-case with `--` | `--category-color`, `--remaining-time-ratio` |

Mutable singleton services use camelCase (`connection`, `speechRecognition`, `messageRelay`), even when their bindings use `const`. Existing `*.test.js` filenames intentionally retain the Node test-runner discovery suffix. Existing English directory boundaries, including `model/vocab`, remain stable; language work does not authorize reorganizing the architecture.

## Product and linguistic content

Do not translate or otherwise change:

- User-visible interface text, buttons, notifications, errors, instructions, menus, or user-generated content.
- Accessible labels, titles, placeholders, and other text presented through assistive technology.
- Vocabulary category labels, German expressions, Turkish translations, accepted alternatives, pass commands, recognition variants, phonetic transforms, grammatical signatures, or linguistic test fixtures.
- The product name WortDuell.

Category lookup keys such as `Genel` and linguistic dictionary keys such as `als`, `wenn`, `de`, and `tr` are data, not non-English programming identifiers. They intentionally remain unchanged. Historical identifiers in migration tables and compatibility fixtures are also allowed when explicitly labeled.

## Compatibility boundaries

New application code uses descriptive English fields. Published representations remain compatible with older clients.

| Boundary | Preserved representation | Conversion location |
|---|---|---|
| Vocabulary/question JSON | `lv`, `de`, `tr`, `q`, `not`; existing alternative-answer dictionaries | `model/vocab/vocabulary.js`, `deserializeRecord` |
| Game messages | Existing short keys and message types | `controller/network/protocol.js` |
| Room/config/state snapshots | `cfg`, `lv`, `dir`, `sec`, `art`, `qid`, `cnt`, `q`, `cover`, and other existing fields | Protocol snapshot mappings |
| Presence | `i`, `q`, `k`, `d`, `t`, `p`, `n`, `x`, `h` | Presence serialization/deserialization |
| Relay envelope | `c`, `o`, `k`, `p`, `d` | Relay envelope mappings |
| Stored voice preferences | `hear`, `talk` inside `wd-ses` | Voice preference mappings |
| Storage keys | `wd-pas`, `wd-tek`, `wd-ses` | Existing browser storage calls |
| URL invite parameter | `oda` | Invite creation and query parsing |
| MQTT topics | `wortduell-tr-de/v1/canli`, `wortduell-tr-de/v1/hat/` | Presence/relay constants |
| Peer identifiers | `wortduell-tr-de-`, `wortduell-q-`, existing random ID formats | Room/matchmaking controllers |
| Media call metadata | `metadata.k`, including `mic` and older `cam` values | PeerJS call creation/handling |
| Worklet registration | `paket` | Audio processor registration and construction |

Legacy message type values include `hi`, `rnd`, `cfg`, `ans`, `say`, `again`, `ses`, `sohbet`, and `son`. Internally these are `hello`, `randomMatch`, `config`, `answer`, `notification`, `rematch`, `audio`, `chatCapability`, and `close`. Legacy phases `count/play/end` map to `countdown/playing/ended`.

The low-level fallback transport reads legacy `t` values (`ses` and `son` included) inside its serialized payload because it preserves the established transport interface. It does not expose those names to game controllers. Keep browser, Node, WebRTC, MQTT, Web Audio, and Web Crypto API member names unchanged.

Do not perform an automatic storage migration or change the on-disk JSON schema merely to improve internal naming. Add explicit, minimal mappings when a new field needs compatibility. Cover both incoming and outgoing legacy representations with golden protocol fixtures.

## Change procedure

1. Inspect Git status and preserve local work.
2. Record test results and inventory affected declarations, imports, fields, selectors, and contracts.
3. Rename declarations and their references together. Use syntax-aware changes; inspect shorthand properties, computed keys, object destructuring, and dynamically assembled selectors separately.
4. Preserve user-facing and linguistic strings. Update HTML/CSS/JS references and technical documentation together.
5. Verify imports, selector consistency, unchanged data, legacy serialization, application initialization, and relevant browser flows.
6. Report test scope and remaining real-device requirements in Turkish to the owner. Keep repository technical reports in English.

Language work must not silently fix unrelated timing, networking, lifecycle, or visual defects. Record such issues for separate tasks.
