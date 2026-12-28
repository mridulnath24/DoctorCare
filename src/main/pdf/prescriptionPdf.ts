import fs from 'node:fs';
import path from 'node:path';
import { app, BrowserWindow, dialog } from 'electron';
import type { PrescriptionPdfResult, PrescriptionRecord } from '../../shared/types';
import { getBanglaFontCssStack } from '../../shared/fonts';
import { computeTotalQuantity, formatTotalQuantityLabel } from '../../shared/utils/quantity';

function escapeHtml(value: string | null | undefined): string {
  if (!value) return '';
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function loadFontDataUri(filename: string): string | null {
  const candidates = [
    typeof process.resourcesPath === 'string'
      ? path.join(process.resourcesPath, 'fonts', filename)
      : '',
    path.join(process.cwd(), 'public', 'fonts', filename),
    path.join(__dirname, '../../../public/fonts', filename),
    path.join(__dirname, '../../../dist/fonts', filename),
    path.join(__dirname, '../../../../public/fonts', filename),
    path.join('/usr/share/fonts/truetype/noto', filename),
  ].filter(Boolean);
  for (const filePath of candidates) {
    try {
      if (fs.existsSync(filePath)) {
        const b64 = fs.readFileSync(filePath).toString('base64');
        return `data:font/ttf;base64,${b64}`;
      }
    } catch {
      // continue trying next candidate
    }
  }
  return null;
}

let cachedFontCss: string | null = null;

function getEmbeddedBengaliFontCss(): string {
  if (cachedFontCss !== null) return cachedFontCss;
  const parts: string[] = [];
  const defs: Array<{ family: string; weight: string; file: string }> = [
    { family: 'Noto Sans Bengali', weight: '400', file: 'NotoSansBengali-Regular.ttf' },
    { family: 'Noto Sans Bengali', weight: '700', file: 'NotoSansBengali-Bold.ttf' },
    { family: 'Hind Siliguri', weight: '400', file: 'HindSiliguri-Regular.ttf' },
    { family: 'Hind Siliguri', weight: '700', file: 'HindSiliguri-Bold.ttf' },
    { family: 'Noto Serif Bengali', weight: '100 900', file: 'NotoSerifBengali-Regular.ttf' },
  ];
  for (const d of defs) {
    const uri = loadFontDataUri(d.file);
    if (uri) {
      parts.push(`@font-face {
  font-family: '${d.family}';
  font-style: normal;
  font-weight: ${d.weight};
  src: url('${uri}') format('truetype');
}`);
    }
  }
  cachedFontCss = parts.join('\n');
  return cachedFontCss;
}

function formatDosagePrefix(dosageForm: string | null | undefined): string {
  if (!dosageForm) return '';
  const f = dosageForm.trim().toLowerCase();
  if (f.includes('capsule')) return 'Cap.';
  if (f.includes('chewable') || f.includes('tablet')) return 'Tab.';
  if (f.includes('syrup')) return 'Syr.';
  if (f.includes('suspension')) return 'Susp.';
  if (f.includes('injection')) return 'Inj.';
  if (f.includes('drop')) return 'Drops';
  if (f.includes('ointment')) return 'Oint.';
  if (f.includes('cream')) return 'Cream';
  if (f.includes('gel')) return 'Gel';
  if (f.includes('inhaler')) return 'Inh.';
  if (f.includes('suppository')) return 'Supp.';
  if (f.includes('ophthalmic') || f.includes('eye')) return 'Eye Drop';
  return dosageForm.trim();
}

function splitLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/^[\s•\-*]+/, '').trim())
    .filter(Boolean);
}

