import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Icon } from '../components/Icon';
import { Avatar, Empty, Field, Loading, Modal } from '../components/ui';
import { useApp } from '../hooks/useApp';
import { useLive } from '../hooks/useLive';
import { categoryForBirthYear, listCategories } from '../services/categoryService';
import { createTrainee, listTrainees, setTraineeStatus, updateTrainee, type TraineeInput } from '../services/traineeService';
import type { Category, Gender, Trainee } from '../types';
import { birthYear, formatDate, isISODate, todayISO } from '../utils/dates';
import { AppError, type FieldErrors } from '../utils/errors';
import { resizeImage } from '../utils/image';

export default function Trainees() {
  const { t, lang, toast, errMsg } = useApp();
  const { data, error } = useLive(async () => ({ trainees: await listTrainees(), cats: await listCategories() }), []);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [status, setStatus] = useState('active');
  const [editing, setEditing] = useState<Trainee | 'new' | null>(null);
  if (!data) return <Loading error={error} />;
  const { trainees, cats } = data;
  const code = (id: string) => cats.find((c) => c.id === id)?.code ?? '—';
  const needle = q.trim().toLowerCase();
  const list = trainees.filter(
    (x) =>
      (!status || x.status === status) &&
      (!cat || x.categoryId === cat) &&
      (!needle || x.fullName.toLowerCase().includes(needle) || x.regNumber.toLowerCase().includes(needle) || x.parentPhone.includes(needle)),
  );

  async function toggle(x: Trainee) {
    const archiving = x.status === 'active';
    if (archiving && !window.confirm(t('trainees.archiveConfirm'))) return;
    try {
      await setTraineeStatus(x.id, archiving ? 'archived' : 'active');
      toast(t(archiving ? 'trainees.archived' : 'trainees.restored'));
    } catch (e) {
      toast(errMsg(e), 'warn');
    }
  }

  return (
    <>
      <div className="page-head">
        <h1>{t('nav.trainees')} <small className="muted">({list.length})</small></h1>
        <button className="btn primary" onClick={() => setEditing('new')}><Icon name="plus" /> {t('trainees.add')}</button>
      </div>
      <div className="filters card">
        <div className="search"><Icon name="search" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('trainees.searchPh')} aria-label={t('common.search')} /></div>
        <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label={t('f.category')}>
          <option value="">{t('common.all')} — {t('f.category')}</option>
          {cats.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label={t('f.status')}>
          <option value="">{t('common.all')} — {t('f.status')}</option>
          <option value="active">{t('status.active')}</option>
          <option value="archived">{t('status.archived')}</option>
        </select>
      </div>

      {list.length === 0 && <Empty text={t('trainees.noResults')} />}
      <div className="list">
        {list.map((x) => (
          <div className="row card" key={x.id}>
            <Avatar name={x.fullName} src={x.photo} />
            <div className="grow">
              <b>{x.fullName}</b>
              <small>{x.regNumber} · {code(x.categoryId)} · {formatDate(x.birthDate, lang)}</small>
            </div>
            <span className={`badge ${x.status}`}>{t(`status.${x.status}`)}</span>
            <button className="icon-btn" onClick={() => setEditing(x)} aria-label={t('common.edit')} title={t('common.edit')}><Icon name="edit" /></button>
            <button className="icon-btn" onClick={() => toggle(x)} aria-label={x.status === 'active' ? t('common.archive') : t('common.restore')} title={x.status === 'active' ? t('common.archive') : t('common.restore')}>
              <Icon name={x.status === 'active' ? 'archive' : 'refresh'} />
            </button>
          </div>
        ))}
      </div>

      {editing && <TraineeForm initial={editing === 'new' ? null : editing} cats={cats} onClose={() => setEditing(null)} />}
    </>
  );
}

