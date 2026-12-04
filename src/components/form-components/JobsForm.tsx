import React, { useRef, useMemo, useState } from "react";
import { useForm, useFieldArray, useWatch } from "react-hook-form";
import { FiDroplet, FiHome, FiWind, FiTool, FiPlus, FiImage, FiX } from "react-icons/fi";

import SelectFields from "../SelectFields";
import InputFields from "../InputFields";
import TextAreaField from "../TextAreaField";
import ButtonContainer from "../buttonContainer";
import ActionButton from "../actionButton";

import { QuickCreateFormInputs } from "@/types/JobsScreens";
import { jobTypes } from "@/context/JobsContext";
import { JobItem } from "@/utils/lists";
import buildingsData from "@/data/buildings.json";

interface JobsFormProps {
    setJobs: React.Dispatch<React.SetStateAction<JobItem[]>>;
    jobs: JobItem[];
    showNotification: (n: { status: string; title: string; message: string }) => void;
    setCreateOpen: (open: boolean) => void;
    initialType?: "Leak" | "Roofing PM" | "HVAC PM" | "Custom";
}

const prefixMap: Record<string, string> = {
    Leak: "L",
    "Roofing PM": "RPM",
    "HVAC PM": "HPM",
    Custom: "CUS",
};

const typeIcons: Record<string, React.ReactNode> = {
    Leak: <FiDroplet size={18} />,
    "Roofing PM": <FiHome size={18} />,
    "HVAC PM": <FiWind size={18} />,
    Custom: <FiTool size={18} />,
};

// Only active buildings can receive new jobs
const activeBuildings = buildingsData.buildings.filter((b) => b.status === "Active");

