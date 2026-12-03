import crypto from 'node:crypto';
import multer from 'multer';
import { MAX_FILE_SIZE, SUPPORTED_EXTENSIONS, UPLOADS_DIR } from '../config.js';
import { baseName, extensionOf } from './filenames.js';
import { HttpError } from './errors.js';

const storage = multer.diskStorage({
  destination: (_request, _file, callback) => {
    callback(null, UPLOADS_DIR);
  },
  filename: (_request, file, callback) => {
    callback(null, `${crypto.randomUUID()}${extensionOf(file.originalname)}`);
  },
});

export const uploadSingleFile = multer({
  storage,
  limits: {
    files: 1,
    fileSize: MAX_FILE_SIZE,
  },
  fileFilter: (_request, file, callback) => {
    const extension = extensionOf(file.originalname);
    if (!SUPPORTED_EXTENSIONS.includes(extension)) {
      callback(
        new HttpError(
          415,
          `"${baseName(file.originalname)}" is not supported. Upload a PDF, DOCX or DOC file.`
        )
      );
      return;
    }
    callback(null, true);
  },
}).single('file');
