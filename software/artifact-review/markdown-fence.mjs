const marker = /^ {0,3}(`{3,}|~{3,})/;

export function openingFence(line) {
  const match = marker.exec(line);
  if (!match) return;
  const delimiter = match[1];
  if (delimiter.startsWith('`') && line.slice(match[0].length).includes('`')) return;
  return delimiter;
}

export function closesFence(line, opening) {
  const delimiter = marker.exec(line)?.[1];
  return delimiter?.startsWith(opening) && line.trim() === delimiter;
}
