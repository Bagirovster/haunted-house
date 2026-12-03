import { validate } from '../core/validate.js';

/**
 * @typedef {import('../core/validate.js').House} House
 * @typedef {import('../core/validate.js').ValidationError} ValidationError
 * @typedef {{ok: true, data: House} |
 *   {ok: false, message: string, errors: ValidationError[]}} LoadResult
 */

export const MAX_BYTES = 256 * 1024;
const TIMEOUT_MS = 15000;
const TOO_BIG = `The document is larger than ${MAX_BYTES / 1024} KiB.`;

const failure = (message, errors = []) => ({ ok: false, message, errors });

/** Parse, then validate. Nothing is logged or stored. */
function parseAndValidate(text) {
  let doc;
  try {
    doc = JSON.parse(text);
  } catch {
    return failure('This is not valid JSON.');
  }
  const result = validate(doc);
  if (result.ok) {
    return result;
  }
  return failure('The document does not match the status.json format.', result.errors);
}

/**
 * Reads a File chosen by the user. It never leaves the browser.
 * @param {File} file
 * @returns {Promise<LoadResult>}
 */
export async function loadFile(file) {
  if (!file) {
    return failure('No file was chosen.');
  }
  if (file.size > MAX_BYTES) {
    return failure(TOO_BIG);
  }
  let text;
  try {
    text = await file.text();
  } catch {
    return failure('The file could not be read.');
  }
  return parseAndValidate(text);
}

/** Reads at most MAX_BYTES from a response body, then stops. */
async function readLimited(response) {
  const declared = Number(response.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > MAX_BYTES) {
    return null;
  }
  if (!response.body) {
    const text = await response.text();
    return new TextEncoder().encode(text).length > MAX_BYTES ? null : text;
  }
  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    total += value.byteLength;
    if (total > MAX_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

/**
 * One GET to the address the user typed. No cookies, no referrer, nothing sent.
 * @param {string} raw
 * @returns {Promise<LoadResult>}
 */
export async function loadUrl(raw) {
  let url;
  try {
    url = new URL(String(raw).trim());
  } catch {
    return failure('That is not a valid web address.');
  }
  if (url.protocol !== 'https:') {
    return failure('Only https:// addresses can be loaded.');
  }
  if (url.username || url.password) {
    return failure('Addresses with a user name or password are not allowed.');
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    let response;
    try {
      response = await fetch(url.href, {
        method: 'GET',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        cache: 'no-store',
        mode: 'cors',
        signal: controller.signal,
      });
    } catch {
      return failure(
        controller.signal.aborted
          ? 'The server took too long to answer.'
          : 'The address could not be reached. The server may be down, or it may not allow'
            + ' cross-origin requests (CORS).',
      );
    }
    if (!response.ok) {
      return failure(`The server answered with status ${response.status}.`);
    }
    let text;
    try {
      text = await readLimited(response);
    } catch {
      return failure('The response could not be read.');
    }
    if (text === null) {
      return failure(TOO_BIG);
    }
    return parseAndValidate(text);
  } finally {
    clearTimeout(timer);
  }
}
