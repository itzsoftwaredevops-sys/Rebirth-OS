import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Download } from 'lucide-react';
import { Badge, Button } from '@/components/ui/primitives';
import type { VerificationLevel } from '@/domain/types';

export function VerificationBadge({ level }: { level: VerificationLevel }) {
  if (level === 'INDEPENDENTLY_VERIFIED') {
    return <Badge tone="emerald">Independently Verified</Badge>;
  }
  if (level === 'ATTESTED') {
    return <Badge tone="sky">Partner Attested</Badge>;
  }
  return <Badge tone="neutral">Self-Recorded (Unverified)</Badge>;
}

export function PassportQrCode({ passportNumber }: { passportNumber: string }) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const publicUrl = `${window.location.origin}/passport/${passportNumber}`;

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(publicUrl, { width: 180, margin: 1 })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl(null);
      });
    return () => {
      active = false;
    };
  }, [publicUrl]);

  if (!dataUrl) {
    return <div className="h-[180px] w-[180px] rounded-lg bg-slate-100" aria-label="Generating QR code" />;
  }

  return (
    <div className="flex flex-col items-center gap-2">
      <img
        src={dataUrl}
        alt={`QR code for Digital Rebirth Passport ${passportNumber}`}
        className="h-[180px] w-[180px] rounded-lg border border-slate-200 bg-white p-2"
      />
      <a href={dataUrl} download={`${passportNumber}-qr.png`}>
        <Button type="button" variant="outline" size="sm">
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          Download QR
        </Button>
      </a>
    </div>
  );
}
