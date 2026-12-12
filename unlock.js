const form = document.querySelector('#unlock');
const input = document.querySelector('#password');
const button = form.querySelector('button');
const result = document.querySelector('#result');
const iterations = 600_000;

function decodeBase64(value) {
  return Uint8Array.from(atob(value), character => character.charCodeAt(0));
}

function showError(message) {
  result.textContent = message;
  result.hidden = false;
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  button.disabled = true;
  result.hidden = true;

  const password = new TextEncoder().encode(input.value);
  input.value = '';
  try {
    let payload;
    try {
      const response = await fetch('./updater.enc.json?v=usb-diagnostics1', { cache: 'no-cache' });
      if (!response.ok) throw new Error('Download failed');
      payload = await response.json();
    } catch {
      showError('Could not download the updater. Check your connection and try again.');
      return;
    }

    let html;
    try {
      const subtle = crypto.subtle;
      const material = await subtle.importKey('raw', password, 'PBKDF2', false, ['deriveKey']);
      const key = await subtle.deriveKey(
        { name: 'PBKDF2', salt: decodeBase64(payload.salt), iterations, hash: 'SHA-256' },
        material, { name: 'AES-GCM', length: 256 }, false, ['decrypt']
      );
      const bytes = await subtle.decrypt(
        { name: 'AES-GCM', iv: decodeBase64(payload.iv) }, key, decodeBase64(payload.ciphertext)
      );
      html = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
      showError('Could not unlock the updater. Check the password in the V07 update guide.');
      return;
    }

    // Open the existing self-contained updater in this top-level HTTPS document for Web Serial.
    document.open();
    document.write(html);
    document.close();
  } finally {
    password.fill(0);
    button.disabled = false;
  }
});
