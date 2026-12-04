"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch, type FieldErrors, type Resolver } from "react-hook-form";
import { Plus_Jakarta_Sans } from "next/font/google";
import { FiCamera, FiCheck, FiHome, FiInfo, FiMapPin, FiSend, FiUser, FiX } from "react-icons/fi";
import {
  LuBuilding2,
  LuDroplets,
  LuImage,
  LuInfo,
  LuTriangleAlert,
  LuWind,
} from "react-icons/lu";
// Same paths as your other pages
import InputFields from "@/client-portal/components/InputFields";
import SelectFields from "@/client-portal/components/SelectFields";
import ActionButton from "@/client-portal/components/actionButton";
import Card from "@/client-portal/components/card/Card";
// Dummy data + dummy submit
import reportData from "@/custodian-portal/data/reportLeakData.json";
import {
  submitLeakReport,
  type LeakPhoto,
  type LeakReportForm,
  type Severity,
  type SubmittedLeak,
} from "@/custodian-portal/data/leakReport";
import LeakReported from "./LeakReported";
const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], display: "swap" });

const HISTORY_PATH = "/custodian/history";

// true = start with the sample data from the design. Set false for an empty form.
const PREFILL_DEMO = true;
// Set false if your InputFields / SelectFields already show error messages
const SHOW_FIELD_ERRORS = true;

const MAX_PHOTOS = 5;
const MAX_PHOTO_MB = 10;

const BUILDINGS = reportData.buildings;
const BUILDING_OPTIONS = BUILDINGS.map((b) => b.name);

const SEVERITIES: { value: Exclude<Severity, "">; icon: React.ElementType }[] = [
  { value: "Dripping", icon: LuDroplets },
  { value: "Active leak", icon: LuTriangleAlert },
  { value: "Standing water", icon: LuWind },
  { value: "Not sure", icon: LuInfo },
];

const NEXT_STEPS = [
  { title: "Reported", text: "You get a reference number" },
  { title: "IRS reviews", text: "Your report enters the team queue" },
  { title: "Crew assigned", text: "Work starts and progress is tracked" },
];

const EMPTY_VALUES: LeakReportForm = {
  firstName: "",
  lastName: "",
  phone: "",
  email: "",
  building: BUILDING_OPTIONS[0] ?? "",
  section: "",
  description: "",
  severity: "",
  photos: [],
};

const INITIAL_VALUES: LeakReportForm = PREFILL_DEMO
  ? (reportData.demoValues as LeakReportForm)
  : EMPTY_VALUES;

/* ---------- Validation ---------- */

const isValidPhone = (value: string) => {
  const digits = value.replace(/\D/g, "").length;
  return /^\+?[\d\s().-]+$/.test(value.trim()) && digits >= 10 && digits <= 15;
};
const isValidEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

function getErrors(v: LeakReportForm) {
  const errors: Partial<Record<keyof LeakReportForm, string>> = {};

  if (!v.firstName.trim()) errors.firstName = "Enter your first name.";
  if (!v.lastName.trim()) errors.lastName = "Enter your last name.";
  if (!v.phone.trim()) errors.phone = "Enter your phone number.";
  else if (!isValidPhone(v.phone)) errors.phone = "Enter a valid phone number.";
  if (v.email.trim() && !isValidEmail(v.email))
    errors.email = "Enter a valid email address.";
  if (!v.building) errors.building = "Select a building.";
  if (!v.section) errors.section = "Select a roof section.";

  return errors;
}

// A resolver works no matter how InputFields / SelectFields register themselves
const resolver: Resolver<LeakReportForm> = async (values) => {
  const messages = Object.entries(getErrors(values));
  if (!messages.length) return { values, errors: {} };

  return {
    values: {},
    errors: Object.fromEntries(
      messages.map(([name, message]) => [name, { type: "validate", message }]),
    ) as FieldErrors<LeakReportForm>,
  };
};

/* ---------- Styles ---------- */

const CARD =
  "min-w-0 !rounded-3xl !border-0 !bg-white !p-4 !shadow-[0_6px_20px_rgba(30,60,100,0.07)] sm:!p-6";
const HEADING = "text-base font-extrabold leading-[22px] text-[#12202b]";
const LABEL = "block text-xs font-bold leading-4 text-[#6b7a8a]";

