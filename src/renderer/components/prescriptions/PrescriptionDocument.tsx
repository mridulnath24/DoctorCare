import type { PrescriptionRecord } from '@shared/types';
import { getBanglaFontCssStack } from '@shared/fonts';
import { useAppStore } from '../../store/appStore';
import { computeTotalQuantity, formatTotalQuantityLabel } from '@shared/utils/quantity';
import { formatDate } from '../../utils/format';

interface PrescriptionDocumentProps {
  prescription: PrescriptionRecord;
  className?: string;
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

export function PrescriptionDocument({ prescription: rx, className }: PrescriptionDocumentProps) {
  const activeAppFont = useAppStore((s) => s.banglaFont);
  const L = LABELS[rx.language] ?? LABELS.en;
  const doc = rx.doctorSnapshot;
  const chm = rx.chamberSnapshot;
  const pat = rx.patientSnapshot;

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
  const hasVitals = Boolean(
    pat?.bloodPressure ||
      pat?.pulse ||
      pat?.temperatureF ||
      pat?.oxygenSaturation ||
      pat?.weightKg ||
      findingLines.length > 0
  );
  const hasChamberFooter = Boolean(
    chamberName || chamberAddress || chm?.phone || chm?.visitingHours || chm?.prescriptionFooter
  );

  return (
    <article
      className={`print-sheet mx-auto flex min-h-[272mm] w-full max-w-[210mm] flex-col rounded-xl border border-slate-300 bg-white px-7 py-6 text-slate-900 shadow-sm ${className ?? ''}`}
      style={{
        fontFamily: getBanglaFontCssStack(doc?.banglaFont ?? activeAppFont),
      }}
    >
      {/* Classic Bangladeshi Chamber Pad Header: Bangla Left | Logo Center | English Right */}
      <header className="print-avoid-break -mx-7 -mt-6 grid grid-cols-12 items-center gap-3 rounded-t-xl border-b-2 border-slate-800 bg-slate-100/90 px-7 py-4">
        {/* Left: Bangla Doctor Info */}
        <div className="col-span-5 text-left">
          <p className="text-[17px] font-bold leading-snug text-slate-900">
            {doc?.banglaName || doc?.fullName || 'DoctorCare'}
          </p>
          {(doc?.banglaQualifications || doc?.qualifications) && (
            <p className="text-[10.5px] leading-snug text-slate-700">
              {doc.banglaQualifications || doc.qualifications}
            </p>
          )}
          {(doc?.banglaSpecialty || doc?.specialty) && (
            <p className="text-[10.5px] font-semibold leading-snug text-red-900">
              {doc.banglaSpecialty || doc.specialty}
            </p>
          )}
          {(doc?.banglaDesignation || doc?.designation) && (
            <p className="text-[10.5px] leading-snug text-slate-700">
              {doc.banglaDesignation || doc.designation}
            </p>
          )}
        </div>

        {/* Center: Logo */}
        <div className="col-span-2 flex items-center justify-center">
          {chm?.showChamberLogo !== false && chm?.logoPath ? (
            <img
              src={chm.logoPath}
              alt=""
              className="h-20 w-20 rounded-full object-contain"
            />
          ) : doc?.showDoctorPhoto !== false && doc?.profilePhoto ? (
            <img
              src={doc.profilePhoto}
              alt=""
              className="h-14 w-14 rounded-full border border-slate-300 object-cover"
            />
          ) : (
            <div className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-slate-400 text-lg font-bold text-slate-700">
              ℞
            </div>
          )}
        </div>

        {/* Right: English Doctor Info + BMDC */}
        <div className="col-span-5 text-right">
          <p className="text-[17px] font-bold leading-snug text-slate-900">
            {doc?.fullName || doc?.banglaName || 'DoctorCare'}
          </p>
          {doc?.qualifications && (
            <p className="text-[10.5px] leading-snug text-slate-700">{doc.qualifications}</p>
          )}
          {doc?.specialty && (
            <p className="text-[10.5px] font-semibold leading-snug text-red-900">{doc.specialty}</p>
          )}
          {doc?.designation && (
            <p className="text-[10.5px] leading-snug text-slate-700">{doc.designation}</p>
          )}
          {doc?.showBmdcRegNo !== false && doc?.bmdcRegNo && (
            <p className="mt-0.5 text-[10.5px] font-semibold text-slate-900">
              {L.bmdc}: {doc.bmdcRegNo}
            </p>
          )}
        </div>
      </header>

      {/* Classic Patient Info Strip */}
      <section className="print-avoid-break -mx-7 flex flex-wrap items-center justify-between gap-x-5 gap-y-1 border-b-2 border-slate-800 px-7 py-2 text-[12px] text-slate-900">
        <span>
          <span className="font-semibold">{L.patient}:</span>{' '}
          <strong className="text-[13px]">
            {rx.language === 'bn' && pat?.banglaName
              ? pat.banglaName
              : pat?.fullName ?? rx.patientName}
          </strong>
        </span>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-0.5">
          {pat?.ageYears !== null && pat?.ageYears !== undefined && (
            <span>
              <span className="font-semibold">{L.age}:</span> {pat.ageYears}
            </span>
          )}
          {pat?.gender && (
            <span>
              <span className="font-semibold">{L.gender}:</span> {capitalize(pat.gender)}
            </span>
          )}
          {pat?.bloodGroup && (
            <span>
              <span className="font-semibold">{L.bloodGroup}:</span> {pat.bloodGroup}
            </span>
          )}
          {pat?.phone && (
            <span>
              <span className="font-semibold">{L.phone}:</span> {pat.phone}
            </span>
          )}
          <span>
            <span className="font-semibold">{L.date}:</span>{' '}
            {formatDate(rx.prescriptionDate, rx.language)}
          </span>
        </div>
        {pat?.address && (
          <div className="w-full text-[11px] text-slate-600">
            <span className="font-semibold text-slate-800">{L.address}:</span> {pat.address}
          </div>
        )}
      </section>

      {/* Allergy Alert */}
      {pat?.knownAllergies && (
        <div className="print-avoid-break mt-2 rounded border border-rose-300 bg-rose-50 px-3 py-1 text-[11px] font-semibold text-rose-800">
          ⚠ {L.allergies}: {pat.knownAllergies}
        </div>
      )}

      {/* Main Two-Column Pad Body with Crisp Vertical Divider */}
      <div className="grid flex-1 grid-cols-12">
        {/* Left Clinical Sidebar */}
        <div className="col-span-4 space-y-4 border-r border-slate-800 py-3.5 pr-4">
          <div className="text-[10px] text-slate-500">
            <p>
              {L.patientId}: <span className="font-semibold text-slate-700">{pat?.patientCode ?? rx.patientCode}</span>
            </p>
            <p>
              {L.ref}: <span className="font-semibold text-slate-700">{rx.prescriptionCode}</span>
            </p>
          </div>

          {ccLines.length > 0 && (
            <section className="print-avoid-break">
              <h2 className="mb-1 text-[11.5px] font-bold uppercase tracking-wide text-slate-900 underline decoration-slate-300 underline-offset-2">
                {L.chiefComplaints}
              </h2>
              <ul className="list-disc space-y-0.5 pl-4 text-[11.5px] leading-snug text-slate-800">
                {ccLines.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            </section>
          )}

          {historyLines.length > 0 && (
            <section className="print-avoid-break">
              <h2 className="mb-1 text-[11.5px] font-bold uppercase tracking-wide text-slate-900 underline decoration-slate-300 underline-offset-2">
                {L.history}
              </h2>
              <ul className="list-disc space-y-0.5 pl-4 text-[11.5px] leading-snug text-slate-800">
                {historyLines.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            </section>
          )}

          {hasVitals && (
            <section className="print-avoid-break">
              <h2 className="mb-1 text-[11.5px] font-bold uppercase tracking-wide text-slate-900 underline decoration-slate-300 underline-offset-2">
                {L.vitals}
              </h2>
              <ul className="list-disc space-y-0.5 pl-4 text-[11.5px] leading-snug text-slate-800">
                {pat?.bloodPressure && <li>{L.bp}: {pat.bloodPressure}</li>}
                {pat?.pulse && <li>{L.pulse}: {pat.pulse} bpm</li>}
                {pat?.temperatureF && <li>{L.temp}: {pat.temperatureF}°F</li>}
                {pat?.oxygenSaturation && <li>{L.spo2}: {pat.oxygenSaturation}%</li>}
                {pat?.weightKg && <li>{L.weight}: {pat.weightKg} kg</li>}
                {findingLines.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            </section>
          )}

          {diagnosisLines.length > 0 && (
            <section className="print-avoid-break">
              <h2 className="mb-1 text-[11.5px] font-bold uppercase tracking-wide text-slate-900 underline decoration-slate-300 underline-offset-2">
                {L.diagnosis}
              </h2>
              <ul className="list-disc space-y-0.5 pl-4 text-[11.5px] leading-snug text-slate-800">
                {diagnosisLines.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            </section>
          )}

          {rx.showClinicalNotes && rx.clinicalNotesSnapshot && (
            <section className="print-avoid-break">
              <h2 className="mb-1 text-[11.5px] font-bold uppercase tracking-wide text-slate-900 underline decoration-slate-300 underline-offset-2">
                {L.clinicalNotes}
              </h2>
              <p className="whitespace-pre-wrap text-[11.5px] leading-snug text-slate-800">
                {rx.clinicalNotesSnapshot}
              </p>
            </section>
          )}

          {investigationLines.length > 0 && (
            <section className="print-avoid-break">
              <h2 className="mb-1 text-[11.5px] font-bold uppercase tracking-wide text-slate-900 underline decoration-slate-300 underline-offset-2">
                {L.investigations}
              </h2>
              <ul className="list-disc space-y-0.5 pl-4 text-[11.5px] leading-snug text-slate-800">
                {investigationLines.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            </section>
          )}
        </div>

        {/* Right Rx Area */}
        <div className="col-span-8 flex flex-col py-3.5 pl-5">
          <div
            className="mb-2 text-[28px] font-bold leading-none text-slate-900"
            style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
          >
            ℞
          </div>

          <div className="divide-y divide-dashed divide-slate-200">
            {rx.items.map((item, idx) => {
              const prefix = formatDosagePrefix(item.dosageForm);
              const nameText =
                rx.language === 'bn' && item.banglaBrandName
                  ? item.banglaBrandName
                  : item.medicineName;
              const altName =
                rx.language === 'bn' && item.banglaBrandName ? item.medicineName : null;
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

              return (
                <div key={`${item.id}-${idx}`} className="print-avoid-break py-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[13px] font-medium leading-snug text-slate-900">
                      <span className="mr-1.5 font-semibold">{idx + 1}.</span>
                      {prefix && <span className="mr-1 font-semibold">{prefix}</span>}
                      <span className="font-bold">{nameText}</span>
                      {altName && (
                        <span className="ml-1 text-[11.5px] font-normal text-slate-600">
                          ({altName})
                        </span>
                      )}
                      {item.strength && <span className="ml-1.5 font-medium">{item.strength}</span>}
                      {item.genericName && (
                        <span className="ml-1.5 text-[11.5px] font-normal text-slate-600">
                          ({item.genericName})
                        </span>
                      )}
                    </p>

                  </div>

                  {(scheduleParts.length > 0 || totalQtyLabel) && (
                    <div className="ml-5 mt-1 flex flex-wrap items-center gap-x-6 gap-y-0.5 text-[12px] text-slate-800">
                      {scheduleParts.map((part, i) => (
                        <span key={i}>{part}</span>
                      ))}
                      {totalQtyLabel && (
                        <span className="font-semibold text-slate-900">{totalQtyLabel}</span>
                      )}
                    </div>
                  )}

                  {item.instructions && (
                    <p className="ml-5 mt-0.5 text-[11px] text-slate-700">{item.instructions}</p>
                  )}
                </div>
              );
            })}
          </div>

          {/* Advice & Follow-up anchored cleanly inside bottom of Rx column */}
          <div className="mt-auto space-y-3 pt-6">
            {adviceLines.length > 0 && (
              <section className="print-avoid-break">
                <h2 className="mb-1 text-[11.5px] font-bold text-slate-900">{L.advice}:</h2>
                <ul className="space-y-0.5 text-[11.5px] leading-snug text-slate-800">
                  {adviceLines.map((line, i) => (
                    <li key={i}>- {line}</li>
                  ))}
                </ul>
              </section>
            )}

            {warningLines.length > 0 && (
              <section className="print-avoid-break rounded-md border border-rose-300 bg-rose-50/70 px-3 py-2 text-[11px] text-rose-900">
                <p className="mb-1 font-bold">⚠ {L.warningHeading}</p>
                <ul className="list-disc space-y-0.5 pl-4">
                  {warningLines.map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                </ul>
              </section>
            )}
            {(rx.followUpDate || rx.followUpInstructions) && (
              <p className="print-avoid-break text-[11.5px] text-slate-900">
                <strong>{L.followUp}:</strong>{' '}
                {rx.followUpDate && <span>{formatDate(rx.followUpDate, rx.language)}</span>}
                {rx.followUpDate && rx.followUpInstructions && <span> — </span>}
                {rx.followUpInstructions && <span>{rx.followUpInstructions}</span>}
              </p>
            )}

            {/* Signature */}
            <div className="print-avoid-break flex justify-end pt-4">
              <div className="min-w-[160px] text-center">
                {doc?.showSignatureImage !== false && doc?.signatureImage && (
                  <img
                    src={doc.signatureImage}
                    alt=""
                    className="mx-auto mb-1 max-h-12 max-w-[160px] object-contain"
                  />
                )}
                <div className="border-t border-slate-500 pt-1 text-[11px] font-semibold text-slate-900">
                  {doc?.signatureLabel || L.signature}
                </div>
                {doc?.fullName && <p className="text-[10px] text-slate-600">{doc.fullName}</p>}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Boxed Chamber Footer Banner */}
      <footer className="print-avoid-break -mx-7 -mb-6 mt-2">
        {hasChamberFooter && (
          <div className="relative border-t-2 border-slate-800 bg-slate-100/90 px-7 pb-4 pt-4 text-center rounded-b-xl">
            <span className="absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1/2 rounded-full border border-slate-700 bg-white px-4 py-0.5 text-[11.5px] font-bold text-slate-900">
              {L.chamberBadge}
            </span>
            {chamberName && (
              <p className="text-[16px] font-bold leading-snug text-slate-900">{chamberName}</p>
            )}
            {chamberAddress && (
              <p className="mt-0.5 text-[11px] text-slate-700">{chamberAddress}</p>
            )}
            {chm?.phone && (
              <p className="text-[11px] text-slate-700">
                {L.mobile} {chm.phone}
                {chm.altPhone ? `, ${chm.altPhone}` : ''}
              </p>
            )}
            {chm?.visitingHours && (
              <p className="mt-0.5 text-[12px] font-bold text-slate-900">
                {L.visitingHours}: {chm.visitingHours}
              </p>
            )}
            {(rx.footerText || chm?.prescriptionFooter) && (
              <p className="mt-1 whitespace-pre-wrap text-[10.5px] text-slate-600">
                {rx.footerText || chm?.prescriptionFooter}
              </p>
            )}
          </div>
        )}
      </footer>
    </article>
  );
}
