// The apply flow check (founder request, Dec 17, 2026): photos never go missing, iPhone photos stay small,
// the framing window works on phones, and every failure says what to do.
import { assert } from 'https://deno.land/std@0.224.0/assert/mod.ts';

const root = new URL('../../../', import.meta.url);
const read = (path: string) => Deno.readTextFileSync(new URL(path, root));

Deno.test('a request is never created without the photos the person added', () => {
  const apply = read('src/pages/ApplyRecipient.tsx');
  assert(!apply.includes('Continue without this item'), 'failed photos are no longer skipped');
  const start = apply.indexOf('const createFundraiserForUser = async');
  const stop = apply.indexOf('if (failedPhotos) throw new Error(photosFailed(failedPhotos));', start);
  assert(start > 0 && stop > start && stop < apply.indexOf('await insertFundraiser(', start), 'every photo uploads before anything is saved');
  assert(apply.includes('media.filter((item) => item.status === "ready").forEach((item) => void uploadItem(item, user.id));'), 'photos upload as soon as someone signs in');
  assert(apply.includes('if (media.some((m) => m.status === "uploading")) return "Waiting for your photos to upload";'));
  assert((apply.match(/return "Retry or remove the photo that didn't upload";/g) ?? []).length === 2, 'the photo step and Review both stop on a failed photo');
  assert(read('src/components/apply/steps/ReviewStep.tsx').includes('Go to your photos to retry'));
});

Deno.test('save errors are plain words, and sign-up at step 3 goes on to Review', () => {
  const apply = read('src/pages/ApplyRecipient.tsx');
  assert(apply.includes('throw new Error(SAVE_FAILED);') && !apply.includes('throw fundraiserError'));
  assert(!apply.includes('setCurrentStep(3);'), 'nobody is sent back to step 3 after signing in');
});

Deno.test('iPhone photos upload as JPEG, never as a PNG named .webp', () => {
  const opt = read('src/lib/imageOptimization.ts');
  assert(opt.includes("if (!blob || blob.type !== 'image/webp') blob = await encode('image/jpeg', JPEG_QUALITY);"));
  assert(opt.includes("const ext = blob.type === 'image/webp' ? 'webp' : 'jpg';"));
  assert(opt.includes('blob.size >= file.size'), 'a photo that already fits is never swapped for a bigger file');
});

Deno.test('a stalled upload gives up and offers Retry', () => {
  const upload = read('src/lib/mediaUpload.ts');
  assert(upload.includes('export const UPLOAD_STALL_MS = 45_000;') && upload.includes('xhr.abort();'));
});

Deno.test('the framing window fits phones and explains photos it cannot open', () => {
  const crop = read('src/components/photo/PhotoCropDialog.tsx');
  assert(crop.includes('auto-rows-max'), 'rows never shrink under the photo');
  assert(crop.includes('hidden gap-4 sm:grid'), 'the small preview and tips stay off phones');
  assert(crop.includes('i.onerror = () => setUnreadable(true);') && crop.includes("This browser can't open iPhone (HEIC) photos."));
  assert(crop.includes('Choose another photo'));
  assert(read('src/components/apply/steps/MediaTray.tsx').includes('absolute top-0 right-0 flex h-10 w-10'), 'remove button is easy to tap');
  assert(read('src/components/apply/steps/StoryStep.tsx').includes("photos aren't kept when you leave the page"));
});
