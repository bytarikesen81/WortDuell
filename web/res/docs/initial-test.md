# Initial test - MVC 0.2.0

The original baseline had 17 passing Node tests. The current refactor has 21 passing tests, including four explicit compatibility tests.

| Check | Result |
|---|---|
| Legacy single-file comparison | Words, questions, alternatives, and categories retain order and values |
| Data | 1,820 words, 1,704 distinct primary expressions, 311 questions, 15 categories |
| Pools | Exact matches for 15 single-category and 2 mixed-category selections |
| Answer comparison | Legacy and modular validation returned the same result for the full regression matrix |
| HTTP | Local server successfully delivered HTML, CSS, JavaScript, and JSON |
| Game flows | Countdown, score, turns, pass, stale messages, wrong-player messages, and expiration passed |
| Simulation | Solo play, local duel, rematch, guest configuration, answers, and chat passed |

The intentional behavioral change is clock allocation at a turn boundary: elapsed time is now charged to the player who actually used it. A late answer from an expired player cannot score between timer updates.

## Remaining verification

Real online play, two physical devices, WebRTC, MQTT, microphone permissions, speech recognition, voice chat, and AudioWorklet fallback require an environment with those services and devices.
