"use client";

import React, { useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { HiPlus, HiChevronLeft } from "react-icons/hi2";
import DynamicTabs from "@/components/DynamicTabs/DynamicTabs";
import DynamicTable from "@/components/DynamicTable/DynamicTable";
import FilterBar from "@/components/filterBar/filterBar";
import Card from "@/components/card/Card";
import SelectFields from "@/components/SelectFields";
import ModalButton from "@/components/modalButton/modalButton";
import ActionButton from "@/components/actionButton";
import { useJobs } from "@/context/JobsContext";
import clientsData from "@/data/clients.json";
import cn from "@/components/cn";
import { AddClientInputs, ClientItem } from "@/types/ClientsScreens";
import Clientform from "@/components/form-components/Clientform";

interface FilterFormInputs {
  services: string;
  portal: string;
}

const PortalBadge = ({ value }: { value: string }) => {
  let colorClass = "bg-slate-100 text-slate-600 border border-slate-200/60";
  if (value === "Active") {
    colorClass = "bg-emerald-50 text-emerald-600 border border-emerald-100";
  } else if (value === "Invited") {
    colorClass = "bg-amber-50 text-amber-600 border border-amber-100";
  } else if (value === "Not set up") {
    colorClass = "bg-sky-50 text-sky-600 border border-sky-100";
  }
  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold",
        colorClass
      )}
    >
      {value}
    </span>
  );
};

