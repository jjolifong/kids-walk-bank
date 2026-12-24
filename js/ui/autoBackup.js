// 자동 백업: 저금·출발할 때 부모가 고른 폴더에 요일별로 덮어쓴다. 폴더를 못 쓰는 폰은 일주일에 한 번 내려받는다.
import { h, clock } from './dom.js';
import { decideBackup, afterSave, recordCount, weekdayFileName, isWeekdayFile } from '../core/autoBackup.js';
import { makeBackup, readBackup, backupFileName } from '../core/backup.js';
import { folderSupported, pickFolder, rememberFolder, forgetFolder, loadFolder, canWrite, writeFile, readFiles, loadMeta, saveMeta } from '../device/backupFolder.js';
import { downloadText } from '../device/storage.js';

export function createAutoBackup(ctx) {
  let folder = null; let queue = Promise.resolve();
  const ready = loadFolder().then((d) => { folder = d; });
  const simNow = () => !folderSupported() && ctx.state.settings.simMode && ctx.parentUnlocked;
  // 연습 폴더는 시뮬레이션 중에만 켜진 것으로 본다(진짜 백업으로 착각하지 않게)
  const meta = () => { const m = loadMeta(); return m.sim && !simNow() ? {} : m; };

  async function save(reason) {
    const now = ctx.now(); const { state } = ctx; const m = meta();
    const { action, ask } = decideBackup(m, state, now, reason);
    if (action === 'pause') { if (!m.paused) saveMeta({ ...m, paused: true }); return 'paused'; }
    if (action === 'skip') return 'skip';
    const text = makeBackup(state, now);
    try {
      if (m.mode === 'download') downloadText(backupFileName(now), text);
      else {
        await ready;
        if (!folder) throw new Error('no-folder');
        if (!await canWrite(folder, ask)) { if (!ask) return 'later'; throw new Error('denied'); }   // 묻지 않기로 한 때면 다음 기회에
        await writeFile(folder, weekdayFileName(now), text);
      }
      saveMeta(afterSave(m, state, now)); return 'saved';
    } catch (e) {
      saveMeta({ ...m, fail: e.message === 'denied' ? 'denied' : e.message === 'no-folder' || e.name === 'NotFoundError' ? 'no-folder' : 'error' });
      return 'failed';
    }
  }

  return {
    meta, simNow,
    // 게임을 방해하지 않게 뒤에서 차례로 저장한다. 실패해도 게임은 그대로 간다.
    run(reason) { queue = queue.then(() => save(reason)).catch(() => 'failed'); return queue; },
    needsParent() { const m = meta(); return !!(m.mode && (m.paused || m.fail)); },
    async choose() {
      const sim = simNow(); const dir = await pickFolder({ sim });
      if (!dir) return null;
      await ready; folder = dir; await rememberFolder(dir);
      saveMeta({ mode: 'folder', name: sim ? '연습 폴더 🧪' : dir.name, records: 0, ...(sim ? { sim: true } : {}) });
      return dir;
    },
    useDownload() { saveMeta({ mode: 'download', records: 0 }); },
    async off() { saveMeta({}); folder = null; try { await forgetFolder(); } catch (e) { /* 무시 */ } },
    // 복원했거나 부모가 "이대로 계속"을 고르면 지금 기록을 기준으로 삼는다
    accept() { const m = loadMeta(); if (m.mode) saveMeta({ ...m, paused: false, records: recordCount(ctx.state) }); },
    // 폴더 안의 백업을 최신순으로. 읽을 수 없는 파일은 뺀다.
    async list() {
      await ready; if (!folder || !await canWrite(folder, true)) return [];
      return (await readFiles(folder, isWeekdayFile)).flatMap(({ name, text }) => { try { return [{ name, ...readBackup(text, ctx.state, ctx.now()) }]; } catch (e) { return []; } })
        .sort((a, b) => b.exportedAt - a.exportedAt);
    },
  };
}

const FAIL = { denied: '폴더에 저장하도록 허용되지 않았어요. [지금 백업]을 누르고 허용해 주세요.', 'no-folder': '백업 폴더를 찾지 못했어요. 폴더를 다시 골라 주세요.', error: '저장하지 못했어요. 폰의 저장 공간을 확인해 주세요.' };