function capitalize(value: string): string {
  if (!value) return value;
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function buildScheduleParts(
  dosage: string | null | undefined,
  frequency: string | null | undefined,
  timing: string | null | undefined,
  duration: string | null | undefined,
  route: string | null | undefined
): string[] {
  const cleanDosage = dosage?.trim() ?? '';
  const cleanFreq = frequency?.trim() ?? '';
  const skipDosage =
    Boolean(cleanFreq) &&
    (cleanFreq.includes('+') || cleanFreq.toLowerCase() === cleanDosage.toLowerCase());

  const parts: string[] = [];
  if (cleanDosage && !skipDosage) parts.push(cleanDosage);
  if (cleanFreq) parts.push(cleanFreq);
  if (timing?.trim()) parts.push(timing.trim());
  if (duration?.trim()) parts.push(duration.trim());
  if (route?.trim() && route.trim().toLowerCase() !== 'oral') {
    parts.push(route.trim());
  }
  return parts;
}

const LABELS = {
  en: {
    ref: 'Rx No',
    date: 'Date',
    patient: 'Name',
    patientId: 'ID',
    age: 'Age',
    gender: 'Sex',
    phone: 'Phone',
    weight: 'Weight',
    bp: 'BP',
    allergies: 'Allergies',
    diagnosis: 'Diagnosis',
    clinicalNotes: 'Clinical Notes',
    investigations: 'Investigation',
    advice: 'Advice',
    followUp: 'Follow-up',
    signature: 'Signature',
    bmdc: 'BMDC Reg No',
    customBadge: 'Custom',
    qty: 'Qty',
    chamberBadge: 'Chamber:',
    visitingHours: 'Visiting Hours',
    mobile: 'Mobile',
    bloodGroup: 'Blood Group',
    address: 'Address',
    chiefComplaints: 'Chief Complaints (C/C)',
    history: 'History / D/H',
    vitals: 'Clinical Findings',
    pulse: 'Pulse',
    temp: 'Temp',
    spo2: 'SpO₂',
    warningHeading: 'Go to the nearest hospital immediately if any of these occur:',
  },
  bn: {
    ref: 'প্রেসক্রিপশন নং',
    date: 'তারিখ',
    patient: 'নাম',
    patientId: 'আইডি',
    age: 'বয়স',
    gender: 'লিঙ্গ',
    phone: 'মোবাইল',
    weight: 'ওজন',
    bp: 'রক্তচাপ',
    allergies: 'অ্যালার্জি',
    diagnosis: 'রোগ নির্ণয়',
    clinicalNotes: 'ক্লিনিক্যাল নোট',
    investigations: 'পরীক্ষা-নিরীক্ষা',
    advice: 'পরামর্শ',
    followUp: 'পরবর্তী সাক্ষাৎ',
    signature: 'স্বাক্ষর',
    bmdc: 'BMDC Reg No',
    customBadge: 'কাস্টম',
    qty: 'পরিমাণ',
    chamberBadge: 'চেম্বার:',
    visitingHours: 'সাক্ষাতের সময়',
    mobile: 'মোবাঃ',
    bloodGroup: 'রক্তের গ্রুপ',
    address: 'ঠিকানা',
    chiefComplaints: 'মূল সমস্যা (C/C)',
    history: 'পূর্বের ইতিহাস / D/H',
    vitals: 'ক্লিনিক্যাল ফাইন্ডিং',
    pulse: 'পালস',
    temp: 'তাপমাত্রা',
    spo2: 'SpO₂',
    warningHeading: 'এই লক্ষণগুলোর কোনোটি দেখা দিলে দেরি না করে নিকটস্থ হাসপাতালে যান:',
  },
};

export function renderPrescriptionHtml(
  rx: PrescriptionRecord,
  options?: { embedFonts?: boolean }
): string {
  const L = LABELS[rx.language] ?? LABELS.en;
  const doc = rx.doctorSnapshot;
  const chm = rx.chamberSnapshot;
  const pat = rx.patientSnapshot;
  const fontCss = options?.embedFonts !== false ? getEmbeddedBengaliFontCss() : '';

  const formattedDate = (rx.prescriptionDate || rx.createdAt).slice(0, 10);

  const chamberName =
    rx.language === 'bn' && chm?.banglaChamberName
      ? chm.banglaChamberName
      : chm?.chamberName || chm?.banglaChamberName || '';
  const chamberAddress =
    rx.language === 'bn' && chm?.banglaAddress
      ? chm.banglaAddress
      : chm?.address || chm?.banglaAddress || '';

  const diagnosisLines = rx.diagnosis ? splitLines(rx.diagnosis) : [];
  const investigationLines = rx.investigations ? splitLines(rx.investigations) : [];
  const adviceLines = rx.advice ? splitLines(rx.advice) : [];
  const ccLines = pat?.chiefComplaints ? splitLines(pat.chiefComplaints) : [];
  const historyLines = pat?.history ? splitLines(pat.history) : [];
  const findingLines = pat?.clinicalFindings ? splitLines(pat.clinicalFindings) : [];
  const warningLines = doc?.warningSigns ? splitLines(doc.warningSigns) : [];
  const vitalItems: string[] = [];
  if (pat?.bloodPressure) vitalItems.push(`${L.bp}: ${pat.bloodPressure}`);
  if (pat?.pulse) vitalItems.push(`${L.pulse}: ${pat.pulse} bpm`);
  if (pat?.temperatureF) vitalItems.push(`${L.temp}: ${pat.temperatureF}°F`);
  if (pat?.oxygenSaturation) vitalItems.push(`${L.spo2}: ${pat.oxygenSaturation}%`);
  if (pat?.weightKg) vitalItems.push(`${L.weight}: ${pat.weightKg} kg`);
  vitalItems.push(...findingLines);
  const hasChamberFooter = Boolean(
    chamberName || chamberAddress || chm?.phone || chm?.visitingHours || chm?.prescriptionFooter
  );

  const safeImg = (src: string | null | undefined, cls: string) =>
    src && (src.startsWith('data:image/') || src.startsWith('file://'))
      ? `<img src="${escapeHtml(src)}" class="${cls}" alt="" />`
      : '';

  const centerLogoHtml =
    chm?.showChamberLogo !== false && chm?.logoPath
      ? safeImg(chm.logoPath, 'center-logo')
      : doc?.showDoctorPhoto !== false && doc?.profilePhoto
        ? safeImg(doc.profilePhoto, 'center-photo')
        : `<div class="center-emblem">℞</div>`;

  const itemsHtml = rx.items
    .map((item, index) => {
      const prefix = formatDosagePrefix(item.dosageForm);
      const displayName =
        rx.language === 'bn' && item.banglaBrandName
          ? `${escapeHtml(item.banglaBrandName)} <span class="muted">(${escapeHtml(item.medicineName)})</span>`
          : escapeHtml(item.medicineName);
      const scheduleParts = buildScheduleParts(
        item.dosage,
        item.frequency,
        item.timing,
        item.duration,
        item.route
      );
      const totalQtyLabel = formatTotalQuantityLabel(
        computeTotalQuantity(item.frequency, item.duration, item.quantity),
        rx.language
      );

      return `<div class="med-item">
        <div class="med-header">
          <div class="med-line">
            <span class="med-num">${index + 1}.</span>
            ${prefix ? `<span class="med-prefix">${escapeHtml(prefix)}</span>` : ''}
            <span class="med-brand">${displayName}</span>
            ${item.strength ? `<span class="med-strength">${escapeHtml(item.strength)}</span>` : ''}
            ${item.genericName ? `<span class="med-generic">(${escapeHtml(item.genericName)})</span>` : ''}
          </div>
        </div>
        ${scheduleParts.length > 0 || totalQtyLabel ? `<div class="med-schedule">${scheduleParts.map((p) => `<span>${escapeHtml(p)}</span>`).join('')}${totalQtyLabel ? `<span class="total-qty">${escapeHtml(totalQtyLabel)}</span>` : ''}</div>` : ''}
        ${item.instructions ? `<div class="med-instr">${escapeHtml(item.instructions)}</div>` : ''}
      </div>`;
    })
    .join('\n');

  const renderBulletSection = (title: string, lines: string[]) =>
    `<div class="left-section">
      <div class="left-title">${escapeHtml(title)}</div>
      <ul class="bullet-list">${lines.map((l) => `<li>${escapeHtml(l)}</li>`).join('')}</ul>
    </div>`;

  return `<!doctype html>
<html lang="${rx.language}">
<head>
<meta charset="UTF-8" />
<title>${escapeHtml(rx.prescriptionCode)}</title>
<style>
${fontCss}
@page {
  size: A4;
  margin: 0;
}
* { box-sizing: border-box; }
html, body {
  margin: 0;
  padding: 0;
  color: #0f172a;
  font-family: ${getBanglaFontCssStack(doc?.banglaFont)};
  font-size: 12px;
  line-height: 1.45;
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}
.page {
  display: flex;
  flex-direction: column;
  width: 210mm;
  min-height: 297mm;
  background: #ffffff;
}
.rx-header {
  display: table;
  width: 100%;
  background: #f1f5f9;
  border-bottom: 2px solid #1e293b;
  padding: 14px 18px;
}
.hdr-left, .hdr-center, .hdr-right {
  display: table-cell;
  vertical-align: middle;
}
.hdr-left { width: 41%; text-align: left; padding-right: 10px; }
.hdr-center { width: 18%; text-align: center; }
.hdr-right { width: 41%; text-align: right; padding-left: 10px; }
.doc-name { font-size: 16.5px; font-weight: 700; color: #0f172a; line-height: 1.25; }
.doc-meta { font-size: 10px; color: #334155; line-height: 1.38; margin-top: 1px; }
.doc-specialty { font-size: 10px; font-weight: 700; color: #7f1d1d; line-height: 1.38; margin-top: 1px; }
.doc-bmdc { font-size: 10px; font-weight: 700; color: #0f172a; margin-top: 2px; }
.center-logo { max-height: 82px; max-width: 82px; object-fit: contain; }
.center-photo { width: 56px; height: 56px; border-radius: 50%; object-fit: cover; border: 1px solid #94a3b8; }
.center-emblem {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  border: 2px solid #475569;
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 20px;
  font-weight: 700;
  color: #334155;
}
.patient-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 16px;
  padding: 7px 18px;
  border-bottom: 2px solid #1e293b;
  font-size: 11.5px;
  color: #0f172a;
}
.patient-right { display: flex; flex-wrap: wrap; gap: 4px 16px; }
.allergy-banner {
  margin: 8px 18px 0 18px;
  background: #fff1f2;
  border: 1px solid #fda4af;
  color: #9f1239;
  padding: 4px 10px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 700;
}
.rx-body {
  display: table;
  width: 100%;
  flex: 1;
  border-collapse: collapse;
}
.col-left {
  display: table-cell;
  width: 30%;
  vertical-align: top;
  padding: 12px 12px 12px 18px;
  border-right: 1px solid #1e293b;
}
.col-right {
  display: table-cell;
  width: 70%;
  vertical-align: top;
  padding: 12px 18px 12px 16px;
}
.meta-ids { font-size: 9.5px; color: #64748b; margin-bottom: 12px; line-height: 1.5; }
.meta-ids strong { color: #334155; }
.left-section { margin-bottom: 14px; break-inside: avoid; }
.left-title {
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  color: #0f172a;
  text-decoration: underline;
  text-decoration-color: #cbd5e1;
  text-underline-offset: 2px;
  margin-bottom: 4px;
}
.bullet-list { margin: 0; padding-left: 15px; font-size: 11px; color: #1e293b; line-height: 1.5; }
.bullet-list li { margin-bottom: 2px; }
.vitals { font-size: 11px; color: #1e293b; margin-bottom: 12px; line-height: 1.5; }
.section-body { font-size: 11px; white-space: pre-wrap; color: #1e293b; line-height: 1.45; }
.rx-symbol {
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 27px;
  font-weight: 700;
  color: #0f172a;
  margin: 0 0 8px 0;
  line-height: 1;
}
.med-item { padding: 8px 0; border-bottom: 1px dashed #e2e8f0; break-inside: avoid; }
.med-header { display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; }
.med-line { font-size: 12.5px; color: #0f172a; line-height: 1.4; }
.med-num { font-weight: 600; margin-right: 4px; }
.med-prefix { font-weight: 600; margin-right: 3px; }
.med-brand { font-weight: 700; }
.med-strength { margin-left: 4px; font-weight: 500; }
.med-generic { margin-left: 4px; font-weight: 400; font-size: 11px; color: #475569; }
.med-qty { font-size: 10px; font-weight: 500; color: #475569; white-space: nowrap; }
.med-schedule {
  margin-left: 18px;
  margin-top: 3px;
  display: flex;
  flex-wrap: wrap;
  gap: 2px 24px;
  font-size: 11.5px;
  color: #1e293b;
}
.total-qty { font-weight: 700; color: #0f172a; }
.warning-box { margin-top: 10px; padding: 7px 10px; border: 1px solid #fda4af; background: #fff1f2; border-radius: 5px; color: #881337; font-size: 10.5px; break-inside: avoid; }
.warning-title { font-weight: 700; margin-bottom: 3px; }
.warning-list { margin: 0; padding-left: 15px; line-height: 1.45; }
.med-instr { margin-left: 18px; font-size: 10.5px; color: #334155; margin-top: 2px; }
.muted { color: #64748b; font-weight: 400; font-size: 11px; }
.custom-pill {
  display: inline-block;
  margin-left: 5px;
  padding: 0 4px;
  font-size: 8.5px;
  font-weight: 700;
  border-radius: 3px;
  background: #fef3c7;
  color: #92400e;
  border: 1px solid #fcd34d;
  vertical-align: middle;
}
.right-bottom {
  margin-top: 26px;
  padding-top: 8px;
  break-inside: avoid;
}
.advice-title { font-size: 11px; font-weight: 700; color: #0f172a; margin-bottom: 3px; }
.advice-list { margin: 0; padding: 0; list-style: none; font-size: 11px; color: #1e293b; line-height: 1.5; }
.followup-line { margin-top: 10px; font-size: 11px; color: #0f172a; }
.sig-wrap { display: flex; justify-content: flex-end; margin-top: 24px; }
.signature-box { text-align: center; min-width: 155px; }
.sig-img { display: block; margin: 0 auto 3px auto; max-height: 46px; max-width: 155px; object-fit: contain; }
.sig-line { border-top: 1px solid #475569; padding-top: 3px; font-size: 11px; font-weight: 700; color: #0f172a; }
.sig-sub { font-size: 9.5px; color: #475569; }
.chamber-footer {
  position: relative;
  margin-top: auto;
  border-top: 2px solid #1e293b;
  background: #f1f5f9;
  padding: 16px 18px 14px 18px;
  text-align: center;
  break-inside: avoid;
}
.chamber-badge {
  position: absolute;
  top: 0;
  left: 50%;
  transform: translate(-50%, -50%);
  background: #ffffff;
  border: 1px solid #334155;
  border-radius: 999px;
  padding: 2px 14px;
  font-size: 11px;
  font-weight: 700;
  color: #0f172a;
}
.chamber-name { font-size: 16px; font-weight: 700; color: #0f172a; line-height: 1.3; }
.chamber-meta { font-size: 10.5px; color: #334155; margin-top: 2px; }
.chamber-hours { font-size: 11.5px; font-weight: 700; color: #0f172a; margin-top: 3px; }
.chamber-note { font-size: 10px; color: #475569; margin-top: 4px; white-space: pre-wrap; }
</style>
</head>
<body>
<div class="page">
  <header class="rx-header">
    <div class="hdr-left">
      <div class="doc-name">${escapeHtml(doc?.banglaName || doc?.fullName || 'DoctorCare')}</div>
      ${doc?.banglaQualifications || doc?.qualifications ? `<div class="doc-meta">${escapeHtml(doc.banglaQualifications || doc.qualifications)}</div>` : ''}
      ${doc?.banglaSpecialty || doc?.specialty ? `<div class="doc-specialty">${escapeHtml(doc.banglaSpecialty || doc.specialty)}</div>` : ''}
      ${doc?.banglaDesignation || doc?.designation ? `<div class="doc-meta">${escapeHtml(doc.banglaDesignation || doc.designation)}</div>` : ''}
    </div>
    <div class="hdr-center">${centerLogoHtml}</div>
    <div class="hdr-right">
      <div class="doc-name">${escapeHtml(doc?.fullName || doc?.banglaName || 'DoctorCare')}</div>
      ${doc?.qualifications ? `<div class="doc-meta">${escapeHtml(doc.qualifications)}</div>` : ''}
      ${doc?.specialty ? `<div class="doc-specialty">${escapeHtml(doc.specialty)}</div>` : ''}
      ${doc?.designation ? `<div class="doc-meta">${escapeHtml(doc.designation)}</div>` : ''}
      ${doc?.showBmdcRegNo !== false && doc?.bmdcRegNo ? `<div class="doc-bmdc">${L.bmdc}: ${escapeHtml(doc.bmdcRegNo)}</div>` : ''}
    </div>
  </header>

  <section class="patient-bar">
    <span><strong>${L.patient}:</strong> ${escapeHtml(rx.language === 'bn' && pat?.banglaName ? pat.banglaName : pat?.fullName ?? rx.patientName ?? '')}</span>
    <div class="patient-right">
      ${pat?.ageYears !== null && pat?.ageYears !== undefined ? `<span><strong>${L.age}:</strong> ${pat.ageYears}</span>` : ''}
      ${pat?.gender ? `<span><strong>${L.gender}:</strong> ${escapeHtml(capitalize(pat.gender))}</span>` : ''}
      ${pat?.bloodGroup ? `<span><strong>${L.bloodGroup}:</strong> ${escapeHtml(pat.bloodGroup)}</span>` : ''}
      ${pat?.phone ? `<span><strong>${L.phone}:</strong> ${escapeHtml(pat.phone)}</span>` : ''}
      <span><strong>${L.date}:</strong> ${escapeHtml(formattedDate)}</span>
    </div>
    ${pat?.address ? `<div style="width:100%;font-size:10.5px;color:#475569;"><strong>${L.address}:</strong> ${escapeHtml(pat.address)}</div>` : ''}
  </section>

  ${pat?.knownAllergies ? `<div class="allergy-banner">⚠ ${L.allergies}: ${escapeHtml(pat.knownAllergies)}</div>` : ''}

  <div class="rx-body">
    <div class="col-left">
      <div class="meta-ids">
        <div>${L.patientId}: <strong>${escapeHtml(pat?.patientCode ?? rx.patientCode ?? '')}</strong></div>
        <div>${L.ref}: <strong>${escapeHtml(rx.prescriptionCode)}</strong></div>
      </div>
      ${ccLines.length > 0 ? renderBulletSection(L.chiefComplaints, ccLines) : ''}
      ${historyLines.length > 0 ? renderBulletSection(L.history, historyLines) : ''}
      ${vitalItems.length > 0 ? renderBulletSection(L.vitals, vitalItems) : ''}
      ${diagnosisLines.length > 0 ? renderBulletSection(L.diagnosis, diagnosisLines) : ''}
      ${rx.showClinicalNotes && rx.clinicalNotesSnapshot ? `<div class="left-section"><div class="left-title">${L.clinicalNotes}</div><div class="section-body">${escapeHtml(rx.clinicalNotesSnapshot)}</div></div>` : ''}
      ${investigationLines.length > 0 ? renderBulletSection(L.investigations, investigationLines) : ''}
    </div>

    <div class="col-right">
      <div class="rx-symbol">℞</div>
      ${itemsHtml}

      <div class="right-bottom">
        ${adviceLines.length > 0 ? `<div class="advice-title">${L.advice}:</div><ul class="advice-list">${adviceLines.map((l) => `<li>- ${escapeHtml(l)}</li>`).join('')}</ul>` : ''}
        ${warningLines.length > 0 ? `<div class="warning-box"><div class="warning-title">⚠ ${escapeHtml(L.warningHeading)}</div><ul class="warning-list">${warningLines.map((l) => `<li>${escapeHtml(l)}</li>`).join('')}</ul></div>` : ''}
        ${rx.followUpDate || rx.followUpInstructions ? `<div class="followup-line"><strong>${L.followUp}:</strong> ${rx.followUpDate ? escapeHtml(rx.followUpDate) : ''}${rx.followUpDate && rx.followUpInstructions ? ' — ' : ''}${rx.followUpInstructions ? escapeHtml(rx.followUpInstructions) : ''}</div>` : ''}
        <div class="sig-wrap">
          <div class="signature-box">
            ${doc?.showSignatureImage !== false && doc?.signatureImage ? safeImg(doc.signatureImage, 'sig-img') : ''}
            <div class="sig-line">${escapeHtml(doc?.signatureLabel || L.signature)}</div>
            ${doc?.fullName ? `<div class="sig-sub">${escapeHtml(doc.fullName)}</div>` : ''}
          </div>
        </div>
      </div>
    </div>
  </div>

  ${
    hasChamberFooter
      ? `<footer class="chamber-footer">
          <span class="chamber-badge">${L.chamberBadge}</span>
          ${chamberName ? `<div class="chamber-name">${escapeHtml(chamberName)}</div>` : ''}
          ${chamberAddress ? `<div class="chamber-meta">${escapeHtml(chamberAddress)}</div>` : ''}
          ${chm?.phone ? `<div class="chamber-meta">${L.mobile} ${escapeHtml(chm.phone)}${chm.altPhone ? `, ${escapeHtml(chm.altPhone)}` : ''}</div>` : ''}
          ${chm?.visitingHours ? `<div class="chamber-hours">${L.visitingHours}: ${escapeHtml(chm.visitingHours)}</div>` : ''}
          ${rx.footerText || chm?.prescriptionFooter ? `<div class="chamber-note">${escapeHtml(rx.footerText || chm?.prescriptionFooter)}</div>` : ''}
        </footer>`
      : ''
  }
</div>
</body>
</html>`;
}

async function loadHtmlViaTempFile(win: BrowserWindow, html: string): Promise<string> {
  const tempPath = path.join(
    app.getPath('temp'),
    `doctorcare-rx-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.html`
  );
  fs.writeFileSync(tempPath, html, 'utf-8');
  await win.loadFile(tempPath);
  await win.webContents
    .executeJavaScript(
      `Promise.all([
        document.fonts ? document.fonts.ready : Promise.resolve(),
        ...Array.from(document.images || []).map((img) =>
          img.complete
            ? Promise.resolve()
            : new Promise((res) => { img.onload = res; img.onerror = res; })
        )
      ]).then(() => new Promise((r) => setTimeout(r, 80)))`
    )
    .catch(() => {});
  return tempPath;
}

function cleanupTempFile(tempPath: string | null): void {
  if (!tempPath) return;
  try {
    if (fs.existsSync(tempPath)) {
      fs.unlinkSync(tempPath);
    }
  } catch {
    // ignore cleanup errors
  }
}

export async function exportPrescriptionPdf(
  rx: PrescriptionRecord
): Promise<PrescriptionPdfResult> {
  const defaultPath = path.join(app.getPath('documents'), `${rx.prescriptionCode}.pdf`);
  const { canceled, filePath } = await dialog.showSaveDialog({
    title: 'Save Prescription PDF',
    defaultPath,
    filters: [{ name: 'PDF Files', extensions: ['pdf'] }],
  });

  if (canceled || !filePath) {
    return { saved: false };
  }

  const win = new BrowserWindow({
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  let tempPath: string | null = null;
  try {
    const html = renderPrescriptionHtml(rx, { embedFonts: true });
    tempPath = await loadHtmlViaTempFile(win, html);
    const pdfBuffer = await win.webContents.printToPDF({
      pageSize: 'A4',
      printBackground: true,
      preferCSSPageSize: true,
    });
    fs.writeFileSync(filePath, pdfBuffer);
    return { saved: true, filePath };
  } finally {
    win.destroy();
    cleanupTempFile(tempPath);
  }
}

export async function printPrescriptionNative(rx: PrescriptionRecord): Promise<{ printed: boolean }> {
  const win = new BrowserWindow({
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  let tempPath: string | null = null;
  try {
    const html = renderPrescriptionHtml(rx, { embedFonts: true });
    tempPath = await loadHtmlViaTempFile(win, html);
    return await new Promise((resolve) => {
      win.webContents.print({ silent: false, printBackground: true }, (success) => {
        win.destroy();
        cleanupTempFile(tempPath);
        resolve({ printed: success });
      });
    });
  } catch (err) {
    win.destroy();
    cleanupTempFile(tempPath);
    throw err;
  }
}
