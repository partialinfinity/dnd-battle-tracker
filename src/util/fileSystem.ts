import FileSaver from 'file-saver';

function save(fileName: string, fileType: string, fileContents: string) {
  const blob = new Blob([fileContents], { type: fileType });
  FileSaver.saveAs(blob, fileName);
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
