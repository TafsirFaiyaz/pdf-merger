import 'dotenv/config';
import app, { ensureDirectories } from './app.js';
import {
  CLEANUP_INTERVAL_MS,
  CONVERTED_DIR,
  HOST,
  PORT,
  UPLOADS_DIR,
  UPLOAD_TTL_MS,
} from './config.js';
import { sweepDirectory } from './lib/cleanup.js';
import { purgeExpired } from './lib/store.js';
import { getWordConversionInfo } from './lib/wordConverter.js';

await ensureDirectories();

const [staleUploads, staleConversions] = await Promise.all([
  sweepDirectory(UPLOADS_DIR, UPLOAD_TTL_MS),
  sweepDirectory(CONVERTED_DIR, UPLOAD_TTL_MS),
]);
if (staleUploads + staleConversions > 0) {
  console.log(`Cleaned up ${staleUploads + staleConversions} stale file(s).`);
}

const isDesktop = process.env.PDF_MERGER_DESKTOP === '1';
const server = app.listen(PORT, HOST, () => {
  const conversion = getWordConversionInfo();
  const displayHost = HOST === '0.0.0.0' ? 'localhost' : HOST;
  if (isDesktop) {
    console.log(`[desktop] PDF Merger server listening on http://${displayHost}:${PORT} (${conversion.available ? conversion.label : 'unavailable'})`);
  } else {
    console.log('');
    console.log('  PDF Merger is running');
    console.log(`  Local:      http://${displayHost}:${PORT}`);
    console.log(`  Word engine: ${conversion.available ? conversion.label : 'unavailable'}`);
    console.log('  Press Ctrl+C to stop');
    console.log('');
  }
});

const cleanupTimer = setInterval(async () => {
  const removedFromIndex = await purgeExpired(UPLOAD_TTL_MS);
  const removedFromDisk = await sweepDirectory(UPLOADS_DIR, UPLOAD_TTL_MS);
  const removedConversions = await sweepDirectory(CONVERTED_DIR, UPLOAD_TTL_MS);
  const total = removedFromIndex + removedFromDisk + removedConversions;
  if (total > 0) {
    console.log(`Cleaned up ${total} expired document(s).`);
  }
}, CLEANUP_INTERVAL_MS);
cleanupTimer.unref();

let shuttingDown = false;

function shutdown(signal) {
  if (shuttingDown) {
    return;
  }
  shuttingDown = true;
  console.log(`\n${signal} received. Shutting down...`);
  clearInterval(cleanupTimer);

  server.close(() => {
    process.exit(0);
  });

  setTimeout(() => process.exit(1), 5_000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
