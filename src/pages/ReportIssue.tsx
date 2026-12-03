import React, { useEffect, useState } from 'react';
import { useCivic } from '../context/CivicContext';
import { DESIGN_IMAGES, ISSUE_CATEGORIES, PILOT_WARDS } from '../data/seedData';
import { IssueCategory, LocationPrecision, PilotWard } from '../types/civic';
import { ResilientImage } from '../components/ResilientImage';

const WARD_COORDS: Record<PilotWard, string> = {
  'Ward 14 · Dharampeth': '21.1324° N, 79.0571° E',
  'Ward 18 · Sitabuldi': '21.1434° N, 79.0806° E',
  'Ward 22 · Sadar': '21.1582° N, 79.0764° E',
  'Ward 09 · Civil Lines': '21.1538° N, 79.0642° E',
};

const CATEGORY_TEMPLATES: Record<
  IssueCategory,
  { title: string; description: string; address: string; photoUrl: string; filename: string }
> = {
  'Roads & Potholes': {
    title: 'Deep pothole near Shankar Nagar Square bus stop',
    description:
      'Wide pothole on the left lane approximately 15 metres before the Shankar Nagar Square signal, causing two-wheelers to swerve.',
    address: 'Near Shankar Nagar Square, North Ambazari Rd, Nagpur',
    photoUrl: DESIGN_IMAGES.pothole,
    filename: 'nagpur_road_pothole.jpg',
  },
  'Stormwater & Drainage': {
    title: 'Blocked stormwater drain grate near Laxmi Nagar Square',
    description:
      'Drainage grate is partially collapsed and clogged with silt, causing rainwater pooling along the pedestrian crossing.',
    address: 'Laxmi Nagar Square, West High Court Rd, Nagpur',
    photoUrl: DESIGN_IMAGES.stormwaterBroken,
    filename: 'stormwater_grate_nagpur.jpg',
  },
  Streetlights: {
    title: 'Streetlight pole not working near Ambazari Lake walkway',
    description:
      'Two consecutive LED streetlight poles have remained completely unlit after 18:30 IST, leaving the footpath dark.',
    address: 'South Ambazari Rd, near Ambazari Lake Entrance, Nagpur',
    photoUrl: '',
    filename: '',
  },
  'Solid Waste': {
    title: 'Overflowing community waste bin near Seminary Hills gate',
    description:
      'Municipal collection bin has not been cleared in two days and waste is spilling onto the roadside.',
    address: 'Seminary Hills Gate, Civil Lines, Nagpur',
    photoUrl: '',
    filename: '',
  },
};