function TraineeForm({ initial, cats, onClose }: { initial: Trainee | null; cats: Category[]; onClose: () => void }) {
  const { t, toast, errMsg } = useApp();
  const [f, setF] = useState<TraineeInput>(() =>
    initial
      ? {
          fullName: initial.fullName, birthDate: initial.birthDate, gender: initial.gender, parentName: initial.parentName,
          parentPhone: initial.parentPhone, phone: initial.phone, categoryId: initial.categoryId, joinDate: initial.joinDate, photo: initial.photo,
        }
      : { fullName: '', birthDate: '', gender: 'male', parentName: '', parentPhone: '', phone: '', categoryId: '', joinDate: todayISO() },
  );
  const [fee, setFee] = useState(initial?.monthlyFee !== undefined ? String(initial.monthlyFee) : '');
  const [catTouched, setCatTouched] = useState(!!initial);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof TraineeInput>(k: K, v: TraineeInput[K]) => setF((p) => ({ ...p, [k]: v }));

  function onBirth(v: string) {
    setF((p) => {
      const next = { ...p, birthDate: v };
      if (!catTouched && isISODate(v)) {
        const c = categoryForBirthYear(cats, birthYear(v));
        if (c) next.categoryId = c.id;
      }
      return next;
    });
  }

  async function onPhoto(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      set('photo', await resizeImage(file));
    } catch (err) {
      toast(errMsg(err), 'warn');
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    try {
      const input: TraineeInput = { ...f, monthlyFee: fee.trim() === '' ? undefined : Number(fee) };
      if (initial) await updateTrainee(initial.id, input);
      else await createTrainee(input);
      toast(t('trainees.saved'));
      onClose();
    } catch (err) {
      if (err instanceof AppError) setErrors(err.fields);
      toast(errMsg(err), 'warn');
    } finally {
      setBusy(false);
    }
  }

  const suggested = isISODate(f.birthDate) ? categoryForBirthYear(cats, birthYear(f.birthDate)) : undefined;
  return (
    <Modal title={initial ? t('trainees.edit') : t('trainees.add')} onClose={onClose} wide>
      <form onSubmit={submit} className="form" noValidate>
        <div className="photo-pick">
          <Avatar name={f.fullName || '?'} src={f.photo} size={84} />
          <div>
            <label className="btn ghost"><Icon name="upload" /> {t('trainees.photoChoose')}<input type="file" accept="image/*" hidden onChange={onPhoto} /></label>
            {f.photo && <button type="button" className="btn ghost" onClick={() => set('photo', undefined)}>{t('trainees.photoRemove')}</button>}
          </div>
        </div>
        {initial && <Field label={t('f.regNumber')}><input value={initial.regNumber} readOnly dir="ltr" /></Field>}
        <Field label={t('f.fullName')} error={errors.fullName}><input value={f.fullName} onChange={(e) => set('fullName', e.target.value)} autoComplete="off" /></Field>
        <div className="cols">
          <Field label={t('f.birthDate')} error={errors.birthDate}><input type="date" value={f.birthDate} onChange={(e) => onBirth(e.target.value)} /></Field>
          <Field label={t('f.gender')} error={errors.gender}>
            <select value={f.gender} onChange={(e) => set('gender', e.target.value as Gender)}>
              <option value="male">{t('gender.male')}</option>
              <option value="female">{t('gender.female')}</option>
            </select>
          </Field>
        </div>
        <div className="cols">
          <Field label={t('f.category')} error={errors.categoryId} hint={suggested ? `${t('trainees.suggested')}: ${suggested.code}` : f.birthDate ? t('trainees.noCategoryMatch') : undefined}>
            <select value={f.categoryId} onChange={(e) => { setCatTouched(true); set('categoryId', e.target.value); }}>
              <option value="">—</option>
              {cats.filter((c) => c.active || c.id === f.categoryId).map((c) => <option key={c.id} value={c.id}>{c.code} ({c.birthYearFrom}–{c.birthYearTo})</option>)}
            </select>
          </Field>
          <Field label={t('f.joinDate')} error={errors.joinDate}><input type="date" value={f.joinDate} onChange={(e) => set('joinDate', e.target.value)} /></Field>
        </div>
        <Field label={t('f.parentName')} error={errors.parentName}><input value={f.parentName} onChange={(e) => set('parentName', e.target.value)} /></Field>
        <div className="cols">
          <Field label={t('f.parentPhone')} error={errors.parentPhone}><input type="tel" dir="ltr" value={f.parentPhone} onChange={(e) => set('parentPhone', e.target.value)} /></Field>
          <Field label={t('f.phone')} error={errors.phone}><input type="tel" dir="ltr" value={f.phone} onChange={(e) => set('phone', e.target.value)} /></Field>
        </div>
        <Field label={t('f.monthlyFee')} error={errors.monthlyFee} hint={t('trainees.feeHint')}><input type="number" min="0" step="any" dir="ltr" value={fee} onChange={(e) => setFee(e.target.value)} /></Field>
        <div className="actions">
          <button type="button" className="btn ghost" onClick={onClose}>{t('common.cancel')}</button>
          <button className="btn primary" disabled={busy}>{t('common.save')}</button>
        </div>
      </form>
    </Modal>
  );
}
