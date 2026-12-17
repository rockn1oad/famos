import "server-only";

import { getDocumentProxy } from "unpdf";

/**
 * A PDF's text with a space between every run and a new line wherever the
 * height changes, so receipt columns don't run together.
 */
export async function pdfText(bytes: Uint8Array) {
  const doc = await getDocumentProxy(bytes);
  let text = "";
  for (let n = 1; n <= Math.min(doc.numPages, 20); n++) {
    const { items } = await (await doc.getPage(n)).getTextContent();
    let lastY: number | undefined;
    for (const item of items) {
      if (!("str" in item)) continue;
      const y = item.transform[5];
      text += y === lastY ? ` ${item.str}` : `\n${item.str}`;
      lastY = y;
    }
  }
  return text;
}
