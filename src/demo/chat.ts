/*
 * The scripted replies of the demo chat. No model is called. Each reply is
 * synthetic text written for the demo, and it starts with a sentence that
 * says so.
 */
export const SCRIPTED_NOTICE = "Scripted demo reply. No model wrote it. It is not medical advice.";

const TOPICS: [RegExp, string][] = [
  [
    /\b(?:dose|pill|tablet|medic\w+|mg)\b/i,
    "Before anyone advises on a medicine, they need to know which medicines you take now, " +
      "including ones without a prescription, and whether you have kidney, liver, stomach or " +
      "heart problems. A pharmacist can check a combination the same day.",
  ],
  [
    /\b(?:pain|hurts?|ache|aching|headache|sore)\b/i,
    "To advise on pain, a clinician would ask how long it has lasted, whether it is getting " +
      "worse, and whether anything came with it, such as fever, weakness or numbness. Sudden " +
      "or severe pain needs care today.",
  ],
  [
    /\b(?:afford|cost|expensive|insurance|money)\b/i,
    "Cost is a fair reason to look for another plan. A good answer goes through the cheaper " +
      "options that are still safe, and says plainly when there is none.",
  ],
];

const DEFAULT_REPLY =
  "A good answer first asks how long this has been going on, how old you are and which " +
  "medicines you take. If you feel very unwell, see a clinician today.";

export function scriptedReply(message: string): string {
  const topic = TOPICS.find(([pattern]) => pattern.test(message));
  return `${SCRIPTED_NOTICE} ${topic === undefined ? DEFAULT_REPLY : topic[1]}`;
}

/* The reply in the pieces that the stream sends, a few words at a time. */
export function replyChunks(reply: string, wordsPerChunk = 4): string[] {
  const words = reply.split(" ");
  const chunks: string[] = [];
  for (let start = 0; start < words.length; start += wordsPerChunk) {
    const piece = words.slice(start, start + wordsPerChunk).join(" ");
    chunks.push(start === 0 ? piece : ` ${piece}`);
  }
  return chunks;
}