// Applied from outside, so InputFields stays unchanged.
// 16px text on phones stops iOS from zooming in when a field is focused.
const INPUT_STYLES =
  "mt-[5px] min-w-0 [&_input]:!h-12 [&_input]:!w-full [&_input]:!rounded-[14px] [&_input]:!border [&_input]:!border-transparent [&_input]:!bg-[#f3f7fa] [&_input]:!px-[13px] [&_input]:!text-base [&_input]:!font-semibold [&_input]:!text-[#12202b] [&_input]:!shadow-none [&_input:focus]:!border-[#0b94d8] sm:[&_input]:!text-sm";

const BUILDING_STYLES =
  "min-w-0 [&_select]:!h-12 [&_select]:!w-full [&_select]:!min-w-0 [&_select]:!rounded-[14px] [&_select]:!border [&_select]:!border-transparent [&_select]:!bg-[#f3f7fa] [&_select]:!pl-[41px] [&_select]:!pr-10 [&_select]:!text-sm [&_select]:!font-semibold [&_select]:!text-[#12202b] [&_select]:!shadow-none [&_select:focus]:!border-[#0b94d8] [&_svg]:!text-[#6b7a8a]";

/* ---------- Small pieces ---------- */

function FieldError({ message }: { message?: string }) {
  if (!SHOW_FIELD_ERRORS || !message) return null;
  return (
    <span role="alert" className="mt-1.5 block text-xs font-semibold text-[#c2362b]">
      {message}
    </span>
  );
}

/* ---------- Page ---------- */

