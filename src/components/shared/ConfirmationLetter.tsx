import { forwardRef } from 'react';
import type { Student, School } from '@/types';

interface ConfirmationLetterProps {
  student: Student;
  school: School;
  /** Name of the principal / signatory */
  principalName?: string;
}

/**
 * Printable confirmation-of-enrolment letter.
 * Rendered at A4-like width (794px ≈ 210mm @ 96dpi) for html2canvas → PDF.
 */
const ConfirmationLetter = forwardRef<HTMLDivElement, ConfirmationLetterProps>(
  ({ student, school, principalName }, ref) => {
    const today = new Date().toLocaleDateString('en-ZA', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
    const currentYear = new Date().getFullYear();
    const studentNumber = student.idNumber || student.id.slice(0, 8).toUpperCase();

    return (
      <div
        ref={ref}
        style={{
          width: 794,
          minHeight: 1123,
          padding: '36px 72px 48px',
          fontFamily: 'Georgia, "Times New Roman", serif',
          color: '#1e293b',
          background: '#ffffff',
          boxSizing: 'border-box',
          lineHeight: 1.7,
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* ── LETTERHEAD ── */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 40 }}>
          <div>
            <div style={{ fontSize: 22, fontWeight: 700, color: '#1e3a5f', letterSpacing: 0.5 }}>
              {school.name}
            </div>
            <div style={{ fontSize: 11, color: '#64748b', marginTop: 4, lineHeight: 1.6 }}>
              {school.address && <>{school.address}<br /></>}
              {school.city && `${school.city}, `}
              {school.province && `${school.province} `}
              {school.postalCode && `${school.postalCode}, `}
              South Africa
            </div>
            {school.phone && (
              <div style={{ fontSize: 11, color: '#64748b' }}>Tel: {school.phone}</div>
            )}
            {school.email && (
              <div style={{ fontSize: 11, color: '#64748b' }}>Email: {school.email}</div>
            )}
            {school.website && (
              <div style={{ fontSize: 11, color: '#64748b' }}>Web: {school.website}</div>
            )}
            {school.registrationNumber && (
              <div style={{ fontSize: 11, color: '#64748b' }}>Reg No: {school.registrationNumber}</div>
            )}
            {school.code && (
              <div style={{ fontSize: 11, color: '#64748b' }}>School Code: {school.code}</div>
            )}
          </div>
          {school.logoUrl ? (
            <img
              src={school.logoUrl}
              alt=""
              crossOrigin="anonymous"
              style={{ width: 88, height: 88, borderRadius: 12, objectFit: 'contain' }}
            />
          ) : (
            <div
              style={{
                width: 88,
                height: 88,
                borderRadius: 12,
                background: 'linear-gradient(135deg, #1e3a5f, #2563eb)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#fff',
                fontSize: 26,
                fontWeight: 700,
              }}
            >
              {school.name.charAt(0)}
            </div>
          )}
        </div>

        <div style={{ borderBottom: '2px solid #1e3a5f', marginBottom: 32 }} />

        {/* ── DATE ── */}
        <div style={{ fontSize: 12, marginBottom: 28 }}>{today}</div>

        {/* ── ADDRESS ── */}
        <div style={{ fontSize: 12, marginBottom: 28, lineHeight: 1.8 }}>
          To Whom It May Concern
        </div>

        {/* ── SUBJECT LINE ── */}
        <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 20, textDecoration: 'underline', letterSpacing: 0.3 }}>
          RE: CONFIRMATION OF ENROLMENT — {student.name.toUpperCase()}
        </div>

        {/* ── BODY ── */}
        <div style={{ fontSize: 12, marginBottom: 16 }}>
          This letter serves to confirm that the below-mentioned learner is currently enrolled at{' '}
          <strong>{school.name}</strong> for the {currentYear} academic year.
        </div>

        {/* Student details table */}
        <table
          style={{
            width: '100%',
            fontSize: 12,
            borderCollapse: 'collapse',
            marginBottom: 24,
          }}
        >
          <tbody>
            {[
              ['Full Name', student.name],
              ['Student Number', studentNumber],
              ['Grade', student.grade],
              ['Date of Birth', student.dateOfBirth ? new Date(student.dateOfBirth).toLocaleDateString('en-ZA') : '—'],
              ['Gender', student.gender ? student.gender.charAt(0).toUpperCase() + student.gender.slice(1) : '—'],
              ['ID / Passport Number', student.idNumber || '—'],
              ['Home Language', student.homeLanguage || '—'],
              ['Subjects', student.subjects?.length ? student.subjects.join(', ') : '—'],
              ['Enrolment Status', student.status.charAt(0).toUpperCase() + student.status.slice(1)],
            ].map(([label, value]) => (
              <tr key={label}>
                <td
                  style={{
                    padding: '8px 12px',
                    fontWeight: 600,
                    width: '40%',
                    borderBottom: '1px solid #e2e8f0',
                    verticalAlign: 'top',
                  }}
                >
                  {label}
                </td>
                <td style={{ padding: '8px 12px', borderBottom: '1px solid #e2e8f0' }}>{value}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* ── PARENT / GUARDIAN ── */}
        {student.parentName && (
          <div style={{ fontSize: 12, marginBottom: 24 }}>
            <strong>Parent / Guardian:</strong> {student.parentName}
            {student.parentPhone && ` — Tel: ${student.parentPhone}`}
          </div>
        )}

        {/* ── CLOSING ── */}
        <div style={{ fontSize: 12, marginBottom: 8 }}>
          Should you require any further information or verification, please do not hesitate to
          contact the school administration.
        </div>
        <div style={{ fontSize: 12, marginBottom: 48 }}>
          Yours faithfully,
        </div>

        {/* ── SIGNATURE ── */}
        <div style={{ marginTop: 'auto', paddingTop: 32 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
            <div>
              <div style={{ borderBottom: '1px solid #334155', width: 200, marginBottom: 6 }} />
              <div style={{ fontSize: 12, fontWeight: 700 }}>
                {principalName || school.principalName || 'School Principal'}
              </div>
              <div style={{ fontSize: 11, color: '#64748b' }}>{school.name}</div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ borderBottom: '1px solid #334155', width: 160, marginBottom: 6, marginLeft: 'auto' }} />
              <div style={{ fontSize: 11, color: '#64748b' }}>Official School Stamp</div>
            </div>
          </div>

          {/* ── FOOTER ── */}
          <div
            style={{
              paddingTop: 40,
              borderTop: '1px solid #e2e8f0',
              marginTop: 32,
              fontSize: 9,
              color: '#94a3b8',
              textAlign: 'center',
            }}
          >
            This document was generated electronically by {school.name} via Snet Learning Hub on {today}.
          </div>
        </div>
      </div>
    );
  },
);

ConfirmationLetter.displayName = 'ConfirmationLetter';
export default ConfirmationLetter;
