import { forwardRef } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import type { Student, School } from '@/types';

interface StudentIdCardProps {
  student: Student;
  school: School;
  issueYear?: number;
}

/**
 * Printable student ID card with QR code.
 * Designed at credit-card proportions scaled up 3× for print quality.
 */
const StudentIdCard = forwardRef<HTMLDivElement, StudentIdCardProps>(
  ({ student, school, issueYear }, ref) => {
    const year = issueYear ?? new Date().getFullYear();
    const studentNumber = student.idNumber || student.id.slice(0, 8).toUpperCase();
    const hasLogo = !!school.logoUrl;
    const cardBg = student.cardColor
      ? `linear-gradient(135deg, ${student.cardColor} 0%, ${student.cardColor}cc 60%, ${student.cardColor}88 100%)`
      : 'linear-gradient(135deg, #0f172a 0%, #1e3a5f 50%, #3b82f6 100%)';

    // vCard format — opens as a proper contact card when scanned
    const nameParts = student.name.trim().split(/\s+/);
    const lastName = nameParts.length > 1 ? nameParts.pop() : '';
    const firstName = nameParts.join(' ');
    const dob = student.dateOfBirth ? student.dateOfBirth.replace(/-/g, '').slice(0, 8) : '';

    const qrText = [
      'BEGIN:VCARD',
      'VERSION:3.0',
      `N:${lastName};${firstName}`,
      `FN:${student.name}`,
      `ORG:${school.name}`,
      `TITLE:Student – Grade ${student.grade}`,
      student.email ? `EMAIL:${student.email}` : '',
      student.parentPhone ? `TEL;TYPE=HOME:${student.parentPhone}` : '',
      student.phone ? `TEL;TYPE=CELL:${student.phone}` : '',
      dob ? `BDAY:${dob}` : '',
      `NOTE:Student No: ${studentNumber}\\nGrade: ${student.grade}\\nGender: ${student.gender || '—'}\\nGuardian: ${student.parentName || '—'}\\nSchool Code: ${school.code || school.name.slice(0, 5).toUpperCase()}\\nValid: Jan ${year} – Dec ${year}`,
      'END:VCARD',
    ].filter(Boolean).join('\n');

    return (
      <div ref={ref} style={{ width: 640, fontFamily: "'Inter', 'Segoe UI', Arial, sans-serif" }}>
        {/* ── FRONT ── */}
        <div
          style={{
            width: 640,
            height: 390,
            background: cardBg,
            borderRadius: 20,
            padding: 0,
            color: '#fff',
            display: 'flex',
            flexDirection: 'column',
            boxSizing: 'border-box',
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          {/* Background pattern */}
          <div style={{ position: 'absolute', inset: 0, background: 'url("data:image/svg+xml,%3Csvg width=\'60\' height=\'60\' viewBox=\'0 0 60 60\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cg fill=\'none\' fill-rule=\'evenodd\'%3E%3Cg fill=\'%23ffffff\' fill-opacity=\'0.03\'%3E%3Cpath d=\'M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z\'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")' }} />
          {/* Decorative elements */}
          <div style={{ position: 'absolute', top: -50, right: -50, width: 200, height: 200, borderRadius: '50%', background: 'rgba(255,255,255,0.05)' }} />
          <div style={{ position: 'absolute', bottom: -80, left: -40, width: 280, height: 280, borderRadius: '50%', background: 'rgba(255,255,255,0.03)' }} />
          <div style={{ position: 'absolute', top: 60, right: 30, width: 100, height: 100, borderRadius: '50%', background: 'rgba(255,255,255,0.02)' }} />

          {/* Top gold accent line */}
          <div style={{ height: 4, background: 'linear-gradient(90deg, #fbbf24, #f59e0b, #fbbf24)', borderRadius: '20px 20px 0 0' }} />

          {/* Header */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '18px 28px 0', zIndex: 1 }}>
            {hasLogo ? (
              <img
                src={school.logoUrl}
                alt=""
                style={{ width: 56, height: 56, borderRadius: 12, objectFit: 'contain', background: 'rgba(255,255,255,0.15)', border: '2px solid rgba(255,255,255,0.2)' }}
                crossOrigin="anonymous"
              />
            ) : (
              <div
                style={{
                  width: 56, height: 56, borderRadius: 12,
                  background: 'linear-gradient(135deg, rgba(255,255,255,0.2), rgba(255,255,255,0.1))',
                  border: '2px solid rgba(255,255,255,0.2)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 24, fontWeight: 800,
                }}
              >
                {school.name.charAt(0)}
              </div>
            )}
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 17, fontWeight: 800, letterSpacing: 0.3, lineHeight: 1.2 }}>
                {school.name}
              </div>
              <div style={{ fontSize: 10, opacity: 0.7, marginTop: 3, letterSpacing: 1.5, textTransform: 'uppercase', fontWeight: 600 }}>
                {school.registrationNumber
                  ? `Reg: ${school.registrationNumber} · Student Identification`
                  : 'Student Identification Card'}
              </div>
            </div>
          </div>

          {/* Body */}
          <div style={{ display: 'flex', gap: 20, padding: '16px 28px 0', flex: 1, alignItems: 'flex-start', zIndex: 1 }}>
            {/* Photo */}
            <div style={{ position: 'relative' }}>
              {student.photoUrl ? (
                <img
                  src={student.photoUrl}
                  alt=""
                  crossOrigin="anonymous"
                  style={{
                    width: 110,
                    height: 132,
                    borderRadius: 14,
                    border: '3px solid rgba(255,255,255,0.3)',
                    objectFit: 'cover',
                    flexShrink: 0,
                    background: '#fff',
                    boxShadow: '0 4px 20px rgba(0,0,0,0.3)',
                  }}
                />
              ) : (
                <div
                  style={{
                    width: 110,
                    height: 132,
                    borderRadius: 14,
                    border: '3px solid rgba(255,255,255,0.3)',
                    background: 'linear-gradient(135deg, rgba(255,255,255,0.15), rgba(255,255,255,0.05))',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 36,
                    fontWeight: 700,
                    flexShrink: 0,
                    boxShadow: '0 4px 20px rgba(0,0,0,0.3)',
                  }}
                >
                  {student.name.charAt(0)}
                </div>
              )}
            </div>

            {/* Info */}
            <div style={{ flex: 1, paddingTop: 4 }}>
              <div style={{ fontSize: 22, fontWeight: 800, lineHeight: 1.2, marginBottom: 10, letterSpacing: -0.3 }}>
                {student.name}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px 16px' }}>
                {[
                  { label: 'Student No', value: studentNumber },
                  { label: 'Grade', value: student.grade },
                  { label: 'Date of Birth', value: student.dateOfBirth ? new Date(student.dateOfBirth).toLocaleDateString('en-ZA') : '—' },
                  { label: 'Gender', value: student.gender || '—' },
                ].map(({ label, value }) => (
                  <div key={label}>
                    <div style={{ fontSize: 9, textTransform: 'uppercase', letterSpacing: 1.2, opacity: 0.5, fontWeight: 600, marginBottom: 1 }}>{label}</div>
                    <div style={{ fontSize: 13, fontWeight: 700, textTransform: label === 'Gender' ? 'capitalize' : undefined }}>{value}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Footer bar */}
          <div style={{
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            padding: '10px 28px', marginTop: 'auto',
            background: 'rgba(0,0,0,0.2)', backdropFilter: 'blur(10px)',
            zIndex: 1,
          }}>
            <span style={{ fontSize: 10, opacity: 0.7, fontWeight: 600 }}>
              Valid: Jan {year} – Dec {year}
            </span>
            <span style={{ fontSize: 10, opacity: 0.7, fontWeight: 600 }}>
              {school.province && `${school.province}, `}South Africa
            </span>
          </div>
        </div>

        {/* ── BACK ── */}
        <div
          style={{
            width: 640,
            height: 390,
            background: 'linear-gradient(180deg, #f8fafc 0%, #f1f5f9 100%)',
            borderRadius: 20,
            padding: 0,
            color: '#1e293b',
            marginTop: 24,
            display: 'flex',
            flexDirection: 'column',
            boxSizing: 'border-box',
            border: '1px solid #e2e8f0',
            overflow: 'hidden',
            position: 'relative',
          }}
        >
          {/* Top accent matching front */}
          <div style={{ height: 4, background: 'linear-gradient(90deg, #fbbf24, #f59e0b, #fbbf24)' }} />

          {/* Body */}
          <div style={{ display: 'flex', flex: 1, padding: '20px 24px', gap: 24 }}>
            {/* Left — Info */}
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div>
                <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 10, color: '#1e3a5f', letterSpacing: 0.5, textTransform: 'uppercase' }}>
                  Important Information
                </div>
                <div style={{ fontSize: 10, lineHeight: 1.8, color: '#475569' }}>
                  <p style={{ margin: '0 0 4px', display: 'flex', gap: 6 }}>
                    <span style={{ color: '#94a3b8', fontWeight: 700 }}>1.</span>
                    This card is the property of <strong>{school.name}</strong> and must be returned on request.
                  </p>
                  <p style={{ margin: '0 0 4px', display: 'flex', gap: 6 }}>
                    <span style={{ color: '#94a3b8', fontWeight: 700 }}>2.</span>
                    Not transferable — may only be used by the person named on the front.
                  </p>
                  <p style={{ margin: '0 0 4px', display: 'flex', gap: 6 }}>
                    <span style={{ color: '#94a3b8', fontWeight: 700 }}>3.</span>
                    Loss or damage must be reported to administration immediately.
                  </p>
                  <p style={{ margin: 0, display: 'flex', gap: 6 }}>
                    <span style={{ color: '#94a3b8', fontWeight: 700 }}>4.</span>
                    Carry this card at all times while on school premises.
                  </p>
                </div>
              </div>

              {/* Emergency contact */}
              <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: 12 }}>
                <div style={{ display: 'flex', gap: 32 }}>
                  <div>
                    <div style={{ fontSize: 9, color: '#94a3b8', marginBottom: 2, textTransform: 'uppercase', letterSpacing: 1, fontWeight: 600 }}>Emergency Contact</div>
                    <div style={{ fontSize: 12, fontWeight: 700, color: '#1e293b' }}>{student.parentName || '—'}</div>
                    <div style={{ fontSize: 11, color: '#64748b' }}>{student.parentPhone || '—'}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: 9, color: '#94a3b8', marginBottom: 2, textTransform: 'uppercase', letterSpacing: 1, fontWeight: 600 }}>School</div>
                    {school.phone && <div style={{ fontSize: 11, color: '#64748b' }}>Tel: {school.phone}</div>}
                    {school.address && <div style={{ fontSize: 10, color: '#94a3b8', marginTop: 1 }}>{school.address}</div>}
                  </div>
                </div>
              </div>
            </div>

            {/* Right — QR Code */}
            <div style={{
              display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
              padding: '16px 12px',
              background: '#fff',
              borderRadius: 14,
              border: '1px solid #e2e8f0',
              boxShadow: '0 1px 4px rgba(0,0,0,0.04)',
              minWidth: 170,
            }}>
              <QRCodeSVG
                value={qrText}
                size={130}
                bgColor="#ffffff"
                fgColor="#1e293b"
                level="M"
                style={{ borderRadius: 4 }}
              />
              <div style={{ marginTop: 10, fontSize: 9, color: '#94a3b8', textAlign: 'center', fontWeight: 600, letterSpacing: 0.8, textTransform: 'uppercase' }}>
                Scan to verify
              </div>
              <div style={{
                marginTop: 6, fontSize: 14, fontWeight: 800, fontFamily: "'Courier New', monospace",
                letterSpacing: 3, color: '#1e3a5f', textAlign: 'center',
              }}>
                {school.code || school.name.slice(0, 5).toUpperCase()}
              </div>
            </div>
          </div>

          {/* Bottom bar */}
          <div style={{
            padding: '8px 24px',
            background: 'linear-gradient(90deg, #1e3a5f, #2563eb)',
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          }}>
            <span style={{ fontSize: 9, color: 'rgba(255,255,255,0.8)', fontWeight: 600 }}>
              Issued {year} · {school.name}
            </span>
            <span style={{ fontSize: 9, color: 'rgba(255,255,255,0.8)', fontWeight: 600 }}>
              {school.province && `${school.province}, `}South Africa
            </span>
          </div>
        </div>
      </div>
    );
  },
);

StudentIdCard.displayName = 'StudentIdCard';
export default StudentIdCard;
