export function adminReviewMetadata(raw: string | null): string | null {
  if (!raw) return null;

  try {
    const data = JSON.parse(raw);
    const result: Record<string, unknown> = {};

    for (const key of ['reviewDetails', 'fields']) {
      if (!Array.isArray(data?.[key])) continue;

      result[key] = data[key].flatMap(
        (row: { id?: unknown; label?: unknown; value?: unknown } | null) => {
          if (
            typeof row?.label !== 'string' ||
            row.value === undefined
          ) return [];

          return [{
            ...(typeof row.id === 'string' ? { id: row.id } : {}),
            label: row.label,
            value: typeof row.value === 'string' ? row.value : JSON.stringify(row.value),
          }];
        }
      );
    }

    return Object.keys(result).length
      ? JSON.stringify(result)
      : null;

  } catch {
    return null;
  }
}
