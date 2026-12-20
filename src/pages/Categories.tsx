import { useState, type FormEvent } from 'react';
import { Icon } from '../components/Icon';
import { Field, Loading, Modal } from '../components/ui';
import { db } from '../database';
import { useApp } from '../hooks/useApp';
import { useLive } from '../hooks/useLive';
import { listCategories, removeCategory, saveCategory } from '../services/categoryService';
import { AppError, type FieldErrors } from '../utils/errors';

interface CatForm {
  id?: string;
  code: string;
  from: string;
  to: string;
  fee: string;
  active: boolean;
}

export default function Categories() {
  const { t, settings, updateSettings, toast, errMsg, fmtMoney } = useApp();
  const { data, error } = useLive(async () => {
    const cats = await listCategories();
    const trainees = await db.trainees.getAll();
    return cats.map((c) => ({ ...c, count: trainees.filter((x) => x.categoryId === c.id && x.status === 'active').length }));
  }, []);
  const [edit, setEdit] = useState<CatForm | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [s, setS] = useState({
    academyName: settings.academyName,
    season: settings.season,
    seasonStart: settings.seasonStart,
    seasonEnd: settings.seasonEnd,
    defaultMonthlyFee: String(settings.defaultMonthlyFee),
  });
  const [sErr, setSErr] = useState<FieldErrors>({});
  if (!data) return <Loading error={error} />;

  async function submitCat(e: FormEvent) {
    e.preventDefault();
    if (!edit) return;
    setErrors({});
    try {
      await saveCategory({
        id: edit.id,
        code: edit.code,
        birthYearFrom: Number(edit.from),
        birthYearTo: Number(edit.to),
        monthlyFee: Number(edit.fee),
        active: edit.active,
      });
      toast(t('common.saved'));
      setEdit(null);
    } catch (err) {
      if (err instanceof AppError) setErrors(err.fields);
      toast(errMsg(err), 'warn');
    }
  }

  async function remove(id: string) {
    if (!window.confirm(t('categories.removeConfirm'))) return;
    try {
      await removeCategory(id);
      toast(t('common.saved'));
    } catch (err) {
      toast(errMsg(err), 'warn');
    }
  }

  async function submitSeason(e: FormEvent) {
    e.preventDefault();
    setSErr({});
    try {
      await updateSettings({ ...s, defaultMonthlyFee: Number(s.defaultMonthlyFee) });
      toast(t('common.saved'));
    } catch (err) {
      if (err instanceof AppError) setSErr(err.fields);
      toast(errMsg(err), 'warn');
    }
  }

  const blank: CatForm = { code: '', from: String(new Date().getFullYear() - 10), to: String(new Date().getFullYear() - 9), fee: String(settings.defaultMonthlyFee), active: true };
  return (
    <>
      <div className="page-head">
        <h1>{t('nav.categories')}</h1>
        <button className="btn primary" onClick={() => { setErrors({}); setEdit(blank); }}><Icon name="plus" /> {t('categories.add')}</button>
      </div>

      <div className="list">
        {data.map((c) => (
          <div className="row card" key={c.id}>
            <div className="cat-code">{c.code}</div>
            <div className="grow">
              <b>{c.birthYearFrom} – {c.birthYearTo}</b>
              <small>{fmtMoney(c.monthlyFee)} / {t('common.month')} · {c.count} {t('nav.trainees')}</small>
            </div>
            {!c.active && <span className="badge archived">{t('categories.inactive')}</span>}
            <button className="icon-btn" aria-label={t('common.edit')} onClick={() => { setErrors({}); setEdit({ id: c.id, code: c.code, from: String(c.birthYearFrom), to: String(c.birthYearTo), fee: String(c.monthlyFee), active: c.active }); }}><Icon name="edit" /></button>
            <button className="icon-btn" aria-label={t('common.delete')} onClick={() => remove(c.id)}><Icon name="x" /></button>
          </div>
        ))}
      </div>

      <section className="card">
        <h2>{t('categories.seasonTitle')}</h2>
        <form className="form" onSubmit={submitSeason} noValidate>
          <div className="cols">
            <Field label={t('settings.academyName')} error={sErr.academyName}><input value={s.academyName} onChange={(e) => setS({ ...s, academyName: e.target.value })} /></Field>
            <Field label={t('categories.seasonName')} error={sErr.season}><input dir="ltr" value={s.season} onChange={(e) => setS({ ...s, season: e.target.value })} /></Field>
          </div>
          <div className="cols">
            <Field label={t('categories.seasonStart')} error={sErr.seasonStart}><input type="date" value={s.seasonStart} onChange={(e) => setS({ ...s, seasonStart: e.target.value })} /></Field>
            <Field label={t('categories.seasonEnd')} error={sErr.seasonEnd}><input type="date" value={s.seasonEnd} onChange={(e) => setS({ ...s, seasonEnd: e.target.value })} /></Field>
          </div>
          <Field label={t('categories.defaultFee')} error={sErr.defaultMonthlyFee} hint={t('categories.defaultFeeHint')}><input type="number" min="0" step="any" dir="ltr" value={s.defaultMonthlyFee} onChange={(e) => setS({ ...s, defaultMonthlyFee: e.target.value })} /></Field>
          <div className="actions"><button className="btn primary">{t('common.save')}</button></div>
        </form>
      </section>

      {edit && (
        <Modal title={edit.id ? t('categories.edit') : t('categories.add')} onClose={() => setEdit(null)}>
          <form className="form" onSubmit={submitCat} noValidate>
            <Field label={t('f.code')} error={errors.code}><input dir="ltr" value={edit.code} onChange={(e) => setEdit({ ...edit, code: e.target.value })} placeholder="U15" /></Field>
            <div className="cols">
              <Field label={t('f.yearFrom')} error={errors.birthYearFrom}><input type="number" dir="ltr" value={edit.from} onChange={(e) => setEdit({ ...edit, from: e.target.value })} /></Field>
              <Field label={t('f.yearTo')} error={errors.birthYearTo}><input type="number" dir="ltr" value={edit.to} onChange={(e) => setEdit({ ...edit, to: e.target.value })} /></Field>
            </div>
            <Field label={t('f.monthlyFee')} error={errors.monthlyFee}><input type="number" min="0" step="any" dir="ltr" value={edit.fee} onChange={(e) => setEdit({ ...edit, fee: e.target.value })} /></Field>
            <label className="check"><input type="checkbox" checked={edit.active} onChange={(e) => setEdit({ ...edit, active: e.target.checked })} /> {t('f.active')}</label>
            <div className="actions">
              <button type="button" className="btn ghost" onClick={() => setEdit(null)}>{t('common.cancel')}</button>
              <button className="btn primary">{t('common.save')}</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
