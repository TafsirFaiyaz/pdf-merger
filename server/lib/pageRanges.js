export class PageRangeError extends Error {
  constructor(message) {
    super(message);
    this.name = 'PageRangeError';
    this.status = 400;
  }
}

/**
 * Parse a human page selection such as "1-3, 5, 8-".
 *
 * Supported forms:
 *   "" or "all"  -> every page
 *   "3"          -> page 3
 *   "2-5"        -> pages 2 through 5
 *   "4-"         -> page 4 through the end
 *   "-2"         -> pages 1 through 2
 *
 * Returns a zero-based, de-duplicated page index array in selection order.
 */
export function parsePageRanges(input, pageCount) {
  if (!Number.isInteger(pageCount) || pageCount < 1) {
    throw new PageRangeError('This document has no pages to merge.');
  }

  const raw = input == null ? '' : String(input).trim();
  if (raw === '' || /^all$/i.test(raw)) {
    return Array.from({ length: pageCount }, (_, index) => index);
  }

  if (!/^[\d,\-\s]+$/.test(raw)) {
    throw new PageRangeError(
      'Page ranges can only contain numbers, commas and dashes (for example: 1-3, 5).'
    );
  }

  const segments = raw.split(',').map((segment) => segment.trim()).filter(Boolean);
  if (segments.length === 0) {
    throw new PageRangeError('Enter a page range or leave the field blank to use every page.');
  }

  const seen = new Set();
  const pages = [];

  for (const segment of segments) {
    const rangeMatch = /^(\d+)?\s*-\s*(\d+)?$/.exec(segment);
    let start;
    let end;

    if (rangeMatch) {
      if (!rangeMatch[1] && !rangeMatch[2]) {
        throw new PageRangeError('A dash needs a page number on at least one side.');
      }
      start = rangeMatch[1] ? Number(rangeMatch[1]) : 1;
      end = rangeMatch[2] ? Number(rangeMatch[2]) : pageCount;
    } else if (/^\d+$/.test(segment)) {
      start = Number(segment);
      end = start;
    } else {
      throw new PageRangeError(`"${segment}" is not a valid page range.`);
    }

    if (
      !Number.isSafeInteger(start) ||
      !Number.isSafeInteger(end) ||
      start < 1 ||
      end < 1 ||
      start > pageCount ||
      end > pageCount
    ) {
      throw new PageRangeError(
        `Page numbers must be between 1 and ${pageCount}. Check "${segment}".`
      );
    }

    if (start > end) {
      throw new PageRangeError(`The range "${segment}" ends before it starts.`);
    }

    for (let page = start; page <= end; page += 1) {
      const index = page - 1;
      if (!seen.has(index)) {
        seen.add(index);
        pages.push(index);
      }
    }
  }

  return pages;
}
