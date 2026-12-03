import { PDFDocument } from 'pdf-lib';
import { HttpError } from './errors.js';

export class PdfProcessingError extends HttpError {
  constructor(message) {
    super(422, message);
    this.name = 'PdfProcessingError';
  }
}

/** Load a PDF and return its page count, with friendly errors. */
export async function getPdfPageCount(bytes) {
  const document = await loadPdf(bytes);
  return document.getPageCount();
}

export async function loadPdf(bytes) {
  try {
    return await PDFDocument.load(bytes, {
      updateMetadata: false,
      throwOnInvalidObject: false,
    });
  } catch (error) {
    const message = String(error?.message ?? '');
    if (/encrypt/i.test(message)) {
      throw new PdfProcessingError(
        'This PDF is password-protected. Remove the password and upload it again.'
      );
    }
    throw new PdfProcessingError(
      'This file could not be read as a valid PDF. It may be damaged or incomplete.'
    );
  }
}

/**
 * Merge PDFs in order. Each document is { bytes, pages } where pages is a
 * zero-based page index array returned by parsePageRanges().
 */
export async function mergeDocuments(documents, options = {}) {
  const { blankPageBetween = false, title } = options;

  if (!Array.isArray(documents) || documents.length === 0) {
    throw new HttpError(400, 'Add at least one document before merging.');
  }

  const merged = await PDFDocument.create();

  for (let index = 0; index < documents.length; index += 1) {
    const document = documents[index];
    if (!document.pages || document.pages.length === 0) {
      throw new HttpError(400, 'Every document needs at least one page selected.');
    }

    const source = await loadPdf(document.bytes);
    const lastPageNumber = source.getPageCount();
    const invalidPage = document.pages.find(
      (pageIndex) => !Number.isInteger(pageIndex) || pageIndex < 0 || pageIndex >= lastPageNumber
    );
    if (invalidPage !== undefined) {
      throw new HttpError(400, 'A selected page does not exist in one of the documents.');
    }

    const copiedPages = await merged.copyPages(source, document.pages);
    for (const page of copiedPages) {
      merged.addPage(page);
    }

    if (blankPageBetween && index < documents.length - 1) {
      const lastPage = copiedPages.at(-1);
      const size = lastPage ? lastPage.getSize() : { width: 595.28, height: 841.89 };
      merged.addPage([size.width, size.height]);
    }
  }

  if (merged.getPageCount() === 0) {
    throw new HttpError(400, 'The selection produced an empty PDF.');
  }

  if (title) {
    merged.setTitle(title);
  }
  merged.setAuthor('PDF Merger');
  merged.setCreator('PDF Merger');
  merged.setProducer('PDF Merger');
  merged.setCreationDate(new Date());
  merged.setModificationDate(new Date());

  return {
    bytes: await merged.save(),
    pageCount: merged.getPageCount(),
    documentCount: documents.length,
  };
}
