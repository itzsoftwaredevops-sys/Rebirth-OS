import { useState } from 'react';
import { PublicLayout } from '@/components/layout/PublicLayout';
import {
  AlertBanner,
  Button,
  Card,
  FieldLabel,
  Input,
  Select,
  Textarea,
} from '@/components/ui/primitives';
import { useAuth } from '@/features/auth/AuthContext';
import { submitSupportTicket } from '@/services/supportService';

export function ContactPage() {
  const { firebaseUser } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState(firebaseUser?.email ?? '');
  const [organisation, setOrganisation] = useState('');
  const [topic, setTopic] = useState('PILOT_PARTICIPATION');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || message.trim().length < 10) {
      setFeedback({
        tone: 'error',
        text: 'Please provide your name, email address, and a message of at least 10 characters.',
      });
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    try {
      await submitSupportTicket({
        name,
        email,
        organisation,
        topic,
        message,
        userUid: firebaseUser?.uid ?? null,
      });
      setName('');
      setOrganisation('');
      setMessage('');
      setFeedback({
        tone: 'success',
        text: 'Your message has been recorded. The Byzantine Nexus NG team will respond via email.',
      });
    } catch {
      setFeedback({
        tone: 'error',
        text: 'Could not submit your enquiry right now. Please try again later.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicLayout>
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
          <p className="text-xs font-semibold uppercase tracking-widest text-emerald-700">Contact</p>
          <h1 className="mt-2 text-3xl font-semibold text-slate-900">Contact Byzantine Nexus NG</h1>
          <p className="mt-3 text-sm text-slate-600">
            Reach out for pilot participation, recovery partner onboarding, or platform support.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <Card>
          <form onSubmit={handleSubmit} className="space-y-4">
            {feedback && <AlertBanner tone={feedback.tone} message={feedback.text} />}
            <div>
              <FieldLabel htmlFor="contact-name" required>Full Name</FieldLabel>
              <Input id="contact-name" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div>
              <FieldLabel htmlFor="contact-email" required>Email Address</FieldLabel>
              <Input id="contact-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div>
              <FieldLabel htmlFor="contact-org">Organisation (Optional)</FieldLabel>
              <Input id="contact-org" value={organisation} onChange={(e) => setOrganisation(e.target.value)} />
            </div>
            <div>
              <FieldLabel htmlFor="contact-topic">Topic</FieldLabel>
              <Select id="contact-topic" value={topic} onChange={(e) => setTopic(e.target.value)}>
                <option value="PILOT_PARTICIPATION">Pilot Participation</option>
                <option value="PARTNER_ONBOARDING">Recovery Partner Onboarding</option>
                <option value="INSTITUTIONAL_DEMO">Institutional / Enterprise Enquiry</option>
                <option value="SUPPORT">Technical Support</option>
              </Select>
            </div>
            <div>
              <FieldLabel htmlFor="contact-msg" required>Message</FieldLabel>
              <Textarea id="contact-msg" rows={4} value={message} onChange={(e) => setMessage(e.target.value)} required />
            </div>
            <Button type="submit" loading={submitting}>Submit Enquiry</Button>
          </form>
        </Card>
      </div>
    </PublicLayout>
  );
}
