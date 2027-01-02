// Handing a file to the user, and reading one back. Nothing is sent anywhere: the file
// goes to the share sheet or the downloads folder of this device.

// Resolves to 'shared', 'cancelled' or 'downloaded'.
export async function deliverFile(name, text, type) {
  let file = null;
  try {
    file = new File([text], name, { type });
  } catch {
    file = null;
  }
  // On an iPad the share sheet offers "Save to Files" and the Calendar.
  if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: name });
      return 'shared';
    } catch (err) {
      if (err && err.name === 'AbortError') return 'cancelled';
      // Otherwise fall through to a plain download.
    }
  }
  const url = URL.createObjectURL(file || new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.rel = 'noopener';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return 'downloaded';
}

// The text of a file the user picked.
export function readFileText(file) {
  if (file.text) return file.text();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file);
  });
}
