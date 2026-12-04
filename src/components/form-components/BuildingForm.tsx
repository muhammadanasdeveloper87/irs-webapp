import React from 'react'
import InputFields from '../InputFields'
import SelectFields from '../SelectFields'
import ButtonContainer from '../buttonContainer'
import ActionButton from '../actionButton'
import { useForm } from 'react-hook-form'
import { AddBuildingInputs, BuildingItem } from '@/types/BuildingsScreens'

export default function BuildingForm(props) {
    const { setBuildings, setAddBuildingOpen, showNotification, clientOptions } = props;

    const addBuildingForm = useForm<AddBuildingInputs>({
        defaultValues: {
            name: "",
            address: "",
            client: "",
        },
    });


    // Handle Add Building submit
      const handleAddBuildingSubmit = (form: AddBuildingInputs) => {
        const newId = form.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
        const newBuilding: BuildingItem = {
          id: newId || `building-${Date.now()}`,
          name: form.name,
          address: form.address,
          client: form.client || "Harbor Group",
          sections: 1,
          sqFt: "5,000",
          openJobs: 0,
          warranty: "Active · 2030",
          warrantyStatus: "active",
          status: "Active",
          roofSections: [
            {
              section: "Section A",
              sqFt: "5,000",
              warranty: "Active · 2030",
              warrantyStatus: "active",
              openJobs: 0,
            },
          ],
          recentJobs: [],
        };
    
        setBuildings((prev) => [newBuilding, ...prev]);
        setAddBuildingOpen(false);
        addBuildingForm.reset();
        showNotification({
          status: "success",
          title: "Building added",
          message: `${newBuilding.name} was created and linked to ${newBuilding.client}.`,
        });
      };

    return (
        <div>
            <form
                onSubmit={addBuildingForm.handleSubmit(handleAddBuildingSubmit)}
                className="space-y-4"
            >
                <p className="-mt-3 mb-2 text-sm text-slate-500 font-medium">
                    Create a building and link it to a client
                </p>

                <InputFields
                    label="Name"
                    fieldName="name"
                    control={addBuildingForm.control}
                    rules={{ required: "Building name is required" }}
                    error={addBuildingForm.formState.errors.name}
                    placeholder="e.g. Harbor Bistro Punch Merchant"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <InputFields
                        label="Address"
                        fieldName="address"
                        control={addBuildingForm.control}
                        rules={{ required: "Address is required" }}
                        error={addBuildingForm.formState.errors.address}
                        placeholder="412 Harbor Rd"
                    />

                    <SelectFields
                        label="Client"
                        fieldName="client"
                        control={addBuildingForm.control}
                        options={clientOptions}
                        placeholder="Select client"
                    />
                </div>

                <ButtonContainer>
                    <ActionButton
                        label="Cancel"
                        variant="secondary"
                        onClick={() => setAddBuildingOpen(false)}
                    />
                    <ActionButton label="Add building" type="submit" />
                </ButtonContainer>
            </form>
        </div>
    )
}
