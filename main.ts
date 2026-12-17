// IbanChecksumBlitz: validates IBAN checksums in bulk, scanning the bytes once.
//
// For each input line, spaces are removed and letters are upper-cased. The
// answer is "CC VALID" or "CC INVALID", where CC is the first two characters
// when both are ASCII letters and "XX" otherwise. A line is valid when it is
// 15 to 34 characters long, matches /^[A-Z]{2}\d{2}[A-Z0-9]+$/, and the
// rearranged number (first four characters moved to the end, letters read as
// 10-35) is 1 modulo 97.
//
// Speed notes: the whole input is read as one Buffer and scanned byte by
// byte, with answers written straight into a preallocated output Buffer, so
// no per-line strings are allocated. Most lines start with the four header
// characters back to back, so that case is checked first and the general
// space-skipping parse is only a fallback. The body of each IBAN
// (everything after the first four characters) is folded into a running
// remainder two characters at a time through a pair table that packs, for
// every pair of alphanumeric bytes, the decimal multiplier of the pair
// (10 per digit, 100 per letter) and the pair's own numeric value into one
// integer. The remainder is reduced modulo 97 only when it grows past
// 9e11, which keeps every product exact in a double (9e11 * 10000 < 2^53)
// while making the division rare. The first four characters are folded in
// at the end: they always expand to six decimal digits, so the final value
// is body * 10^6 + head, and 10^6 mod 97 is 27. Lines that are already
// known to be invalid (a bad character, or a 35th character) skip to the
// next newline with Buffer.indexOf instead of being scanned character by
// character.

const fs = process.getBuiltinModule('node:fs');

// Byte classification: digits map to 0-9, letters (either case) to 10-35,
// space to -2, newline to -3, and everything else to -1.
const cls = new Int8Array(256).fill(-1);
cls[32] = -2;
cls[10] = -3;
const alnum = [];
for (let d = 0; d < 10; d++) {
  cls[48 + d] = d;
  alnum.push(48 + d);
}
for (let l = 0; l < 26; l++) {
  cls[65 + l] = 10 + l;
  cls[97 + l] = 10 + l;
  alnum.push(65 + l, 97 + l);
}

// Pair table, indexed by (firstByte << 8) | secondByte. For a pair of
// alphanumeric bytes the entry packs the pair's decimal multiplier (100,
// 1000 or 10000) above its numeric value (at most 3535, so twelve bits are
// enough). Any other pair holds 0.
const pairTable = new Int32Array(65536);
for (const a of alnum) {
  const va = cls[a];
  const mulA = va > 9 ? 100 : 10;
  const base = a << 8;
  for (const b of alnum) {
    const vb = cls[b];
    const mulB = vb > 9 ? 100 : 10;
    pairTable[base | b] = (mulA * mulB << 12) | (va * mulB + vb);
  }
}

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const name = fs.readdirSync(inDir)[0];
const buf = fs.readFileSync(inDir + '/' + name);
const n = buf.length;

let cap = n + (n >> 1) + 64;
let out = Buffer.allocUnsafe(cap);
let o = 0;
let i = 0;

// Index just past the next newline at or after position p, or n at EOF.
function skipLine(p) {
  const nl = buf.indexOf(10, p);
  return nl === -1 ? n : nl + 1;
}

while (i < n) {
  let c0 = 88; // 'X'
  let c1 = 88;
  let valid = 0;
  let head = 0;
  let haveHead = false;

  line: {
    // Fast header: letter, letter, digit, digit with no spaces between.
    const b0 = buf[i];
    const v0 = cls[b0];
    if (v0 > 9) {
      const v1 = cls[buf[i + 1]];
      if (v1 > 9) {
        const v2 = cls[buf[i + 2]];
        const v3 = cls[buf[i + 3]];
        if (v2 >= 0 && v2 < 10 && v3 >= 0 && v3 < 10) {
          c0 = b0 & 223;
          c1 = buf[i + 1] & 223;
          head = (v0 * 100 + v1) * 100 + v2 * 10 + v3;
          i += 4;
          haveHead = true;
        }
      }
    }

    if (!haveHead) {
      // General header parse, skipping spaces before each character.
      while (i < n && buf[i] === 32) i++;
      if (i >= n) break line;
      let b = buf[i];
      if (b === 10) { i++; break line; }
      const w0 = cls[b];
      const first = b;
      i++;
      if (w0 < 10) { i = skipLine(i); break line; }

      while (i < n && buf[i] === 32) i++;
      if (i >= n) break line;
      b = buf[i];
      if (b === 10) { i++; break line; }
      const w1 = cls[b];
      i++;
      if (w1 < 10) { i = skipLine(i); break line; }
      c0 = first & 223;
      c1 = b & 223;

      while (i < n && buf[i] === 32) i++;
      if (i >= n) break line;
      b = buf[i];
      if (b === 10) { i++; break line; }
      const w2 = cls[b];
      i++;
      if (w2 < 0 || w2 > 9) { i = skipLine(i); break line; }

      while (i < n && buf[i] === 32) i++;
      if (i >= n) break line;
      b = buf[i];
      if (b === 10) { i++; break line; }
      const w3 = cls[b];
      i++;
      if (w3 < 0 || w3 > 9) { i = skipLine(i); break line; }

      head = (w0 * 100 + w1) * 100 + w2 * 10 + w3;
    }

    // Body: fold characters into the running remainder, two at a time
    // whenever the next two bytes are both alphanumeric. Every line ends
    // with a newline, so the loop always meets one (or an invalid byte)
    // before the buffer ends.
    let len = 4;
    let rem = 0;
    for (;;) {
      const p = pairTable[(buf[i] << 8) | buf[i + 1]];
      if (p !== 0) {
        if (rem > 900000000000) rem %= 97;
        rem = rem * (p >> 12) + (p & 4095);
        i += 2;
        len += 2;
        if (len > 34) { i = skipLine(i); break line; }
        continue;
      }
      const v = cls[buf[i]];
      if (v >= 0) {
        if (rem > 900000000000) rem %= 97;
        rem = v > 9 ? rem * 100 + v : rem * 10 + v;
        i++;
        len++;
        if (len > 34) { i = skipLine(i); break line; }
        continue;
      }
      if (v === -2) { i++; continue; }
      if (v === -3) {
        i++;
        if (len >= 15 && ((rem % 97) * 27 + head) % 97 === 1) valid = 1;
        break line;
      }
      i = skipLine(i);
      break line;
    }
  }

  if (o + 11 > cap) {
    const grown = Buffer.allocUnsafe(cap * 2 + 64);
    out.copy(grown, 0, 0, o);
    out = grown;
    cap = grown.length;
  }
  out[o] = c0;
  out[o + 1] = c1;
  out[o + 2] = 32;
  if (valid) {
    out[o + 3] = 86; // V
    out[o + 4] = 65; // A
    out[o + 5] = 76; // L
    out[o + 6] = 73; // I
    out[o + 7] = 68; // D
    out[o + 8] = 10;
    o += 9;
  } else {
    out[o + 3] = 73; // I
    out[o + 4] = 78; // N
    out[o + 5] = 86; // V
    out[o + 6] = 65; // A
    out[o + 7] = 76; // L
    out[o + 8] = 73; // I
    out[o + 9] = 68; // D
    out[o + 10] = 10;
    o += 11;
  }
}

const outName = name.endsWith('.in') ? name.slice(0, -3) + '.out' : name + '.out';
fs.writeFileSync(outDir + '/' + outName, out.subarray(0, o));
