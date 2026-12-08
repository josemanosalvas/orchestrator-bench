import { loadForEditing, serialise, spoilers, typed } from "./zz-sbp-hidden-common";

describe("spoilers in the editor as ||text||", () => {
    it("loading a spoiler message for editing shows ||secret||", () => {
        const { text } = loadForEditing();
        expect(text).toBe("hello ||secret|| world");
    });

    it("||secret|| typed in the composer serialises to one spoiler span", async () => {
        const html = serialise(await typed("hello ||secret|| world"));
        expect(spoilers(html)).toEqual({ spans: ["secret"], text: "hello secret world" });
    });

    it("saving the loaded message unchanged keeps the spoiler", () => {
        const { model } = loadForEditing();
        expect(spoilers(serialise(model))).toEqual({ spans: ["secret"], text: "hello secret world" });
    });

    it("plain text without spoilers still needs no HTML", async () => {
        expect(serialise(await typed("hello secret world"))).toBeFalsy();
    });
});