export default function ClientsPage() {
  const { showNotification } = useJobs();

  // Master list of clients
  const [clients, setClients] = useState<ClientItem[]>(
    clientsData.clients as ClientItem[]
  );

  // Detail view state: null for list view, string (id) for detail view
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);

  // Search, pagination and modal state
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const rowsPerPage = 5;
  const [addClientOpen, setAddClientOpen] = useState(false);

  // Forms
  const filters = useForm<FilterFormInputs>({
    defaultValues: { services: "", portal: "" },
  });
  const filterValues = useWatch({ control: filters.control });

  const addClientForm = useForm<AddClientInputs>({
    defaultValues: {
      name: "",
      contact: "",
      phone: "",
      email: "",
    },
  });

  // Selected client for detail view
  const selectedClient = useMemo(() => {
    if (!selectedClientId) return null;
    return clients.find((c) => c.id === selectedClientId) || null;
  }, [clients, selectedClientId]);

  // Detail view form state
  const [detailOrg, setDetailOrg] = useState("");
  const [detailContact, setDetailContact] = useState("");
  const [detailAddress, setDetailAddress] = useState("");
  const [detailPhone, setDetailPhone] = useState("");

  // Detail view portal state
  const [portalUsername, setPortalUsername] = useState("");
  const [portalPassword, setPortalPassword] = useState("");
  const [portalAddress, setPortalAddress] = useState("");
  const [portalPhone, setPortalPhone] = useState("");
  const [portalClientInfo, setPortalClientInfo] = useState("Always On");
  const [portalBuildings, setPortalBuildings] = useState("Always On");
  const [roofingToggle, setRoofingToggle] = useState(true);
  const [hvacToggle, setHvacToggle] = useState(false);

  // Custodian login state
  const [custodianUsername, setCustodianUsername] = useState("");
  const [custodianPassword, setCustodianPassword] = useState("");

  const handleOpenDetail = (client: ClientItem) => {
    setSelectedClientId(client.id);
    setDetailOrg(client.portalLogin?.username || client.name);
    setDetailContact(client.contact);
    setDetailAddress(client.address);
    setDetailPhone(client.phone);

    setPortalUsername(client.portalLogin?.username || client.name);
    setPortalPassword(client.portalLogin?.password || client.contact);
    setPortalAddress(client.portalLogin?.address || client.address);
    setPortalPhone(client.portalLogin?.phone || client.phone);
    setPortalClientInfo(client.portalLogin?.clientInfo || "Always On");
    setPortalBuildings(client.portalLogin?.buildings || "Always On");
    setRoofingToggle(client.portalLogin?.roofing ?? true);
    setHvacToggle(client.portalLogin?.hvac ?? false);

    setCustodianUsername(client.custodianLogin?.username || client.name);
    setCustodianPassword(client.custodianLogin?.password || client.contact);
  };

  // Filter dropdown options
  const serviceOptions = useMemo(() => {
    return clientsData.serviceFilters.map((s) => ({ label: s, value: s }));
  }, []);

  const portalOptions = useMemo(() => {
    return clientsData.portalFilters.map((p) => ({ label: p, value: p }));
  }, []);

  // Filtered clients list
  const baseFiltered = useMemo(() => {
    return clients.filter((c) => {
      const matchesService =
        !filterValues.services ||
        c.services.toLowerCase().includes(filterValues.services.toLowerCase());
      const matchesPortal =
        !filterValues.portal || c.portal === filterValues.portal;
      const matchesQuery =
        !query ||
        `${c.name} ${c.contact} ${c.address}`
          .toLowerCase()
          .includes(query.toLowerCase());

      return matchesService && matchesPortal && matchesQuery;
    });
  }, [clients, filterValues.services, filterValues.portal, query]);

  // Handle Add Client submit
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

  // Handle Save in Detail View
  const handleSaveDetail = () => {
    if (!selectedClient) return;
    setClients((prev) =>
      prev.map((c) =>
        c.id === selectedClient.id
          ? {
              ...c,
              contact: detailContact || c.contact,
              address: detailAddress || c.address,
              phone: detailPhone || c.phone,
            }
          : c
      )
    );
    showNotification({
      status: "success",
      title: "Client saved",
      message: `${selectedClient.name} profile has been updated.`,
    });
  };

  // Handle Archive toggle
  const handleToggleArchive = (client: ClientItem) => {
    const nextStatus = client.status === "Active" ? "Archived" : "Active";
    setClients((prev) =>
      prev.map((c) => (c.id === client.id ? { ...c, status: nextStatus } : c))
    );
    showNotification({
      status: "info",
      title:
        nextStatus === "Archived" ? "Client archived" : "Client restored",
      message: `${client.name} is now ${nextStatus.toLowerCase()}.`,
    });
    if (selectedClientId === client.id) {
      setSelectedClientId(null);
    }
  };

  // ----------------------------------------------------
  // SCREEN 2: CLIENT DETAILS VIEW (Harbor Group)
  // ----------------------------------------------------
  if (selectedClient) {
    const linkedBuildingsList = selectedClient.linkedBuildings || [
      {
        name: "Harbor Bistro Punch Merchant",
        sqFt: "3,100",
        type: "Roofing",
        openJobs: 0,
      },
      {
        name: "Harbor Annex",
        sqFt: "2,900",
        type: "Roofing",
        openJobs: 1,
      },
      {
        name: "Harbor",
        sqFt: "2,400",
        type: "Roofing",
        openJobs: 1,
      },
    ];

    return (
      <div className="mx-auto min-w-0 max-w-[1400px] p-4 sm:p-6 lg:p-8 space-y-6">
        {/* Navigation back and header */}
        <div>
          <button
            type="button"
            onClick={() => setSelectedClientId(null)}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0ea5e9] hover:text-[#0284c7] transition-colors cursor-pointer group mb-2"
          >
            <HiChevronLeft className="size-4 stroke-[2.5] group-hover:-translate-x-0.5 transition-transform" />
            <span>Back to Client</span>
          </button>

          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
                {selectedClient.name}
              </h1>
              <p className="mt-1 text-sm text-slate-500 font-medium">
                Save the profile first; link buildings and set up logins when ready.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <ActionButton
                label={
                  selectedClient.status === "Active"
                    ? "Archive building"
                    : "Unarchive client"
                }
                variant="danger"
                className="rounded-full shadow-sm"
                onClick={() => handleToggleArchive(selectedClient)}
              />
              <ActionButton
                label="Save"
                variant="primary"
                className="rounded-full shadow-sm px-6"
                onClick={handleSaveDetail}
              />
            </div>
          </div>
        </div>

        {/* Two-column layout matching Screenshot 2 */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Client profile + Linked buildings */}
          <div className="lg:col-span-6 space-y-6">
            {/* Card 1: Client profile */}
            <Card padding="p-6 sm:p-7" className="rounded-3xl border border-slate-200/80 bg-white shadow-sm">
              <h2 className="text-base font-bold text-slate-900 mb-4">
                Client profile
              </h2>

              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                      Organization
                    </label>
                    <input
                      type="text"
                      value={detailOrg}
                      onChange={(e) => setDetailOrg(e.target.value)}
                      className="w-full rounded-2xl bg-[#f4f7fb] border border-transparent focus:border-[#38bdf8] focus:bg-white focus:outline-none p-3.5 text-sm font-medium text-slate-800 transition-all"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                      Primary contact
                    </label>
                    <input
                      type="text"
                      value={detailContact}
                      onChange={(e) => setDetailContact(e.target.value)}
                      className="w-full rounded-2xl bg-[#f4f7fb] border border-transparent focus:border-[#38bdf8] focus:bg-white focus:outline-none p-3.5 text-sm font-medium text-slate-800 transition-all"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                      Address
                    </label>
                    <input
                      type="text"
                      value={detailAddress}
                      onChange={(e) => setDetailAddress(e.target.value)}
                      className="w-full rounded-2xl bg-[#f4f7fb] border border-transparent focus:border-[#38bdf8] focus:bg-white focus:outline-none p-3.5 text-sm font-medium text-slate-800 transition-all"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                      Phone
                    </label>
                    <input
                      type="text"
                      value={detailPhone}
                      onChange={(e) => setDetailPhone(e.target.value)}
                      className="w-full rounded-2xl bg-[#f4f7fb] border border-transparent focus:border-[#38bdf8] focus:bg-white focus:outline-none p-3.5 text-sm font-medium text-slate-800 transition-all"
                    />
                  </div>
                </div>
              </div>
            </Card>

            {/* Card 2: Linked buildings */}
            <Card padding="p-6 sm:p-7" className="rounded-3xl border border-slate-200/80 bg-white shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-bold text-slate-900">
                  Linked buildings
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    showNotification({
                      status: "info",
                      title: "Add Section",
                      message: "Add section dialog triggered.",
                    });
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-sky-50 text-[#0ea5e9] hover:bg-sky-100 px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <HiPlus className="size-3.5 stroke-[2.5]" />
                  <span>Add section</span>
                </button>
              </div>

              {/* Linked buildings table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100">
                      <th className="py-3 px-4 text-[11px] font-bold tracking-wider text-slate-400 uppercase whitespace-nowrap">
                        Building
                      </th>
                      <th className="py-3 px-4 text-[11px] font-bold tracking-wider text-slate-400 uppercase whitespace-nowrap">
                        SQ FT
                      </th>
                      <th className="py-3 px-4 text-[11px] font-bold tracking-wider text-slate-400 uppercase whitespace-nowrap">
                        Type
                      </th>
                      <th className="py-3 px-4 text-[11px] font-bold tracking-wider text-slate-400 uppercase whitespace-nowrap">
                        OPEN JOBS
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {linkedBuildingsList.map((item, idx) => (
                      <tr
                        key={idx}
                        className="hover:bg-slate-50/70 transition-colors"
                      >
                        <td className="py-3.5 px-4 text-sm font-bold text-slate-900 whitespace-nowrap">
                          {item.name}
                        </td>
                        <td className="py-3.5 px-4 text-sm font-medium text-slate-700 whitespace-nowrap">
                          {item.sqFt}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold bg-sky-50 text-sky-600 border border-sky-100">
                            {item.type}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-sm font-medium text-slate-700 whitespace-nowrap">
                          {item.openJobs}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>

          {/* Right Column: Client portal login + Custodian login */}
          <div className="lg:col-span-6 space-y-6">
            {/* Card 1: Client portal login */}
            <Card padding="p-6 sm:p-7" className="rounded-3xl border border-slate-200/80 bg-white shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-bold text-slate-900">
                  Client portal login
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    showNotification({
                      status: "info",
                      title: "Add Section",
                      message: "Add section dialog triggered.",
                    });
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-sky-50 text-[#0ea5e9] hover:bg-sky-100 px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <HiPlus className="size-3.5 stroke-[2.5]" />
                  <span>Add section</span>
                </button>
              </div>

              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                      Username
                    </label>
                    <input
                      type="text"
                      value={portalUsername}
                      onChange={(e) => setPortalUsername(e.target.value)}
                      className="w-full rounded-2xl bg-[#f4f7fb] border border-transparent focus:border-[#38bdf8] focus:bg-white focus:outline-none p-3.5 text-sm font-medium text-slate-800 transition-all"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                      Password
                    </label>
                    <input
                      type="text"
                      value={portalPassword}
                      onChange={(e) => setPortalPassword(e.target.value)}
                      className="w-full rounded-2xl bg-[#f4f7fb] border border-transparent focus:border-[#38bdf8] focus:bg-white focus:outline-none p-3.5 text-sm font-medium text-slate-800 transition-all"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                      Address
                    </label>
                    <input
                      type="text"
                      value={portalAddress}
                      onChange={(e) => setPortalAddress(e.target.value)}
                      className="w-full rounded-2xl bg-[#f4f7fb] border border-transparent focus:border-[#38bdf8] focus:bg-white focus:outline-none p-3.5 text-sm font-medium text-slate-800 transition-all"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                      Phone
                    </label>
                    <input
                      type="text"
                      value={portalPhone}
                      onChange={(e) => setPortalPhone(e.target.value)}
                      className="w-full rounded-2xl bg-[#f4f7fb] border border-transparent focus:border-[#38bdf8] focus:bg-white focus:outline-none p-3.5 text-sm font-medium text-slate-800 transition-all"
                    />
                  </div>
                </div>

                {/* Dropdowns for Client Info & Buildings */}
                <div className="space-y-3 pt-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-slate-700">
                      Client Info
                    </span>
                    <select
                      value={portalClientInfo}
                      onChange={(e) => setPortalClientInfo(e.target.value)}
                      className="rounded-xl bg-[#f4f7fb] border-0 text-xs font-semibold text-slate-700 px-3 py-1.5 focus:ring-1 focus:ring-[#0ea5e9] cursor-pointer"
                    >
                      <option value="Always On">Always On ▾</option>
                      <option value="Restricted">Restricted ▾</option>
                      <option value="Off">Off ▾</option>
                    </select>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-slate-700">
                      Buildings
                    </span>
                    <select
                      value={portalBuildings}
                      onChange={(e) => setPortalBuildings(e.target.value)}
                      className="rounded-xl bg-[#f4f7fb] border-0 text-xs font-semibold text-slate-700 px-3 py-1.5 focus:ring-1 focus:ring-[#0ea5e9] cursor-pointer"
                    >
                      <option value="Always On">Always On ▾</option>
                      <option value="Restricted">Restricted ▾</option>
                      <option value="Off">Off ▾</option>
                    </select>
                  </div>

                  {/* Toggle: Roofing */}
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-sm font-medium text-slate-700">
                      Roofing
                    </span>
                    <button
                      type="button"
                      onClick={() => setRoofingToggle(!roofingToggle)}
                      className={cn(
                        "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none",
                        roofingToggle ? "bg-[#0ea5e9]" : "bg-slate-200"
                      )}
                    >
                      <span
                        className={cn(
                          "pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out",
                          roofingToggle ? "translate-x-5" : "translate-x-0"
                        )}
                      />
                    </button>
                  </div>

                  {/* Toggle: HVAC */}
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-slate-700">
                      HVAC
                    </span>
                    <button
                      type="button"
                      onClick={() => setHvacToggle(!hvacToggle)}
                      className={cn(
                        "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none",
                        hvacToggle ? "bg-[#0ea5e9]" : "bg-slate-200"
                      )}
                    >
                      <span
                        className={cn(
                          "pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out",
                          hvacToggle ? "translate-x-5" : "translate-x-0"
                        )}
                      />
                    </button>
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      showNotification({
                        status: "info",
                        title: "Reset Login",
                        message: "Reset login instructions sent to client.",
                      });
                    }}
                    className="w-full rounded-2xl border border-slate-300 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    Reset login
                  </button>
                </div>
              </div>
            </Card>

            {/* Card 2: Custodian login (optional) */}
            <Card padding="p-6 sm:p-7" className="rounded-3xl border border-slate-200/80 bg-white shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-bold text-slate-900">
                  Custodian login <span className="text-xs font-normal text-slate-400">(optional)</span>
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    showNotification({
                      status: "info",
                      title: "Add Section",
                      message: "Add section dialog triggered.",
                    });
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-sky-50 text-[#0ea5e9] hover:bg-sky-100 px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <HiPlus className="size-3.5 stroke-[2.5]" />
                  <span>Add section</span>
                </button>
              </div>

              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                      Username
                    </label>
                    <input
                      type="text"
                      value={custodianUsername}
                      onChange={(e) => setCustodianUsername(e.target.value)}
                      className="w-full rounded-2xl bg-[#f4f7fb] border border-transparent focus:border-[#38bdf8] focus:bg-white focus:outline-none p-3.5 text-sm font-medium text-slate-800 transition-all"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                      Password
                    </label>
                    <input
                      type="text"
                      value={custodianPassword}
                      onChange={(e) => setCustodianPassword(e.target.value)}
                      className="w-full rounded-2xl bg-[#f4f7fb] border border-transparent focus:border-[#38bdf8] focus:bg-white focus:outline-none p-3.5 text-sm font-medium text-slate-800 transition-all"
                    />
                  </div>
                </div>

                <div className="rounded-2xl bg-slate-50/90 p-4 border border-slate-100">
                  <p className="text-xs text-slate-500 leading-relaxed font-normal">
                    Separate from the client login. Both are disabled if the client is archived.
                  </p>
                </div>
              </div>
            </Card>
          </div>
        </div>
      </div>
    );
  }

  // ----------------------------------------------------
  // SCREEN 1: CLIENTS LIST VIEW
  // ----------------------------------------------------
  const ActionButtons = ({ id }: { id: ClientItem }) => {
    return (
      <div className="flex items-center justify-end gap-3">
        <button
          type="button"
          onClick={() => handleOpenDetail(id)}
          className="text-sm font-semibold text-[#0ea5e9] hover:text-[#0284c7] hover:underline cursor-pointer"
        >
          Open
        </button>
        <button
          type="button"
          onClick={() => handleToggleArchive(id)}
          className="text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
        >
          {id.status === "Active" ? "Archive" : "Unarchive"}
        </button>
      </div>
    );
  };

  // Plain function returning FilterBar + DynamicTable for one tab
  const renderTabContent = (rows: ClientItem[]) => {
    const tableData = rows.map((c) => ({
      ...c,
      clientDisplay: (
        <div>
          <div className="font-bold text-slate-900 leading-snug">{c.name}</div>
          <div className="text-xs text-slate-400 font-normal mt-0.5">
            {c.address}
          </div>
        </div>
      ),
      buildingsCount: c.buildings,
      portalDisplay: <PortalBadge value={c.portal} />,
    }));

    return (
      <div className="space-y-6">
        <Card padding="p-0" className="border-0 shadow-none bg-transparent">
          <FilterBar
            placeholder="Search clients or contacts"
            value={query}
            handleChange={(v) => {
              setQuery(v);
              setPage(0);
            }}
          >
            <SelectFields
              label="Services"
              fieldName="services"
              control={filters.control}
              variant="filter"
              placeholder="Services"
              options={serviceOptions}
            />

            <SelectFields
              label="Portal"
              fieldName="portal"
              control={filters.control}
              variant="filter"
              placeholder="Portal"
              options={portalOptions}
            />
          </FilterBar>
        </Card>

        <div className="mt-5 w-full min-w-0 overflow-hidden">
          <DynamicTable
            tableHeader={[ "CLIENT", "CONTACT", "BUILDINGS", "OPEN JOBS", "SERVICES", "PORTAL" ]}
            verifyParam={[ "clientDisplay", "contact", "buildingsCount", "openJobs", "services", "portalDisplay" ]}
            data={tableData.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)}
            Action={ActionButtons}
            actionText=""
            count={rows.length}
            page={page}
            rowsPerPage={rowsPerPage}
            onPageChange={setPage}
            fetchList={() => rows}
            itemLabel="clients"
          />
        </div>
      </div>
    );
  };

  const activeRows = baseFiltered.filter((c) => c.status === "Active");
  const archivedRows = baseFiltered.filter((c) => c.status === "Archived");

  const tabsConfig = [
    {
      title: "Active",
      count: clients.filter((c) => c.status === "Active").length,
      component: renderTabContent(activeRows),
    },
    {
      title: "Archived",
      count: clients.filter((c) => c.status === "Archived").length,
      component: renderTabContent(archivedRows),
    },
  ];

  return (
    <div className="mx-auto min-w-0 max-w-[1400px] p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Top Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
            Clients
          </h1>
          <p className="mt-1 text-sm text-slate-500 font-medium">
            Archived clients are hidden by default.
          </p>
        </div>

        {/* SCREEN 3: Add client Modal */}
        <div className="flex items-center gap-3">
          <ModalButton
            open={addClientOpen}
            setOpen={setAddClientOpen}
            title="Add client"
            trigger={
              <ActionButton
                icon={<HiPlus className="size-4 stroke-[2.5]" />}
                label="Add client"
                className="shadow-md"
              />
            }
          >
            <Clientform setClients={setClients} setAddClientOpen={setAddClientOpen} showNotification={showNotification} />
          </ModalButton>
        </div>
      </div>

      {/* DynamicTabs component used exactly like in jobs/page.tsx */}
      <DynamicTabs steps={tabsConfig} onChange={() => setPage(0)} />
    </div>
  );
}
