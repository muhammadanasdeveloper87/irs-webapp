"use client";

import React, { useEffect } from "react";
import { useForm } from "react-hook-form";

import SelectFields from "../SelectFields";
import InputFields from "../InputFields";
import ButtonContainer from "../buttonContainer";
import ActionButton from "../actionButton";

import { BudgetPlanItem, BudgetPlanFormInputs } from "@/types/BudgetPlanning";

interface BudgetPlanFormProps {
  initialPlan?: BudgetPlanItem | null;
  isOpen: boolean;
  onSubmit: (form: BudgetPlanFormInputs) => void;
  onCancel: () => void;
}

const currentYear = new Date().getFullYear();

const defaultValues: BudgetPlanFormInputs = {
  name: "",
  client: "",
  firstYear: String(currentYear + 1),
  years: "5",
  annualCap: "",
  annualPmAmount: "",
  currentYearCapital: "",
  status: "Draft",
};

// TODO: replace with real clients from your Clients page / API
const clientOptions = [
  { label: "APS Property Group", value: "APS Property Group" },
  { label: "Summit Holdings", value: "Summit Holdings" },
  { label: "East High School District", value: "East High School District" },
];

const firstYearOptions = Array.from({ length: 8 }, (_, index) => {
  const year = String(currentYear - 1 + index);
  return { label: year, value: year };
});

const yearsOptions = Array.from({ length: 10 }, (_, index) => {
  const value = String(index + 1);
  return { label: `${value} ${index === 0 ? "year" : "years"}`, value };
});

const statusOptions = [
  { label: "Draft", value: "Draft" },
  { label: "Active", value: "Active" },
];

const positiveNumber = (message: string) => (value: string) =>
  Number(value) > 0 || message;

const nonNegativeNumber = (message: string) => (value: string) =>
  (value !== "" && Number(value) >= 0) || message;

export default function BudgetPlanForm({
  initialPlan,
  isOpen,
  onSubmit,
  onCancel,
}: BudgetPlanFormProps) {
  const create = useForm<BudgetPlanFormInputs>({
    defaultValues,
  });

  // Populate form when editing or reset when creating
  useEffect(() => {
    if (!isOpen) return;

    if (initialPlan) {
      create.reset({
        name: initialPlan.name,
        client: initialPlan.client,
        firstYear: String(initialPlan.firstYear),
        years: String(initialPlan.years),
        annualCap: String(initialPlan.annualCap),
        annualPmAmount: String(initialPlan.annualPmAmount),
        currentYearCapital: String(initialPlan.currentYearCapital),
        status: initialPlan.status === "Active" ? "Active" : "Draft",
      });
    } else {
      create.reset(defaultValues);
    }
  }, [isOpen, initialPlan, create.reset]);

  const handleSubmit = (form: BudgetPlanFormInputs) => {
    onSubmit(form);
    create.reset(defaultValues);
  };

  return (
    <div>
      <div className="mb-5">
        <p className="text-sm text-slate-500 font-medium">
          {initialPlan ? "Update Budget Plan Settings" : "Create a Budget Plan."}
        </p>
      </div>

      <form
        onSubmit={create.handleSubmit(handleSubmit)}
        className="space-y-5"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Plan Name */}
          <InputFields
            label="Plan Name"
            fieldName="name"
            control={create.control}
            placeholder="APS Five-Year Roof Plan"
            error={create.formState.errors.name}
            rules={{
              required: "Plan name is required",
            }}
          />

          {/* Client */}
          <SelectFields
            label="Client"
            fieldName="client"
            control={create.control}
            placeholder="Select client"
            options={clientOptions}
          />

          {/* First Year */}
          <SelectFields
            label="First Year"
            fieldName="firstYear"
            control={create.control}
            placeholder="Select year"
            options={firstYearOptions}
          />

          {/* Number of Years */}
          <SelectFields
            label="Number of Years"
            fieldName="years"
            control={create.control}
            placeholder="Select number of years"
            options={yearsOptions}
          />

          {/* Annual Cap */}
          <InputFields
            label="Annual Cap ($)"
            fieldName="annualCap"
            control={create.control}
            placeholder="2500000"
            error={create.formState.errors.annualCap}
            rules={{
              required: "Annual cap is required",
              validate: positiveNumber("Enter a valid annual cap"),
            }}
          />

          {/* Annual PM Amount */}
          <InputFields
            label="Annual PM Amount ($)"
            fieldName="annualPmAmount"
            control={create.control}
            placeholder="481385"
            error={create.formState.errors.annualPmAmount}
            rules={{
              required: "Annual PM amount is required",
              validate: nonNegativeNumber("Enter a valid PM amount"),
            }}
          />

          {/* Current Year Capital Amount */}
          <InputFields
            label="Current Year Capital Amount ($)"
            fieldName="currentYearCapital"
            control={create.control}
            placeholder="0"
            error={create.formState.errors.currentYearCapital}
            rules={{
              required: "Capital amount is required",
              validate: nonNegativeNumber("Enter a valid capital amount"),
            }}
          />

          {/* Plan Status */}
          <SelectFields
            label="Plan Status"
            fieldName="status"
            control={create.control}
            placeholder="Select status"
            options={statusOptions}
          />
        </div>

        <ButtonContainer>
          <ActionButton
            label="Cancel"
            variant="secondary"
            onClick={onCancel}
          />

          <ActionButton
            label={initialPlan ? "Save Changes" : "Create Plan"}
            type="submit"
          />
        </ButtonContainer>
      </form>
    </div>
  );
}