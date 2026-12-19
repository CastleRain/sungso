import { createHash } from 'node:crypto';

export const MUSIC_LIMIT = 4 * 1024 * 1024;
const ROOT = 'wedding_studio/sungso_20270306';
const CHUNK = 380000;
const TRACK_LIMIT = 8;

export function createStudioMusic({ db, ErrorType }) {
  const playlist = db.doc(`${ROOT}/music/playlist`);
  const trackRoot = id => `${ROOT}/music/${id}`;
  const fail = (text, code, status) => { throw new ErrorType(text, code, status); };
  const tracksFrom = doc => doc.data()?.tracks || [];
  return {
    async list() { return tracksFrom(await playlist.get()); },
    async add(bytes, title) {
      title = typeof title === 'string' ? title.trim() : '';
      if (!title || title.length > 80 || /[\x00-\x1f\x7f]/.test(title)) fail('곡 제목을 80자 이내로 입력해 주세요.', 'MUSIC_TITLE', 400);
      if (!Buffer.isBuffer(bytes) || bytes.length < 128 || bytes.length > MUSIC_LIMIT) fail('MP3 파일은 4MB 이하로 넣어 주세요.', 'MUSIC_SIZE', 413);
      const tagSize = bytes.subarray(0, 3).toString() === 'ID3' && bytes.subarray(6, 10).every(n => n < 128)
        ? 10 + bytes.subarray(6, 10).reduce((size, n) => size * 128 + n, 0) + ((bytes[5] & 16) ? 10 : 0) : 0;
      if (bytes[tagSize] !== 255 || (bytes[tagSize + 1] & 0xe0) !== 0xe0 || (bytes[tagSize + 2] & 0xf0) === 0xf0) {
        fail('재생할 수 있는 MP3 파일을 선택해 주세요.', 'MUSIC_TYPE', 415);
      }
      const id = createHash('sha256').update(bytes).digest('hex');
      const track = { id, title, bytes: bytes.length };
      return db.runTransaction(async tx => {
        const tracks = tracksFrom(await tx.get(playlist));
        if (tracks.some(item => item.id === id)) return tracks;
        if (tracks.length >= TRACK_LIMIT) fail('추가곡은 최대 8곡까지 보관할 수 있어요.', 'MUSIC_LIMIT', 409);
        const next = [...tracks, track];
        for (let start = 0; start < bytes.length; start += CHUNK) {
          tx.set(db.doc(`${trackRoot(id)}/chunks/${start / CHUNK}`), { data: bytes.subarray(start, start + CHUNK).toString('base64') });
        }
        tx.set(playlist, { tracks: next });
        return next;
      });
    },
    async audio(id, req, res) {
      const track = tracksFrom(await playlist.get()).find(item => item.id === id);
      if (!track) fail('음원을 찾을 수 없어요.', 'MUSIC_NOT_FOUND', 404);
      const range = req.headers.range;
      const match = /^bytes=(\d*)-(\d*)$/.exec(range || '');
      const start = range ? (match?.[1] ? Number(match[1]) : match?.[2] ? Math.max(0, track.bytes - Number(match[2])) : NaN) : 0;
      const end = range && match?.[1] && match?.[2] ? Math.min(Number(match[2]), track.bytes - 1) : track.bytes - 1;
      if (!Number.isSafeInteger(start) || start > end) { res.setHeader('Content-Range', `bytes */${track.bytes}`);return res.status(416).end(); }
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Content-Length', end - start + 1);
      if (range) res.setHeader('Content-Range', `bytes ${start}-${end}/${track.bytes}`);
      if (req.method === 'HEAD') return res.status(range ? 206 : 200).end();
      const first = Math.floor(start / CHUNK), last = Math.floor(end / CHUNK);
      const chunks = await Promise.all(Array.from({ length: last - first + 1 }, (_, index) => db.doc(`${trackRoot(id)}/chunks/${first + index}`).get()));
      if (chunks.some(chunk => !chunk.exists)) throw Error('MISSING_MUSIC_CHUNK');
      const data = Buffer.concat(chunks.map(chunk => Buffer.from(chunk.data().data, 'base64')));
      return res.status(range ? 206 : 200).end(data.subarray(start - first * CHUNK, end - first * CHUNK + 1));
    },
  };
}
