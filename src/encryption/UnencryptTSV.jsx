import { useState, useEffect, useCallback } from "react";

const PBKDF2_ITERATIONS = 300_000;
const NONCE_LEN = 12;
const STORAGE_KEY = "decoded_quotes_tsv";

function base64ToBytes(base64) {
  const binString = atob(base64);
  return Uint8Array.from(binString, (m) => m.codePointAt(0));
}

async function deriveKey(passphrase, saltBytes) {
  const enc = new TextEncoder();
  const keyMaterial = await window.crypto.subtle.importKey(
    "raw",
    enc.encode(passphrase),
    { name: "PBKDF2" },
    false,
    ["deriveKey"]
  );

  return window.crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: saltBytes,
      iterations: PBKDF2_ITERATIONS,
      hash: "SHA-256",
    },
    keyMaterial,
    { name: "AES-GCM", length: 256 },
    false,
    ["decrypt"]
  );
}

async function decryptValue(encryptedBase64, cryptoKey) {
  const combined = base64ToBytes(encryptedBase64);
  const nonce = combined.slice(0, NONCE_LEN);
  const ciphertext = combined.slice(NONCE_LEN);

  const decryptedBuffer = await window.crypto.subtle.decrypt(
    { name: "AES-GCM", iv: nonce },
    cryptoKey,
    ciphertext
  );

  return new TextDecoder().decode(decryptedBuffer);
}

export function useDecodedTsv(storageKey = STORAGE_KEY) {
  const [rows, setRows] = useState(() => {
    try {
      const saved = sessionStorage.getItem(storageKey);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Sync across tabs in the same session if needed
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === storageKey) {
        setRows(e.newValue ? JSON.parse(e.newValue) : []);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [storageKey]);

  const decodeAndStore = useCallback(
    async (file, passphrase) => {
      setError("");
      if (!file || !passphrase) {
        setError("Select a TSV file and enter a passphrase.");
        return;
      }

      setLoading(true);
      try {
        const text = await file.text();
        const lines = text
          .replace(/\r/g, "")
          .split("\n")
          .filter((line) => line.length > 0);

        if (!lines[0]?.startsWith("#salt:")) {
          throw new Error("Missing #salt: header line.");
        }

        const saltBytes = base64ToBytes(lines[0].slice(6).trim());
        const cryptoKey = await deriveKey(passphrase, saltBytes);

        const header = lines[1].split("\t");
        const cache = new Map();
        const decodedRows = [header];

        for (const line of lines.slice(2)) {
          const cols = line.split("\t");
          const id = cols[0];
          const quote = cols[1];
          const decryptedTail = await Promise.all(
            cols.slice(2).map(async (cell) => {
              if (!cell) return cell;
              if (cache.has(cell)) return cache.get(cell);
              const plain = await decryptValue(cell, cryptoKey);
              cache.set(cell, plain);
              return plain;
            })
          );
          decodedRows.push([id, quote, ...decryptedTail]);
        }

        sessionStorage.setItem(storageKey, JSON.stringify(decodedRows));
        setRows(decodedRows);
      } catch (err) {
        console.error(err);
        setError("Could not decrypt TSV. Check your passphrase and file.");
      } finally {
        setLoading(false);
      }
    },
    [storageKey]
  );

  const clearSessionData = useCallback(() => {
    sessionStorage.removeItem(storageKey);
    setRows([]);
    setError("");
  }, [storageKey]);

  return { rows, loading, error, decodeAndStore, clearSessionData };
}