// 부모 화면의 자동 백업 칸. confirmRestore(백업, 취소하면 부를 함수): 비교 화면을 띄운다
export function autoBackupCard(ctx, { confirmRestore }) {
  const auto = ctx.autoBackup; const box = h('div', { class: 'card list' });
  const say = (r) => ctx.toast({ saved: '백업했어요', paused: '기록이 줄어서 멈췄어요', skip: '저장할 기록이 아직 없어요', failed: '백업하지 못했어요' }[r]);
  const btn = (label, fn, cls = '') => h('button', { class: cls, onclick: async () => { try { await fn(); } catch (e) { ctx.toast('이 폰에서는 하지 못했어요'); } main(); } }, label);

  async function choose() {
    const dir = await auto.choose(); if (!dir) return;
    const old = await auto.list();
    // 데이터가 지워진 뒤 폴더를 다시 고른 경우: 백업이 더 많으면 덮기 전에 먼저 보여 준다
    if (old.length && recordCount(old[0].state) > recordCount(ctx.state)) { saveMeta({ ...loadMeta(), records: recordCount(old[0].state), paused: true }); return; }
    say(await auto.run('manual'));
  }
  async function showList() {
    const files = await auto.list();
    if (!files.length) { ctx.toast('폴더에 백업이 없어요'); return; }
    box.replaceChildren(h('h3', {}, '📁 폴더의 백업'), h('div', { class: 'dim' }, '되돌릴 날짜를 고르면 지금 기록과 비교해 보여 줘요.'),
      ...files.map((f) => h('button', { onclick: () => confirmRestore(f) }, `${clock(f.exportedAt)} 백업`)), h('button', { class: 'small', onclick: main }, '닫기'));
  }
  function main() {
    const m = auto.meta(); const canFolder = folderSupported() || auto.simNow(); const kids = [h('h3', {}, '🔄 자동 백업')];
    if (!m.mode) {
      kids.push(h('div', { class: 'dim' }, canFolder ? '폴더를 한 번 고르면 저금하거나 출발할 때 알아서 저장해요. 요일마다 파일 하나씩, 최대 7개만 두고 덮어써요.' : '이 폰의 크롬은 폴더 고르기를 할 수 없어요. 대신 일주일에 한 번 다운로드 폴더에 저장해요.'),
        canFolder ? btn('📁 백업 폴더 고르기', choose) : btn('일주일마다 내려받기 켜기', async () => { auto.useDownload(); say(await auto.run('manual')); }));
    } else {
      kids.push(h('div', { class: 'entry' }, h('span', {}, m.mode === 'folder' ? `📁 ${m.name}` : '다운로드 폴더'), h('small', {}, m.at ? `마지막 ${clock(m.at)}` : '아직 저장 안 함')));
      if (m.paused) kids.push(h('div', { class: 'banner' }, '⚠️ 백업보다 지금 기록이 적어서 자동 백업을 멈췄어요. 데이터가 지워졌다면 먼저 복원해 주세요.'));
      else if (m.fail) kids.push(h('div', { class: 'banner' }, `⚠️ ${FAIL[m.fail]}`));
      if (m.paused) kids.push(m.mode === 'folder' && btnList('📂 폴더의 백업에서 복원'), btn('지금 기록이 맞아요. 계속 백업', async () => { auto.accept(); say(await auto.run('manual')); }));
      else kids.push(btn('지금 백업', async () => say(await auto.run('manual'))), m.mode === 'folder' && btnList('📂 폴더의 백업에서 복원'));
      kids.push(h('div', { class: 'row' }, m.mode === 'folder' && btn('폴더 바꾸기', choose, 'small'), btn('자동 백업 끄기', () => auto.off(), 'small')));
    }
    box.replaceChildren(...kids.filter(Boolean));
  }
  const btnList = (label) => h('button', { onclick: () => showList().catch(() => ctx.toast('폴더를 읽지 못했어요')) }, label);
  main();
  return box;
}
