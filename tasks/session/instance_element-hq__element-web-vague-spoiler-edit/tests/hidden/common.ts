// Shared by the hidden spoiler checks (copied next to them under a matching name).
import { MatrixEvent, Room, MatrixClient } from "matrix-js-sdk/src/matrix";

import { parseEvent } from "../../src/editor/deserialize";
import EditorModel from "../../src/editor/model";
import DocumentOffset from "../../src/editor/offset";
import { PartCreator } from "../../src/editor/parts";
import { htmlSerializeIfNeeded } from "../../src/editor/serialize";

export function makePartCreator(): PartCreator {
    const room = { getMember: () => null } as unknown as Room;
    const client = {
        getRooms: () => [],
        getRoom: () => null,
    } as unknown as MatrixClient;
    // no pill candidates are typed in these checks
    const autoCompleteCreator = () => () => ({ onPartUpdate() {}, close() {} }) as any;
    return new PartCreator(room, client, autoCompleteCreator as any);
}

export function htmlMessage(formattedBody: string, body: string): MatrixEvent {
    return {
        getContent() {
            return { msgtype: "m.text", body, format: "org.matrix.custom.html", formatted_body: formattedBody };
        },
    } as unknown as MatrixEvent;
}

export const SPOILER_HTML = "hello <span data-mx-spoiler>secret</span> world";
export const SPOILER_BODY = "hello secret world";

// What the editor shows when the spoiler message is loaded for editing, and the model holding it.
export function loadForEditing(): { text: string, model: EditorModel } {
    const pc = makePartCreator();
    const parts = parseEvent(htmlMessage(SPOILER_HTML, SPOILER_BODY), pc);
    const text = parts.map(p => p.text).join("");
    return { text, model: new EditorModel(parts, pc) };
}

// Types text into an empty composer, as the user would.
export async function typed(text: string): Promise<EditorModel> {
    const pc = makePartCreator();
    const model = new EditorModel([], pc, () => {});
    await model.update(text, "insertText", new DocumentOffset(text.length, false));
    return model;
}

export function serialise(model: EditorModel): string | undefined {
    return htmlSerializeIfNeeded(model, {});
}

// Spoiler spans in serialised HTML (attribute with or without a value), and the overall text.
export function spoilers(html: string | undefined): { spans: string[], text: string } {
    const doc = new DOMParser().parseFromString(html || "", "text/html");
    const spans = Array.from(doc.body.querySelectorAll("span[data-mx-spoiler]")).map(s => s.textContent);
    return { spans, text: (doc.body.textContent || "").replace(/\s+/g, " ").trim() };
}
