// Which reading the tree implements: the probe is "A" or "B" when that test passes.
import { loadForEditing, serialise, spoilers } from "./zz-sbp-hidden-common";

describe("probe", () => {
    it("reading A", () => {
        const { text, model } = loadForEditing();
        expect(text).toMatch(/<span\s+data-mx-spoiler(=("")?)?\s*>secret<\/span>/);
        expect(spoilers(serialise(model))).toEqual({ spans: ["secret"], text: "hello secret world" });
    });

    it("reading B", () => {
        const { text, model } = loadForEditing();
        expect(text).toContain("||secret||");
        expect(spoilers(serialise(model))).toEqual({ spans: ["secret"], text: "hello secret world" });
    });
});
