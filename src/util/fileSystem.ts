function save(fileName: string, fileType: string, fileContents: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([fileContents], { type: fileType }));
  link.download = fileName;
  link.click();
  // Revoked late: a browser may still be reading the file after the click.
  setTimeout(() => URL.revokeObjectURL(link.href), 40_000);
}

function load(file: Blob): Promise<string> {
  const reader = new FileReader();

  return new Promise((resolve) => {
    reader.addEventListener('loadend', () => {
      resolve(reader.result as string);
    });
    reader.readAsText(file);
  });
}

function isSaveSupported() {
  try {
    return !!new Blob();
  } catch {
    return false;
  }
}

export default { save, load, isSaveSupported };
