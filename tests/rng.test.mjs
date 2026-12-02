import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { pseudohash, LuaRandom, RngState } from "../src/engine/rng.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const golden = JSON.parse(fs.readFileSync(path.join(__dirname, "golden/rng.json"), "utf8"));

test("pseudohash matches sim/core golden vectors", () => {
    for (const row of golden.hashes) {
        const h = pseudohash(row.input);
        if (row.hash === null) {
            assert.ok(Number.isNaN(h), `expected NaN for ${row.input}`);
        } else {
            assert.equal(h, row.hash, `hash mismatch for ${row.input}`);
        }
    }
});

test("LuaRandom matches sim/core golden sequences", () => {
    for (const row of golden.lua_random) {
        const lr = LuaRandom.seeded(row.seed);
        for (let i = 0; i < row.seq.length; i++) {
            assert.equal(lr.random(), row.seq[i], `LuaRandom mismatch at seed=${row.seed} idx=${i}`);
        }
    }
});

test("RngState matches sim/core golden streams", () => {
    for (const st of golden.streams) {
        const rng = new RngState(st.seed);
        for (const d of st.draws) {
            const ps = rng.pseudoseed(d.key);
            assert.equal(ps, d.pseudoseed, `pseudoseed mismatch for ${st.seed} key=${d.key}`);
            assert.equal(LuaRandom.seeded(ps).random(), d.random, `random mismatch for ${st.seed} key=${d.key}`);
            assert.equal(
                LuaRandom.seeded(ps).randomRange(1, 100),
                d.range_1_100,
                `range mismatch for ${st.seed} key=${d.key}`
            );
        }
    }
});
