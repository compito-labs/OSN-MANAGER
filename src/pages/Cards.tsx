import { useEffect, useState } from 'react';
import { Icon } from '../components/Icon';
import { Avatar, Empty, Loading } from '../components/ui';
import type { CardInput } from '../features/cards/cardCanvas';
import { useApp } from '../hooks/useApp';
import { useLive } from '../hooks/useLive';
import { listCategories } from '../services/categoryService';
import { listTrainees } from '../services/traineeService';
import type { Trainee } from '../types';
import { todayISO } from '../utils/dates';

export default function Cards() {
  const { t, lang, settings, toast, errMsg } = useApp();
  const { data, error } = useLive(
    async () => ({ trainees: (await listTrainees()).filter((x) => x.status === 'active'), cats: await listCategories() }),
    [],
  );
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [cat, setCat] = useState('');
  const [previewId, setPreviewId] = useState('');
  const [preview, setPreview] = useState('');
  const [busy, setBusy] = useState(false);

  const build = (x: Trainee): CardInput => ({
    trainee: x,
    categoryCode: data?.cats.find((c) => c.id === x.categoryId)?.code ?? '',
    academy: settings.academyName,
    issueDate: todayISO(),
    expiryDate: settings.seasonEnd,
    lang,
    t,
  });

  useEffect(() => {
    const x = data?.trainees.find((y) => y.id === previewId);
    if (!x) {
      setPreview('');
      return;
    }
    let alive = true;
    import('../features/cards/cardPdf')
      .then((m) => m.cardDataUrl(build(x)))
      .then((u) => alive && setPreview(u))
      .catch((e) => toast(errMsg(e), 'warn'));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewId, data, lang, settings.seasonEnd, settings.academyName]);

  if (!data) return <Loading error={error} />;
  const list = data.trainees.filter((x) => !cat || x.categoryId === cat);
  const allSelected = list.length > 0 && list.every((x) => sel.has(x.id));

  function toggle(id: string) {
    setSel((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }
  function toggleAll() {
    setSel((s) => {
      const n = new Set(s);
      list.forEach((x) => (allSelected ? n.delete(x.id) : n.add(x.id)));
      return n;
    });
  }
  async function download(items: Trainee[], name: string) {
    setBusy(true);
    try {
      const m = await import('../features/cards/cardPdf');
      await m.downloadCards(items.map(build), name);
      toast(t('cards.done'));
    } catch (e) {
      toast(errMsg(e), 'warn');
    } finally {
      setBusy(false);
    }
  }
  const chosen = data.trainees.filter((x) => sel.has(x.id));

  return (
    <>
      <h1>{t('nav.cards')}</h1>
      <div className="filters card">
        <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label={t('f.category')}>
          <option value="">{t('common.all')} — {t('f.category')}</option>
          {data.cats.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}
        </select>
        <label className="check"><input type="checkbox" checked={allSelected} onChange={toggleAll} /> {t('cards.selectAll')}</label>
        <button className="btn primary" disabled={busy || chosen.length === 0} onClick={() => download(chosen, `osn-cards-${todayISO()}.pdf`)}>
          <Icon name="download" /> {t('cards.bulk')} ({chosen.length})
        </button>
      </div>

      {preview && (
        <div className="card preview">
          <img src={preview} alt={t('cards.preview')} />
          <button className="btn ghost" onClick={() => setPreviewId('')}>{t('common.close')}</button>
        </div>
      )}

      {list.length === 0 && <Empty text={t('common.noData')} />}
      <div className="list">
        {list.map((x) => (
          <div className="row card" key={x.id}>
            <input type="checkbox" checked={sel.has(x.id)} onChange={() => toggle(x.id)} aria-label={x.fullName} />
            <Avatar name={x.fullName} src={x.photo} size={40} />
            <div className="grow"><b>{x.fullName}</b><small dir="ltr">{x.regNumber}</small></div>
            <button className="icon-btn" aria-label={t('cards.preview')} title={t('cards.preview')} onClick={() => setPreviewId(x.id)}><Icon name="id" /></button>
            <button className="icon-btn" aria-label={t('cards.download')} title={t('cards.download')} disabled={busy} onClick={() => download([x], `osn-card-${x.regNumber}.pdf`)}><Icon name="download" /></button>
          </div>
        ))}
      </div>
    </>
  );
}
