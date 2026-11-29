export const toCsv = (rows, columns) => {
  const escape = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;
  const header = columns.map((column) => escape(column.label)).join(',');
  const body = rows.map((row) => columns.map((column) => escape(row[column.key])).join(',')).join('\r\n');
  return `${header}\r\n${body}`;
};