export const ReportIssue: React.FC = () => {
  const { navigate, currentUser, reportPresetCategory, submitComplaint } = useCivic();

  const initialCat: IssueCategory = reportPresetCategory || 'Roads & Potholes';
  const [step, setStep] = useState<'form' | 'review' | 'confirmation'>('form');
  const [category, setCategory] = useState<IssueCategory>(initialCat);
  const [ward, setWard] = useState<PilotWard>(
    currentUser?.wardPreference || 'Ward 14 · Dharampeth'
  );
  const [title, setTitle] = useState(CATEGORY_TEMPLATES[initialCat].title);
  const [description, setDescription] = useState(CATEGORY_TEMPLATES[initialCat].description);
  const [address, setAddress] = useState(CATEGORY_TEMPLATES[initialCat].address);
  const [coordinates, setCoordinates] = useState('21.1321° N, 79.0568° E');
  const [locationPrecision, setLocationPrecision] =
    useState<LocationPrecision>('GPS pin (verified)');
  const [gpsUpdated, setGpsUpdated] = useState(false);

  const [photoUrl, setPhotoUrl] = useState<string>(CATEGORY_TEMPLATES[initialCat].photoUrl);
  const [photoFilename, setPhotoFilename] = useState<string>(
    CATEGORY_TEMPLATES[initialCat].filename
  );
  const [photoSizeLabel, setPhotoSizeLabel] = useState<string>('1.4 MB');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => `idem-${Date.now()}`);
  const [createdRefId, setCreatedRefId] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const applyTemplate = (cat: IssueCategory) => {
    const tpl = CATEGORY_TEMPLATES[cat];
    setCategory(cat);
    setTitle(tpl.title);
    setDescription(tpl.description);
    setAddress(tpl.address);
    setPhotoUrl(tpl.photoUrl);
    setPhotoFilename(tpl.filename);
    setPhotoSizeLabel(tpl.photoUrl ? '1.4 MB' : '');
  };

  const handleClearForm = () => {
    setTitle('');
    setDescription('');
    setAddress('');
    setPhotoUrl('');
    setPhotoFilename('');
    setPhotoSizeLabel('');
    setFormError(null);
  };

  useEffect(() => {
    if (reportPresetCategory) {
      applyTemplate(reportPresetCategory);
    }
  }, [reportPresetCategory]);

  const handleToggleGpsPin = () => {
    const wardCoord = WARD_COORDS[ward];
    setCoordinates(wardCoord);
    setLocationPrecision('GPS pin (verified)');
    setGpsUpdated(true);
  };

  const handleManualFallback = () => {
    setCoordinates('Manual landmark only');
    setLocationPrecision('User-provided landmark');
    setGpsUpdated(false);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    const allowed = ['image/jpeg', 'image/png'];
    if (!allowed.includes(file.type)) {
      setUploadError('Unsupported file format. Only JPG and PNG photographs are accepted.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setUploadError('File exceeds the 5 MB limit. Please upload a smaller image.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoUrl(reader.result);
        setPhotoFilename(file.name);
        setPhotoSizeLabel(`${(file.size / (1024 * 1024)).toFixed(2)} MB`);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleGoToReview = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!title.trim() || !description.trim() || !address.trim()) {
      setFormError('Please fill in all required summary, description, and location fields.');
      return;
    }
    if (description.trim().length > 1000) {
      setFormError('Description must be 1,000 characters or fewer.');
      return;
    }
    setStep('review');
  };

  const handleConfirmSubmit = () => {
    if (isSubmitting) return;
    setFormError(null);
    if (!currentUser) {
      setFormError('You must sign in to submit a civic report. Your draft details are preserved.');
      return;
    }
    setIsSubmitting(true);
    const res = submitComplaint({
      category,
      ward,
      title,
      description,
      address,
      coordinates,
      locationPrecision,
      photoUrl: photoUrl || undefined,
      photoFilename,
      photoSizeLabel,
      idempotencyKey,
    });
    setIsSubmitting(false);

    if (!res.ok || !res.refId) {
      setFormError(res.error || 'Submission failed. Please retry.');
      return;
    }

    setCreatedRefId(res.refId);
    setIdempotencyKey(`idem-${Date.now()}`);
    setStep('confirmation');
  };

  const handleCopyRef = () => {
    if (navigator.clipboard && createdRefId) {
      navigator.clipboard.writeText(createdRefId).catch(() => {});
    }
    setCopied(true);
  };

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      {/* Focused Task-Flow Header */}
      <header className="bg-light-surface-container-lowest border-b border-light-outline-variant sticky top-0 z-20">
        <div className="max-w-3xl mx-auto px-gutter-md sm:px-gutter-lg py-gutter-sm flex items-center justify-between gap-gutter-md">
          <button
            type="button"
            onClick={() => navigate(currentUser ? 'citizen-dashboard' : 'landing')}
            className="inline-flex items-center gap-gutter-xs text-light-on-surface-variant hover:text-light-on-surface font-label text-label-lg whitespace-nowrap transition-colors duration-state-change ease-state-change"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              arrow_back
            </span>
            <span>{currentUser ? 'Back to my reports' : 'Back to home'}</span>
          </button>
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Emergency? Call 112
          </span>
        </div>
      </header>

      <main className="flex-1 w-full max-w-3xl mx-auto px-gutter-md sm:px-gutter-lg py-gutter-lg flex flex-col gap-gutter-lg">
        {/* Step Progress Bar */}
        <ol className="grid grid-cols-3 gap-gutter-sm text-center">
          <li
            className={`px-gutter-sm py-gutter-xs rounded border font-label text-label-sm ${
              step === 'form'
                ? 'bg-light-surface-variant border-light-primary text-light-primary'
                : 'bg-light-surface-container-lowest border-light-outline-variant text-light-on-surface-variant'
            }`}
          >
            1. Details &amp; Location
          </li>
          <li
            className={`px-gutter-sm py-gutter-xs rounded border font-label text-label-sm ${
              step === 'review'
                ? 'bg-light-surface-variant border-light-primary text-light-primary'
                : 'bg-light-surface-container-lowest border-light-outline-variant text-light-on-surface-variant'
            }`}
          >
            2. Review Report
          </li>
          <li
            className={`px-gutter-sm py-gutter-xs rounded border font-label text-label-sm ${
              step === 'confirmation'
                ? 'bg-success-container border-success text-on-success-container'
                : 'bg-light-surface-container-lowest border-light-outline-variant text-light-on-surface-variant'
            }`}
          >
            3. Reference ID
          </li>
        </ol>

        {!currentUser && step !== 'confirmation' && (
          <div className="p-gutter-md rounded bg-warning-container text-on-warning-container border border-light-secondary flex flex-wrap items-center justify-between gap-gutter-sm">
            <p className="font-body text-body-sm">
              Sign in is required to receive a trackable reference ID and status notifications.
            </p>
            <button
              type="button"
              onClick={() => navigate('auth')}
              className="px-gutter-sm py-gutter-xs rounded bg-light-primary text-light-on-primary font-label text-label-sm whitespace-nowrap"
            >
              Sign in / Register
            </button>
          </div>
        )}

        {/* Step 1: Guided Form */}
        {step === 'form' && (
          <section className="flex flex-col gap-gutter-lg">
            <div className="flex flex-wrap items-end justify-between gap-gutter-sm">
              <div className="flex flex-col gap-gutter-xs">
                <h1 className="font-headline text-headline-lg text-light-on-surface">
                  Report a civic issue
                </h1>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Provide clear location details and an optional photograph so the responsible Nagpur
                  ward team can act.
                </p>
              </div>
              <button
                type="button"
                onClick={handleClearForm}
                className="font-label text-label-sm text-light-primary hover:underline whitespace-nowrap"
              >
                Clear sample text
              </button>
            </div>

            <form
              onSubmit={handleGoToReview}
              className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="issue-category"
                    className="font-label text-label-sm text-light-on-surface"
                  >
                    Issue category *
                  </label>
                  <select
                    id="issue-category"
                    required
                    value={category}
                    onChange={(e) => applyTemplate(e.target.value as IssueCategory)}
                    className="w-full px-gutter-sm py-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-body-md focus:outline-none focus:ring-2 focus:ring-light-primary"
                  >
                    {ISSUE_CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.value}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="issue-ward"
                    className="font-label text-label-sm text-light-on-surface"
                  >
                    Pilot ward *
                  </label>
                  <select
                    id="issue-ward"
                    required
                    value={ward}
                    onChange={(e) => setWard(e.target.value as PilotWard)}
                    className="w-full px-gutter-sm py-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-body-md focus:outline-none focus:ring-2 focus:ring-light-primary"
                  >
                    {PILOT_WARDS.map((w) => (
                      <option key={w.value} value={w.value}>
                        {w.value}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="issue-title"
                  className="font-label text-label-sm text-light-on-surface"
                >
                  Short summary *
                </label>
                <input
                  id="issue-title"
                  type="text"
                  required
                  maxLength={140}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Brief summary of the street issue"
                  className="w-full px-gutter-sm py-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-body-md focus:outline-none focus:ring-2 focus:ring-light-primary"
                />
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="issue-description"
                  className="font-label text-label-sm text-light-on-surface"
                >
                  Description *
                </label>
                <textarea
                  id="issue-description"
                  rows={3}
                  required
                  maxLength={1000}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-gutter-sm py-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-body-md focus:outline-none focus:ring-2 focus:ring-light-primary"
                />
              </div>

              {/* Location Pin + Manual Fallback */}
              <div className="flex flex-col gap-gutter-xs">
                <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                  <label
                    htmlFor="issue-address"
                    className="font-label text-label-sm text-light-on-surface"
                  >
                    Location landmark or street address *
                  </label>
                  <div className="flex items-center gap-gutter-md">
                    <button
                      type="button"
                      onClick={handleToggleGpsPin}
                      className="text-light-primary hover:underline font-label text-label-sm whitespace-nowrap"
                    >
                      {gpsUpdated ? 'GPS pin updated' : 'Use current GPS pin'}
                    </button>
                    <button
                      type="button"
                      onClick={handleManualFallback}
                      className="text-light-on-surface-variant hover:underline font-label text-label-sm whitespace-nowrap"
                    >
                      Manual landmark only
                    </button>
                  </div>
                </div>
                <input
                  id="issue-address"
                  type="text"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full px-gutter-sm py-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-body text-body-md focus:outline-none focus:ring-2 focus:ring-light-primary"
                />
                <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                  {locationPrecision === 'GPS pin (verified)'
                    ? `GPS pin locked: ${coordinates} (manual landmark fallback also accepted)`
                    : `Precision: ${locationPrecision} (map coordinates unavailable / skipped)`}
                </span>
              </div>

              {/* Photo Attachment */}
              <div className="flex flex-col gap-gutter-xs">
                <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                  <span className="font-label text-label-sm text-light-on-surface">
                    Photograph evidence (JPG/PNG, max 5 MB)
                  </span>
                  <div className="flex items-center gap-gutter-sm">
                    <label
                      htmlFor="photo-upload"
                      className="cursor-pointer text-light-primary hover:underline font-label text-label-sm"
                    >
                      Upload photo
                    </label>
                    <input
                      id="photo-upload"
                      type="file"
                      accept="image/jpeg,image/png"
                      onChange={handleFileUpload}
                      className="sr-only"
                    />
                    {photoUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          setPhotoUrl('');
                          setPhotoFilename('');
                        }}
                        className="text-light-on-surface-variant hover:text-light-error font-label text-label-sm"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>

                {uploadError && (
                  <p role="alert" className="font-body text-body-sm text-light-error">
                    {uploadError}
                  </p>
                )}

                {photoUrl ? (
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-gutter-md items-center p-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-low">
                    <ResilientImage
                      src={photoUrl}
                      alt="Attached street issue photograph"
                      className="sm:col-span-4 w-full h-28 object-cover rounded border border-light-outline-variant"
                    />
                    <div className="sm:col-span-8 flex flex-col gap-gutter-xs">
                      <p className="font-label text-label-sm text-light-on-surface">
                        {photoFilename} ({photoSizeLabel})
                      </p>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        Stored privately; visible only to assigned municipal staff.
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="p-gutter-md rounded border border-dashed border-light-outline-variant bg-light-surface-container-low flex flex-wrap items-center justify-between gap-gutter-sm">
                    <span className="font-body text-body-sm text-light-on-surface-variant">
                      No photograph attached (optional, recommended for faster triage).
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setPhotoUrl(DESIGN_IMAGES.pothole);
                        setPhotoFilename('nagpur_road_pothole.jpg');
                        setPhotoSizeLabel('1.4 MB');
                      }}
                      className="font-label text-label-sm text-light-primary hover:underline"
                    >
                      Use sample field photo
                    </button>
                  </div>
                )}
              </div>

              {formError && (
                <div
                  role="alert"
                  className="p-gutter-sm rounded bg-light-error-container text-light-on-error-container font-body text-body-sm"
                >
                  {formError}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
                <button
                  type="button"
                  onClick={() => navigate(currentUser ? 'citizen-dashboard' : 'landing')}
                  className="px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant font-label text-label-lg whitespace-nowrap hover:bg-light-surface-container-low"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg whitespace-nowrap hover:bg-light-primary-container transition-colors duration-state-change ease-state-change"
                >
                  Review details
                </button>
              </div>
            </form>
          </section>
        )}

        {/* Step 2: Review Before Final Submit (FR-CASE-04) */}
        {step === 'review' && (
          <section className="flex flex-col gap-gutter-lg">
            <div className="flex flex-col gap-gutter-xs">
              <h1 className="font-headline text-headline-lg text-light-on-surface">
                Review your report
              </h1>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Confirm the details below before submitting to Nagpur Municipal Triage.
              </p>
            </div>

            <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                <div>
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Category
                  </span>
                  <p className="font-body text-body-md text-light-on-surface">{category}</p>
                </div>
                <div>
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Ward
                  </span>
                  <p className="font-body text-body-md text-light-on-surface">{ward}</p>
                </div>
              </div>
              <div>
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Summary
                </span>
                <p className="font-title text-title-md text-light-on-surface">{title}</p>
              </div>
              <div>
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Description
                </span>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  {description}
                </p>
              </div>
              <div>
                <span className="font-label text-label-sm text-light-on-surface-variant">
                  Location ({locationPrecision})
                </span>
                <p className="font-body text-body-md text-light-on-surface">
                  {address} · {coordinates}
                </p>
              </div>
              {photoUrl && (
                <div>
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Attachment
                  </span>
                  <p className="font-body text-body-sm text-light-on-surface">
                    {photoFilename} ({photoSizeLabel})
                  </p>
                </div>
              )}

              {formError && (
                <div
                  role="alert"
                  className="p-gutter-sm rounded bg-light-error-container text-light-on-error-container font-body text-body-sm flex items-center justify-between gap-gutter-sm"
                >
                  <span>{formError}</span>
                  {!currentUser && (
                    <button
                      type="button"
                      onClick={() => navigate('auth')}
                      className="underline font-label text-label-sm whitespace-nowrap"
                    >
                      Sign in now
                    </button>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
                <button
                  type="button"
                  onClick={() => setStep('form')}
                  className="px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant font-label text-label-lg whitespace-nowrap hover:bg-light-surface-container-low"
                >
                  Back to edit
                </button>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleConfirmSubmit}
                  className="px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg whitespace-nowrap hover:bg-light-primary-container disabled:opacity-60"
                >
                  {isSubmitting ? 'Submitting...' : 'Submit report'}
                </button>
              </div>
            </article>
          </section>
        )}

        {/* Step 3: Confirmation with Non-Sequential Reference ID */}
        {step === 'confirmation' && (
          <section className="flex flex-col gap-gutter-lg">
            <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
              <div className="flex items-center gap-gutter-sm">
                <span
                  className="material-symbols-outlined text-headline-lg text-success"
                  aria-hidden="true"
                >
                  check_circle
                </span>
                <h1 className="font-headline text-headline-lg text-light-on-surface">
                  Report accepted
                </h1>
              </div>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Your report has been saved and queued for municipal triage. A confirmation email has
                been queued for your registered address.
              </p>
              <div className="p-gutter-md rounded bg-light-surface-container-low border border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-sm">
                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    Your unique reference ID
                  </span>
                  <span className="font-mono text-headline-md text-light-primary">
                    {createdRefId}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleCopyRef}
                  className="px-gutter-md py-gutter-xs rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant font-label text-label-sm whitespace-nowrap hover:bg-light-surface-container"
                >
                  {copied ? 'Copied!' : 'Copy reference'}
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-gutter-sm pt-gutter-xs">
                <button
                  type="button"
                  onClick={() => navigate('case-detail', { caseRef: createdRefId })}
                  className="px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg whitespace-nowrap hover:bg-light-primary-container"
                >
                  Open case timeline
                </button>
                <button
                  type="button"
                  onClick={() => navigate('citizen-dashboard')}
                  className="px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant font-label text-label-lg whitespace-nowrap hover:bg-light-surface-container-low"
                >
                  Return to my reports
                </button>
              </div>
            </article>
          </section>
        )}
      </main>
    </div>
  );
};
