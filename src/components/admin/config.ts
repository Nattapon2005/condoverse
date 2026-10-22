import { projectDetails, roomDetails } from "./detail-fields";
export type Field = {
  key: string;
  label: string;
  kind?: "text" | "number" | "textarea" | "checkbox" | "select" | "json" | "date" | "checks";
  options?: string[];
  relation?: string;
  required?: boolean;
  default?: unknown;
};
export type CollectionConfig = {
  title: string;
  description: string;
  columns: string[];
  fields: Field[];
};
const model: Field = {
  key: "modelAssetId",
  label: "3D model",
  kind: "select",
  relation: "models",
};
const description: Field = {
  key: "description",
  label: "Description",
  kind: "textarea",
  default: "",
};
const published: Field = {
  key: "published",
  label: "Published to customers",
  kind: "checkbox",
  default: false,
};
const status: Field = {
  key: "status",
  label: "Status",
  kind: "select",
  options: ["ACTIVE", "ARCHIVED"],
  default: "ACTIVE",
};
export const configs: Record<string, CollectionConfig> = {
  projects: {
    title: "Projects",
    description: "Create extraordinary addresses. Publish them to the world.",
    columns: [
      "name",
      "province",
      "country",
      "startingPrice",
      "listingType",
      "quality",
      "published",
      "status",
    ],
    fields: [
      { key: "name", label: "Project name", required: true },
      { key: "slug", label: "URL slug", required: true },
      description,
      { key: "address", label: "Address", required: true },
      { key: "district", label: "District", required: true },
      { key: "province", label: "City / Province", required: true },
      { key: "country", label: "Country", required: true },
      { key: "subdistrict", label: "Subdistrict", required: true },
      { key: "postalCode", label: "Postal code", required: true },
      { key: "contactName", label: "Contact name" },
      { key: "contactPhone", label: "Contact phone" },
      ...projectDetails,
      { key: "latitude", label: "Latitude", kind: "number", required: true },
      {
        key: "longitude",
        label: "Longitude",
        kind: "number",
        required: true,
      },
      {
        key: "startingPrice",
        label: "Starting price (THB)",
        kind: "number",
        default: 3200000,
      },
      {
        key: "coverImage",
        label: "Cover image URL",
        required: true,
        default: "/images/residence.jpg",
      },
      {
        key: "gallery",
        label: "Gallery image URLs (JSON array)",
        kind: "json",
        default: [],
      },
      {
        key: "amenities",
        label: "Amenities (JSON array)",
        kind: "json",
        default: [],
      },
      {
        key: "sequence",
        label: "Image sequence configuration (JSON)",
        kind: "json",
        default: null,
      },
      published,
      status,
    ],
  },
  buildings: {
    title: "Buildings",
    description:
      "Connect each building to its project and architectural model.",
    columns: ["name", "projectId", "floorCount", "modelAssetId", "status"],
    fields: [
      {
        key: "projectId",
        label: "Project",
        kind: "select",
        relation: "projects",
        required: true,
      },
      { key: "name", label: "Building name", required: true },
      { key: "slug", label: "Building slug", required: true },
      description,
      {
        key: "floorCount",
        label: "Number of floors",
        kind: "number",
        default: 12,
      },
      model,
      status,
    ],
  },
  floors: {
    title: "Floors",
    description: "Organise floor levels and associate cutaway models.",
    columns: ["name", "buildingId", "floorNumber", "modelAssetId"],
    fields: [
      {
        key: "buildingId",
        label: "Building",
        kind: "select",
        relation: "buildings",
        required: true,
      },
      { key: "floorNumber", label: "Floor number", kind: "number", default: 1 },
      { key: "name", label: "Floor name", required: true },
      model,
    ],
  },
  rooms: {
    title: "Residences",
    description:
      "Live availability, pricing, and the details that make a home.",
    columns: [
      "roomNumber",
      "floorId",
      "roomTypeId",
      "price",
      "status",
      "published",
    ],
    fields: [
      {
        key: "floorId",
        label: "Floor",
        kind: "select",
        relation: "floors",
        required: true,
      },
      {
        key: "roomTypeId",
        label: "Room type",
        kind: "select",
        relation: "room-types",
        required: true,
      },
      { key: "roomNumber", label: "Room number", required: true },
      { key: "price", label: "Price (THB)", kind: "number", default: 3200000 },
      ...roomDetails,
      {
        key: "status",
        label: "Availability",
        kind: "select",
        options: ["AVAILABLE", "RESERVED", "SOLD", "MAINTENANCE", "HIDDEN"],
        default: "AVAILABLE",
      },
      { key: "direction", label: "Direction", default: "East" },
      {
        key: "viewDescription",
        label: "View description",
        default: "City view",
      },
      { ...published, default: true },
      {
        key: "gallery",
        label: "Gallery URLs (JSON array)",
        kind: "json",
        default: [],
      },
      {
        key: "panoramas",
        label: "360° scenes and hotspots (JSON array)",
        kind: "json",
        default: [],
      },
    ],
  },
  "room-types": {
    title: "Room types",
    description: "Reusable layouts and models, individual residences.",
    columns: ["name", "bedrooms", "bathrooms", "sizeSqm", "modelAssetId"],
    fields: [
      { key: "name", label: "Type name", required: true },
      description,
      { key: "bedrooms", label: "Bedrooms", kind: "number", default: 1 },
      { key: "bathrooms", label: "Bathrooms", kind: "number", default: 1 },
      { key: "sizeSqm", label: "Area (m²)", kind: "number", default: 35 },
      model,
      {
        key: "floorPlanAssetId",
        label: "Floor plan image",
        kind: "select",
        relation: "images",
      },
      {
        key: "gallery",
        label: "Gallery URLs (JSON array)",
        kind: "json",
        default: [],
      },
      {
        key: "hotspots",
        label: "Room hotspots (JSON array)",
        kind: "json",
        default: [],
      },
    ],
  },
  assets: {
    title: "Asset library",
    description:
      "Architecture, imagery, and immersive experiences in one place.",
    columns: ["name", "type", "url", "projectId"],
    fields: [
      { key: "name", label: "Asset name", required: true },
      {
        key: "type",
        label: "Asset type",
        kind: "select",
        options: [
          "IMAGE",
          "GLB",
          "GLTF",
          "PANORAMA",
          "FLOOR_PLAN",
          "SEQUENCE",
          "VIDEO",
          "TEXTURE",
        ],
        default: "IMAGE",
      },
      { key: "url", label: "Local path or HTTPS URL", required: true },
      {
        key: "projectId",
        label: "Project (optional)",
        kind: "select",
        relation: "projects",
      },
      { key: "metadata", label: "Metadata (JSON)", kind: "json", default: {} },
    ],
  },
  mappings: {
    title: "Model mapping",
    description: "Connect imported model nodes to real floors and residences.",
    columns: ["assetId", "nodeName", "floorId", "roomId"],
    fields: [
      {
        key: "assetId",
        label: "Model asset",
        kind: "select",
        relation: "models",
        required: true,
      },
      {
        key: "nodeName",
        label: "GLB scene node",
        kind: "select",
        relation: "nodes",
        required: true,
      },
      {
        key: "floorId",
        label: "Map to floor (choose floor OR room)",
        kind: "select",
        relation: "floors",
      },
      {
        key: "roomId",
        label: "Map to residence",
        kind: "select",
        relation: "rooms",
      },
    ],
  },
  bookings: {
    title: "Reservations",
    description: "Review the next chapter for each future resident.",
    columns: ["customer", "residence", "transactionType", "price", "createdAt", "status"],
    fields: [],
  },
  users: {
    title: "People",
    description: "Customer profiles and reservation histories.",
    columns: ["name", "email", "phone", "role", "bookingCount", "createdAt"],
    fields: [],
  },
};
export type RecordData = Record<string, unknown> & { id: string };
export type Lookup = {
  id: string;
  name: string;
  metadata?: { nodes?: string[] } | null;
};
export type Lookups = Record<string, Lookup[]>;
