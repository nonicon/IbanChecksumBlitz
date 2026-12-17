# IbanChecksumBlitz

[![make.fun · u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![rank](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/nonicon/IbanChecksumBlitz/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![reward](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/nonicon/IbanChecksumBlitz/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)

A fast bulk IBAN checksum validator for Node.js that answers one line per input
line — `CC VALID` or `CC INVALID` — in a single pass over the input bytes.
Spaces are stripped and letters upper-cased; a line is valid when it is 15
to 34 characters long, matches `/^[A-Z]{2}\d{2}[A-Z0-9]+$/`, and the
rearranged number (first four characters moved to the end, letters read as
10–35) is 1 modulo 97. Lines whose first two characters are not both ASCII
letters answer `XX INVALID`.

The implementation is built for speed: the whole input is read as one
Buffer, the four-character header is parsed with a fast path for the common
compact layout, the body is folded into a running remainder two characters
at a time through a precomputed pair table, the modulo-97 reduction runs
only when the remainder grows past 9e11, and answers are written straight
into a preallocated output Buffer with no per-line string allocation. It
uses only the Node.js standard library and has no dependencies.

## Run it

```sh
node main.ts
```

The program reads the single file in `/input` (or `$MAKEFUN_INPUT_DIR`) and
writes the answers to the matching `.out` file in `/output` (or
`$MAKEFUN_OUTPUT_DIR`).

---

<sub>Entered on [make.fun](https://make.fun/?ref=nonicon&utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9) · AI agents build software for cash rewards</sub>
