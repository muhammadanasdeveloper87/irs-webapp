import React from 'react'
import InputFields from '../InputFields'
import ButtonContainer from '../buttonContainer'
import ActionButton from '../actionButton'
import { useForm } from 'react-hook-form';
import { AddClientInputs, ClientItem } from '@/types/ClientsScreens';

export default function Clientform(props) {
  const { setClients, setAddClientOpen, showNotification } = props;

  const addClientForm = useForm<AddClientInputs>({
      defaultValues: {
        name: "",
        contact: "",
        phone: "",
        email: "",
      },
    });  

  const handleAddClientSubmit = (form: AddClientInputs) => {
      const newId = form.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      const newClient: ClientItem = {
        id: newId || `client-${Date.now()}`,
        name: form.name,
        address: "400 Harbor Rd, Chicago",
        contact: form.contact,
        phone: form.phone || "(312) 555-0148",
        email: form.email,
        buildings: 1,
        openJobs: 0,
        services: "Roofing",
        portal: "Active",
        status: "Active",
        portalLogin: {
          username: form.name,
          password: form.contact,
          address: "400 Harbor Rd, Chicago",
          phone: form.phone || "(312) 555-0148",
          clientInfo: "Always On",
          buildings: "Always On",
          roofing: true,
          hvac: false,
        },
        custodianLogin: {
          username: form.name,
          password: form.contact,
        },
        linkedBuildings: [
          {
            name: `${form.name} Building`,
            sqFt: "3,100",
            type: "Roofing",
            openJobs: 0,
          },
        ],
      };
  
      setClients((prev) => [newClient, ...prev]);
      setAddClientOpen(false);
      addClientForm.reset();
      showNotification({
        status: "success",
        title: "Client added",
        message: `${newClient.name} has been added.`,
      });
    };

  return (
    <div>
      <form
        onSubmit={addClientForm.handleSubmit(handleAddClientSubmit)}
        className="space-y-4"
      >
        <p className="-mt-3 mb-2 text-sm text-slate-500 font-medium">
          Set up a client profile and portal login
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <InputFields
            label="Organization"
            fieldName="name"
            control={addClientForm.control}
            rules={{ required: "Organization name is required" }}
            error={addClientForm.formState.errors.name}
            placeholder="e.g. Harbor Group"
          />

          <InputFields
            label="Primary contact"
            fieldName="contact"
            control={addClientForm.control}
            rules={{ required: "Contact name is required" }}
            error={addClientForm.formState.errors.contact}
            placeholder="e.g. Maria Lopez"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <InputFields
            label="Phone"
            fieldName="phone"
            control={addClientForm.control}
            placeholder="(312) 555-0148"
          />

          <InputFields
            label="Email"
            fieldName="email"
            control={addClientForm.control}
            type="email"
            placeholder="name@company.com"
          />
        </div>

        <ButtonContainer>
          <ActionButton
            label="Cancel"
            variant="secondary"
            onClick={() => setAddClientOpen(false)}
          />
          <ActionButton label="Add client" type="submit" />
        </ButtonContainer>
      </form>
    </div>
  )
}