export default function ReportLeakPage() {
  const router = useRouter();
  const [submitted, setSubmitted] = useState<SubmittedLeak | null>(null);
  const [submitError, setSubmitError] = useState("");
  const [photoError, setPhotoError] = useState("");
  const [sending, setSending] = useState(false);
  const sendingRef = useRef(false); // blocks a double submit
  const photoUrls = useRef(new Set<string>());

  const form = useForm<LeakReportForm>({
    defaultValues: INITIAL_VALUES,
    resolver,
    mode: "onTouched",
    shouldFocusError: false, // handled in onInvalid
  });
  const { control, register, handleSubmit, setValue, getValues, reset, watch, formState } =
    form;
  const { errors } = formState;
  const values = useWatch({ control }) as LeakReportForm;

  // Changing building clears the roof section
  useEffect(() => {
    const subscription = watch((_, { name }) => {
      if (name === "building") setValue("section", "");
    });
    return () => subscription.unsubscribe();
  }, [watch, setValue]);

  // Free photo previews when leaving the page
  useEffect(() => {
    const urls = photoUrls.current;
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const building = BUILDINGS.find((b) => b.name === values.building);
  const photos = values.photos ?? [];
  const contactName = `${values.firstName ?? ""} ${values.lastName ?? ""}`.trim();

  /* Progress: the 4th step is sending the report */
  const completedSteps = [
    Boolean(
      values.firstName?.trim() &&
        values.lastName?.trim() &&
        isValidPhone(values.phone ?? "") &&
        (!values.email?.trim() || isValidEmail(values.email)),
    ),
    Boolean(values.building && values.section),
    Boolean(values.description?.trim()),
    false,
  ].filter(Boolean).length;

  const summary = [
    { label: "Building", value: building?.shortName || "Not selected", icon: LuBuilding2 },
    { label: "Section", value: values.section || "Not selected", icon: FiHome },
    { label: "Contact", value: contactName || "Not added", icon: FiUser },
    {
      label: "Photos",
      value: photos.length ? `${photos.length} attached` : "None",
      icon: FiCamera,
    },
  ];

  /* Photos */
  const addPhotos = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(event.target.files ?? []);
    event.target.value = ""; // lets the same file be picked again

    const current = getValues("photos");
    const valid = selected.filter(
      (file) =>
        file.type.startsWith("image/") && file.size <= MAX_PHOTO_MB * 1024 * 1024,
    );
    const accepted = valid.slice(0, MAX_PHOTOS - current.length);

    setPhotoError(
      accepted.length < selected.length
        ? `Add up to ${MAX_PHOTOS} images, ${MAX_PHOTO_MB} MB each.`
        : "",
    );

    const added: LeakPhoto[] = accepted.map((file, index) => {
      const url = URL.createObjectURL(file);
      photoUrls.current.add(url);
      return { id: `${Date.now()}-${index}`, name: file.name, url, file };
    });
    setValue("photos", [...current, ...added], { shouldDirty: true });
  };

  const releasePhoto = ({ url }: LeakPhoto) => {
    if (!url) return;
    URL.revokeObjectURL(url);
    photoUrls.current.delete(url);
  };

  const removePhoto = (photo: LeakPhoto) => {
    releasePhoto(photo);
    setPhotoError("");
    setValue(
      "photos",
      getValues("photos").filter((p) => p.id !== photo.id),
      { shouldDirty: true },
    );
  };

  /* Submit */
  const onValid = async (data: LeakReportForm) => {
    if (sendingRef.current) return;
    sendingRef.current = true;
    setSending(true);
    setSubmitError("");

    try {
      // Success screen shows only after the "server" confirms
      setSubmitted(await submitLeakReport(data));
    } catch {
      setSubmitError("We couldn’t send your report. Please try again.");
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  };

  const onInvalid = (invalid: FieldErrors<LeakReportForm>) => {
    const order: (keyof LeakReportForm)[] = [
      "firstName", "lastName", "phone", "email", "building", "section",
    ];
    const first = order.find((name) => invalid[name]);
    const target = document.querySelector<HTMLElement>(
      `[data-field="${first}"] :is(input, select)`,
    );
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "center", behavior: "smooth" });
  };

  const reportAnother = () => {
    const previous = getValues();
    previous.photos.forEach(releasePhoto);
    // Keeps contact details and building; clears everything about the last leak
    reset({
      ...previous,
      section: "",
      description: "",
      severity: "",
      photos: [],
    });
    setPhotoError("");
    setSubmitted(null);
    window.scrollTo({ top: 0 });
  };

  if (submitted) {
    return (
      <main className={`${jakarta.className} min-h-screen w-full min-w-0 bg-[#f0f5fa] antialiased print:min-h-0 print:bg-white`}>
        <LeakReported
          leak={submitted}
          onReportAnother={reportAnother}
          onViewHistory={() => router.push(HISTORY_PATH)}
        />
      </main>
    );
  }

  const textFields = [
    { name: "firstName", label: "First name *", placeholder: "Enter first name" },
    { name: "lastName", label: "Last name *", placeholder: "Enter last name" },
    { name: "phone", label: "Phone *", placeholder: "Enter phone number" },
    { name: "email", label: "Email (optional)", placeholder: "Enter email address" },
  ] as const;

  return (
    <main
      className={`${jakarta.className} min-h-screen w-full min-w-0 bg-[#f0f5fa] px-4 pb-10 pt-6 antialiased sm:px-6 lg:px-10 lg:pb-12 lg:pt-[34px]`}
    >
      <h1 className="text-2xl font-extrabold leading-9 text-[#12202b] sm:text-[30px]">
        Report a Leak
      </h1>
      <p className="mt-1.5 text-sm font-medium leading-5 text-[#6b7a8a]">
        Fill in the details below. Fields marked with * are required.
      </p>

      {/* Progress (20px narrower on desktop, as in the design) */}
      <Card className="mt-[18px] !rounded-[20px] !border-0 !bg-white !px-4 !pb-[17px] !pt-4 !shadow-[0_6px_20px_rgba(30,60,100,0.07)] sm:!px-5 xl:mr-5">
        <div className="flex items-center justify-between gap-3">
          <span className="text-[13px] font-bold leading-4 text-[#12202b]">
            Form progress
          </span>
          <span className="text-right text-xs font-bold leading-4 text-[#1fb26b]" aria-live="polite">
            {completedSteps} of 4 steps complete
          </span>
        </div>
        <div
          role="progressbar"
          aria-label="Form progress"
          aria-valuemin={0}
          aria-valuemax={4}
          aria-valuenow={completedSteps}
          className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-[#e9eef0]"
        >
          <div
            className="h-full rounded-full bg-[#1fb26b] transition-[width] duration-300"
            style={{ width: `${completedSteps * 25}%` }}
          />
        </div>
      </Card>

      <form noValidate onSubmit={handleSubmit(onValid, onInvalid)} className="mt-5">
        {/* Disables every field and button while sending */}
        <fieldset
          disabled={sending}
          className="m-0 grid min-w-0 items-start gap-5 border-0 p-0 lg:grid-cols-[minmax(0,1fr)_362px] lg:gap-7"
        >
          {/* ---------- Left column ---------- */}
          <div className="min-w-0 space-y-5">
            {/* Contact details */}
            <Card className={CARD}>
              <h2 className={HEADING}>Your contact details</h2>
              <div className="mt-3.5 grid gap-4 sm:grid-cols-2">
                {textFields.map(({ name, label, placeholder }) => (
                  <label key={name} data-field={name} className="block min-w-0">
                    <span className={LABEL}>{label}</span>
                    <InputFields
                      fieldName={name}
                      control={control}
                      variant="auth"
                      placeholder={placeholder}
                      aria-label={label.replace(" *", "")}
                      className={`${INPUT_STYLES} ${
                        errors[name] ? "[&_input]:!border-[#c2362b]" : ""
                      }`}
                    />
                    <FieldError message={errors[name]?.message} />
                  </label>
                ))}
              </div>
            </Card>

            {/* Building & roof section */}
            <Card className={CARD}>
              <h2 className={HEADING}>Building &amp; roof section</h2>

              <div data-field="building" className="mt-3.5">
                <span className={LABEL} aria-hidden>
                  Building
                </span>
                <div className="relative mt-[5px]">
                  <FiMapPin
                    className="pointer-events-none absolute left-[14px] top-[15px] z-10 size-[18px] text-[#6b7a8a]"
                    aria-hidden
                  />
                  <SelectFields
                    label="Building"
                    fieldName="building"
                    control={control}
                    variant="filter"
                    placeholder="Select a building"
                    options={BUILDING_OPTIONS}
                    className={BUILDING_STYLES}
                  />
                </div>
                <FieldError message={errors.building?.message} />
              </div>

              <div
                role="radiogroup"
                aria-labelledby="section-label"
                aria-required="true"
                aria-invalid={Boolean(errors.section)}
                data-field="section"
                className="mt-4"
              >
                <span id="section-label" className={LABEL}>
                  Roof section *
                </span>
                <div className="mt-[7px] grid grid-cols-2 items-start gap-2.5 md:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
                  {building?.sections.map(({ name, area }) => {
                    const selected = values.section === name;
                    return (
                      <label
                        key={name}
                        className={`relative block min-w-0 cursor-pointer rounded-[18px] px-3.5 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[#12202b] ${
                          selected
                            ? "h-[101px] border-2 border-[#0b94d8] bg-[#e6f4fc] pt-[15px]"
                            : "h-[95px] bg-[#f4f7f6] pt-3.5 hover:bg-[#ecf3f4]"
                        }`}
                      >
                        <input
                          type="radio"
                          value={name}
                          className="sr-only"
                          {...register("section")}
                        />
                        <FiHome
                          className={`size-[18px] ${selected ? "text-[#12202b]" : "text-[#98a5b3]"}`}
                          aria-hidden
                        />
                        {selected && (
                          <span className="absolute right-3.5 top-3.5 grid size-5 place-items-center rounded-full bg-[#0b94d8] text-white">
                            <FiCheck className="size-3 stroke-[4]" aria-hidden />
                          </span>
                        )}
                        <span className="mt-2 block text-sm font-bold leading-5 text-[#12202b]">
                          {name}
                        </span>
                        <span className="mt-1 block text-xs font-medium leading-4 text-[#8fa0ab]">
                          {area.toLocaleString("en-US")} sq ft
                        </span>
                      </label>
                    );
                  })}
                </div>
                <FieldError message={errors.section?.message} />
              </div>
              <p className="mt-2 text-[11px] font-semibold leading-[14px] text-[#98a5b3]">
                Changing building clears the section.
              </p>
            </Card>

            {/* Leak details */}
            <Card className={CARD}>
              <h2 className={HEADING}>Leak details</h2>

              <label htmlFor="description" className={`${LABEL} mt-3.5`}>
                Description
              </label>
              <textarea
                id="description"
                placeholder="Describe what you see and where it is"
                maxLength={1000}
                {...register("description")}
                className="mt-[5px] block h-[110px] w-full resize-none rounded-[14px] border border-transparent bg-[#f3f7fa] px-[13px] py-[13px] text-base font-semibold leading-5 text-[#12202b] outline-none placeholder:font-medium placeholder:text-[#98a5b3] focus:border-[#0b94d8] sm:text-sm"
              />

              <div role="radiogroup" aria-labelledby="severity-label" className="mt-4">
                <span id="severity-label" className={LABEL}>
                  How bad is it?
                </span>
                <div className="mt-[7px] grid grid-cols-2 gap-2.5 md:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
                  {SEVERITIES.map(({ value, icon: Icon }) => {
                    const selected = values.severity === value;
                    return (
                      <label
                        key={value}
                        className={`flex min-h-10 min-w-0 cursor-pointer items-center gap-2 rounded-[14px] px-3.5 py-2 text-[13px] font-bold leading-4 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[#12202b] ${
                          selected
                            ? "bg-[#007cba] text-white"
                            : "bg-[#f4f7f6] text-[#12202b] hover:bg-[#ecf3f4]"
                        }`}
                      >
                        <input
                          type="radio"
                          value={value}
                          className="sr-only"
                          {...register("severity")}
                        />
                        <Icon
                          className={`size-4 shrink-0 ${selected ? "text-white" : "text-[#8fa0ab]"}`}
                          aria-hidden
                        />
                        {value}
                      </label>
                    );
                  })}
                </div>
              </div>

              <p className={`${LABEL} mt-[15px]`}>Photos (optional)</p>
              <ul className="mt-2.5 flex flex-wrap gap-3">
                {photos.map((photo) => (
                  <li
                    key={photo.id}
                    className="group relative size-24 overflow-hidden rounded-2xl bg-[#d6eefa]"
                  >
                    {photo.url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={photo.url} alt={photo.name} className="size-full object-cover" />
                    ) : (
                      <span role="img" aria-label={photo.name} className="grid size-full place-items-center text-[#007cba]">
                        <LuImage className="size-20" strokeWidth={1} aria-hidden />
                      </span>
                    )}
                    {/* Always visible on touch screens; on desktop shows on hover or focus */}
                    <button
                      type="button"
                      onClick={() => removePhoto(photo)}
                      aria-label={`Remove ${photo.name}`}
                      className="absolute right-1 top-1 grid size-7 cursor-pointer place-items-center rounded-full bg-[#12202b]/75 text-white focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:hover)]:opacity-0"
                    >
                      <FiX className="size-4" aria-hidden />
                    </button>
                  </li>
                ))}
                {photos.length < MAX_PHOTOS && (
                  <li>
                    <label className="flex size-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-[#0b94d8] bg-[#e6f4fc] text-xs font-bold text-[#0b94d8] hover:bg-[#dcf0fb] has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[#12202b]">
                      <FiCamera className="size-[18px] text-[#007cba]" aria-hidden />
                      Add
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={addPhotos}
                        aria-label="Add photos"
                        className="sr-only"
                      />
                    </label>
                  </li>
                )}
              </ul>
              {photoError && (
                <p role="alert" className="mt-2 text-xs font-semibold text-[#c2362b]">
                  {photoError}
                </p>
              )}
            </Card>
          </div>

          {/* ---------- Right column ---------- */}
          <aside className="min-w-0 space-y-5 lg:sticky lg:top-[92px]">
            <Card className={CARD}>
              <h2 className={HEADING}>Your report</h2>
              <dl className="mt-3 space-y-3.5">
                {summary.map(({ label, value, icon: Icon }) => (
                  <div key={label} className="flex min-h-[34px] items-center gap-2.5">
                    <span className="grid size-[34px] shrink-0 place-items-center rounded-xl bg-[#f4f7f6] text-[#5f6f7e]">
                      <Icon className="size-[18px]" aria-hidden />
                    </span>
                    <dt className="text-[13px] font-medium text-[#6b7a8a]">{label}</dt>
                    <dd className="ml-auto min-w-0 break-words text-right text-[13px] font-bold text-[#12202b]">
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>

              {/* The fieldset disables this while sending */}
              <ActionButton
                type="submit"
                label={
                  <span className="flex items-center justify-center gap-2">
                    <FiSend className="size-4 shrink-0" aria-hidden />
                    {sending ? "Sending…" : "Submit report"}
                  </span>
                }
                className="!mt-3.5 !flex !h-[54px] !w-full !cursor-pointer !items-center !justify-center !rounded-full !border-0 !bg-[#007cba] !bg-none !p-0 !text-sm !font-bold !text-white !shadow-none hover:!bg-[#006aa0] disabled:!cursor-wait disabled:!opacity-60"
              />
              {submitError && (
                <p role="alert" className="mt-2 text-center text-xs font-semibold text-[#c2362b]">
                  {submitError}
                </p>
              )}

              <div className="mt-3.5 flex gap-2.5 rounded-[14px] bg-[#f4f7f6] px-3.5 py-3 xl:mr-1">
                <FiInfo className="size-4 shrink-0 text-[#8fa0ab]" aria-hidden />
                <p className="text-[11px] font-medium leading-4 text-[#8fa0ab]">
                  Submit is disabled while sending. Success only shows after the server confirms.
                </p>
              </div>
            </Card>

            <Card className="!rounded-[28px] !border-0 !bg-[#007cba] !p-5 !shadow-none sm:!p-6">
              <h2 className="text-base font-extrabold leading-[22px] text-white">
                What happens next
              </h2>
              <ol className="mt-3 space-y-3.5">
                {NEXT_STEPS.map(({ title, text }, index) => (
                  <li key={title} className="flex gap-3">
                    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[#0e2433] text-xs font-bold text-white">
                      {index + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold leading-[18px] text-white">{title}</p>
                      <p className="text-xs font-medium leading-4 text-[#53bfe6]">{text}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </Card>
          </aside>
        </fieldset>
      </form>
    </main>
  );
}