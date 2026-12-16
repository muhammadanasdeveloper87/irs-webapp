"use client";

import React, { useEffect } from "react";
import { useForm } from "react-hook-form";

import SelectFields from "../SelectFields";
import InputFields from "../InputFields";
import ButtonContainer from "../buttonContainer";
import ActionButton from "../actionButton";

import {
  HvacScheduleItem,
  HvacScheduleFormInputs,
} from "@/types/HvacSchedules";

interface HvacSchedulesFormProps {
  initialSchedule?: HvacScheduleItem | null;
  unitOptions: { label: string; value: string }[];
  isOpen: boolean;
  isSubmitting?: boolean;
  onSubmit: (form: HvacScheduleFormInputs) => void | Promise<void>;
  onCancel: () => void;
}

const defaultValues: HvacScheduleFormInputs = {
  unitId: "",
  frequency: "Monthly",
  nextVisit: "",
  endDate: "",
};

const frequencyOptions = [
  { label: "Monthly", value: "Monthly" },
  { label: "Quarterly", value: "Quarterly" },
  { label: "Semiannual", value: "Semiannual" },
  { label: "Annual", value: "Annual" },
];

export default function HvacSchedulesForm({
  initialSchedule,
  unitOptions,
  isOpen,
  isSubmitting = false,
  onSubmit,
  onCancel,
}: HvacSchedulesFormProps) {
  const create = useForm<HvacScheduleFormInputs>({
    defaultValues,
  });

  // Populate form when editing or reset when creating.
  useEffect(() => {
    if (!isOpen) return;

    if (initialSchedule) {
      create.reset({
        unitId: initialSchedule.unitId,
        frequency: initialSchedule.frequency,
        nextVisit: initialSchedule.nextVisit,
        endDate: initialSchedule.endDate ?? "",
      });
    } else {
      create.reset(defaultValues);
    }
  }, [isOpen, initialSchedule, create.reset]);

  const handleSubmit = async (form: HvacScheduleFormInputs) => {
    await onSubmit(form);
  };

  return (
    <div>
      <div className="mb-5">
        <p className="text-sm font-medium text-slate-500">
          {initialSchedule
            ? "Update recurring schedule details"
            : "Set up a recurring maintenance schedule"}
        </p>
      </div>

      <form
        onSubmit={create.handleSubmit(handleSubmit)}
        className="space-y-5"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {/* HVAC Unit */}
          <SelectFields
            label="HVAC Unit"
            fieldName="unitId"
            control={create.control}
            placeholder="Select HVAC Unit"
            options={unitOptions}
            disabled={isSubmitting}
            error={create.formState.errors.unitId}
            rules={{ required: "Select an HVAC unit" }}
          />

          {/* Duration (Frequency) */}
          <SelectFields
            label="Duration"
            fieldName="frequency"
            control={create.control}
            placeholder="Select Duration"
            options={frequencyOptions}
            disabled={isSubmitting}
          />

          {/* Next Visit */}
          <InputFields
            label="Next Visit"
            fieldName="nextVisit"
            type="date"
            control={create.control}
            placeholder="dd - mm - yy"
            error={create.formState.errors.nextVisit}
            rules={{ required: "Next visit date is required" }}
            disabled={isSubmitting}
          />

          {/* Optional End Date */}
          <InputFields
            label="Optional End Date"
            fieldName="endDate"
            type="date"
            control={create.control}
            placeholder="dd - mm - yy"
            error={create.formState.errors.endDate}
            disabled={isSubmitting}
            rules={{
              validate: (value) =>
                !value ||
                !create.getValues("nextVisit") ||
                value >= create.getValues("nextVisit") ||
                "End date must be on or after the next visit",
            }}
          />
        </div>

        <ButtonContainer>
          <ActionButton
            label="Cancel"
            variant="secondary"
            onClick={onCancel}
            disabled={isSubmitting}
          />

          <ActionButton
            label={initialSchedule ? "Save Changes" : "Create Schedule"}
            type="submit"
            isLoading={isSubmitting}
          />
        </ButtonContainer>
      </form>
    </div>
  );
}
