# WortDuell - Module Guide

| Location | Responsibility |
|---|---|
| `index.html` | Screens, forms, and accessible UI markup |
| `src/controller` | Composition, input, game, session, network, and audio controllers |
| `src/model/game` | Game engine, deck, time, state, and scoring rules |
| `src/model/vocab` | Loads the six JSON sources and builds question/category pools |
| `src/model/validation` | German/Turkish normalization, phonetic similarity, articles, and pass commands |
| `src/model/session` | Room and player models |
| `src/view/ui` | Screens, cards, buttons, dialogs, and chat views |
| `src/view/styles` | Eleven CSS files preserving the original visual order |

## Flow

Answers are routed through `answer-controller.js`. A guest sends the answer to the host. In a local or host game, `game-controller.js` updates the clock and applies the move through the engine. The state is rendered and sent to the connected guest. The selected deck and correct answer remain inside the engine.

The Model, Controller, and View layers remain separate. A few view functions still receive injected references so the original screen behavior is preserved during the initial split. Some controllers still update the DOM directly; these dependencies can be separated through events in a later change.

## Data boundary

Runtime records use descriptive English fields such as `germanAnswers`, `turkishAnswers`, and `category`. The loader maps the unchanged legacy JSON keys (`de`, `tr`, and `lv`) at the data boundary. Question records similarly map `q`, `not`, and `ek` to their English runtime names. The on-disk vocabulary and alternative dictionaries are intentionally unchanged.