export default function JobsForm({
    setJobs,
    jobs,
    showNotification,
    setCreateOpen,
    initialType,
}: JobsFormProps) {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [photos, setPhotos] = useState<File[]>([]);

    const create = useForm<QuickCreateFormInputs>({
        defaultValues: {
            type: initialType ?? "Leak",
            projectName: "",
            buildingId: "",
            client: "",
            notes: [{ text: "" }],
            photos: [],
        },
    });

    const { control, handleSubmit, setValue, reset, formState } = create;

    const { fields, append, remove } = useFieldArray({
        control,
        name: "notes",
    });

    const jobType = useWatch({ control, name: "type" });

    const buildingOptions = useMemo(
        () => activeBuildings.map((b) => ({ label: b.name, value: b.id })),
        []
    );

    const clientOptions = useMemo(
        () => buildingsData.clients.map((c) => ({ label: c, value: c })),
        []
    );

    // Selecting a building auto-fills its client (user can still change it)
    const handleBuildingChange = (buildingId: string) => {
        const building = activeBuildings.find((b) => b.id === buildingId);
        if (building) {
            setValue("client", building.client, { shouldValidate: true });
        }
    };

    const handlePhotos = (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files ?? []);
        setPhotos((prev) => [...prev, ...files]);
        e.target.value = ""; // allow re-selecting the same file
    };

    const onSubmit = (form: QuickCreateFormInputs) => {
        const building = activeBuildings.find((b) => b.id === form.buildingId);
        const notes = form.notes.map((n) => n.text.trim()).filter(Boolean);

        const prefix = prefixMap[form.type] || "L";
        const nextNum =
            Math.max(
                0,
                ...jobs.map((j) => {
                    const match = j.reference.match(/\d+$/);
                    return match ? parseInt(match[0], 10) : 0;
                })
            ) + 1;

        const newJob: JobItem = {
            reference: `${prefix}-${String(nextNum).padStart(5, "0")}`,
            type: form.type,
            location: building ? `${building.name}` : form.projectName,
            assigned: [{ name: "Alex Morgan", initials: "AM", color: "brand" }],
            status: "New",
            updated: "Just now",
            date: "Reported Today",
            reporter: "Mikey",
            reporterRole: "Admin · Just now",
            reporterInitials: "MK",
            client: form.client,
            description: notes[0] || "Newly logged task through Quick Create.",
            workNote: notes.slice(1).join("\n") || "Pending assessment.",
            diary: [
                { text: "Job created by Mikey", time: "Just now", color: "slate" },
                ...notes.map((text) => ({ text, time: "Just now", color: "slate" })),
            ],
            // photos: photos  // wire up when your JobItem / API supports attachments
        };

        setJobs((prev) => [newJob, ...prev]);
        setCreateOpen(false);
        reset();
        setPhotos([]);
        showNotification({
            status: "success",
            title: "Job created",
            message: `${newJob.reference} was added to the jobs list.`,
        });
    };

    return (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {/* Header */}
            <div>
                <h2 className="text-xl font-bold text-slate-900">Add Job</h2>
                <p className="text-sm text-slate-400">
                    Create a building and link it to a client
                </p>
            </div>

            {initialType ? (
                /* Type chosen by the parent: show it as a fixed chip */
                <div className="flex items-center gap-3 rounded-2xl bg-sky-100 px-4 py-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-sky-500">
                        {typeIcons[initialType]}
                    </span>
                    <span className="text-sm font-semibold text-slate-900">{initialType}</span>
                </div>
            ) : (
                /* No type passed: let the user pick one, 2 tabs per row */
                <div className="grid grid-cols-2 gap-3" role="group" aria-label="Job type">
                    {jobTypes.map((t) => {
                        const selected = jobType === t;
                        return (
                            <button
                                key={t}
                                type="button"
                                aria-pressed={selected}
                                onClick={() => setValue("type", t, { shouldDirty: true })}
                                className={`flex items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left transition-colors ${selected
                                        ? "border-sky-400 bg-sky-100"
                                        : "border-transparent bg-slate-100 hover:bg-sky-50"
                                    }`}
                            >
                                <span
                                    className={`flex h-9 w-9 items-center justify-center rounded-xl bg-white ${selected ? "text-sky-500" : "text-slate-500"
                                        }`}
                                >
                                    {typeIcons[t]}
                                </span>
                                <span className="text-sm font-semibold text-slate-900">{t}</span>
                            </button>
                        );
                    })}
                </div>
            )}

            <InputFields
                label="Project Name"
                fieldName="projectName"
                control={control}
                error={formState.errors.projectName}
                rules={{ required: "Project name is required" }}
                placeholder="e.g. Harbor Bistro Punch Merchant"
            />

            <SelectFields
                label="Building"
                fieldName="buildingId"
                control={control}
                error={formState.errors.buildingId}
                rules={{
                    required: "Building is required",
                    onChange: (e: any) => handleBuildingChange(e?.target?.value ?? e),
                }}
                placeholder="Select Building"
                options={buildingOptions}
            />

            <SelectFields
                label="Client"
                fieldName="client"
                control={control}
                error={formState.errors.client}
                rules={{ required: "Client is required" }}
                placeholder="Select client"
                options={clientOptions}
            />

            {/* Dynamic notes */}
            <div className="space-y-2">
                <label className="text-sm font-medium text-slate-500">Notes</label>

                {fields.map((field, index) => (
                    <div key={field.id} className="relative">
                        <TextAreaField
                            label=""
                            fieldName={`notes.${index}.text` as const}
                            control={control}
                            placeholder="Add details about the issue..."
                            rows={2}
                        />
                        {fields.length > 1 && (
                            <button
                                type="button"
                                onClick={() => remove(index)}
                                aria-label={`Remove note ${index + 1}`}
                                className="absolute right-2 top-2 rounded-full p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-600"
                            >
                                <FiX size={14} />
                            </button>
                        )}
                    </div>
                ))}
            </div>

            {/* Add note / Add photo */}
            <div className="flex gap-3">
                <button
                    type="button"
                    onClick={() => append({ text: "" })}
                    className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 hover:bg-slate-50"
                >
                    <FiPlus size={16} />
                    Add note
                </button>

                <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 hover:bg-slate-50"
                >
                    <FiImage size={16} />
                    Add photo
                </button>

                <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    hidden
                    onChange={handlePhotos}
                />
            </div>

            {/* Photo previews */}
            {photos.length > 0 && (
                <div className="flex flex-wrap gap-2">
                    {photos.map((file, i) => (
                        <div key={`${file.name}-${i}`} className="relative h-16 w-16">
                            <img
                                src={URL.createObjectURL(file)}
                                alt={file.name}
                                className="h-full w-full rounded-lg object-cover"
                            />
                            <button
                                type="button"
                                onClick={() => setPhotos((p) => p.filter((_, idx) => idx !== i))}
                                aria-label={`Remove ${file.name}`}
                                className="absolute -right-1 -top-1 rounded-full bg-slate-800 p-0.5 text-white"
                            >
                                <FiX size={12} />
                            </button>
                        </div>
                    ))}
                </div>
            )}

            <ButtonContainer>
                <ActionButton
                    label="Cancel"
                    variant="secondary"
                    onClick={() => setCreateOpen(false)}
                />
                <ActionButton label="Create Job" type="submit" />
            </ButtonContainer>
        </form>
    );
}