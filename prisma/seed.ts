import "dotenv/config";
import { PrismaClient, RoomStatus } from "@prisma/client";
import { hash } from "bcryptjs";
const db = new PrismaClient();
async function main() {
  if (process.env.NODE_ENV === "production")
    throw new Error("Development seed is disabled in production.");
  for (const [email, password, role, name] of [
    [
      process.env.SEED_ADMIN_EMAIL,
      process.env.SEED_ADMIN_PASSWORD,
      "ADMIN",
      "CondoVerse Studio",
    ],
    [
      process.env.SEED_USER_EMAIL,
      process.env.SEED_USER_PASSWORD,
      "USER",
      "Alex Morgan",
    ],
  ] as const) {
    if (email && password) {
      if (password.length < 14)
        throw new Error("Seed passwords must contain at least 14 characters.");
      await db.user.upsert({
        where: { email },
        update: {},
        create: { email, passwordHash: await hash(password, 12), role, name },
      });
    }
  }
  const roomAsset = await db.asset.upsert({
    where: { id: "sample-room-model" },
    update: {},
    create: {
      id: "sample-room-model",
      name: "Residence Type A · sample GLB",
      type: "GLB",
      url: "/models/rooms/type-a.glb",
      metadata: {
        sample: true,
        nodes: [
          "Architecture",
          "Living",
          "Bedroom",
          "Kitchen",
          "Bathroom",
          "Balcony",
          "Furniture",
        ],
      },
    },
  });
  const types = [];
  for (const [i, name, bedrooms, bathrooms, sizeSqm] of [
    [0, "Type A · One bedroom", 1, 1, 35],
    [1, "Type B · One bedroom plus", 1, 1, 44],
    [2, "Type C · Two bedroom", 2, 2, 58],
  ] as const) {
    types.push(
      await db.roomType.upsert({
        where: { id: `type-${i}` },
        update: {},
        create: {
          id: `type-${i}`,
          name,
          bedrooms,
          bathrooms,
          sizeSqm,
          description:
            "Thoughtfully proportioned spaces, natural oak finishes, and floor-to-ceiling glazing. Sample layouts are illustrative.",
          modelAssetId: roomAsset.id,
          hotspots: [
            { label: "Living Room", position: [-1, 1, 1] },
            { label: "Bedroom", position: [2, 1, -1.5] },
            { label: "Kitchen", position: [-2, 1, -2] },
            { label: "Bathroom", position: [2, 1, 2] },
            { label: "Balcony", position: [0, 1, -3.5] },
          ],
        },
      }),
    );
  }
  const locations = [
    {
      slug: "condoverse-residence",
      name: "CondoVerse Residence",
      province: "Bangkok",
      country: "Thailand",
      district: "Sukhumvit",
      latitude: 13.736,
      longitude: 100.568,
      startingPrice: 3200000,
    },
    {
      slug: "the-park-residence",
      name: "The Park Residence",
      province: "Bangkok",
      country: "Thailand",
      district: "Lumphini",
      latitude: 13.729,
      longitude: 100.54,
      startingPrice: 4800000,
    },
    {
      slug: "the-straits",
      name: "The Straits Residences",
      province: "Singapore",
      country: "Singapore",
      district: "Marina Bay",
      latitude: 1.283,
      longitude: 103.86,
      startingPrice: 12500000,
    },
    {
      slug: "aoyama-house",
      name: "Aoyama House",
      province: "Tokyo",
      country: "Japan",
      district: "Minato",
      latitude: 35.665,
      longitude: 139.72,
      startingPrice: 8900000,
    },
    {
      slug: "seoul-garden",
      name: "Seoul Garden",
      province: "Seoul",
      country: "South Korea",
      district: "Seongdong",
      latitude: 37.544,
      longitude: 127.044,
      startingPrice: 6900000,
    },
  ];
  for (const [index, data] of locations.entries()) {
    const p = await db.project.upsert({
      where: { slug: data.slug },
      update: {},
      create: {
        ...data,
        description:
          "A quieter perspective on city living. Beautifully considered residences bring together enduring architecture, open green spaces, and the everyday pleasures of a connected neighbourhood.",
        address: `${data.district}, ${data.province}`,
        coverImage: "/images/residence.jpg",
        gallery: ["/images/residence.jpg"],
        amenities: [
          "Rooftop pool",
          "Private gardens",
          "Fitness studio",
          "Residents’ lounge",
          "24-hour security",
          "EV charging",
        ],
        published: true,
      },
    });
    const asset = await db.asset.upsert({
      where: { id: `building-model-${index}` },
      update: {},
      create: {
        id: `building-model-${index}`,
        name: `${p.name} · sample building`,
        projectId: p.id,
        type: "GLB",
        url: "/models/buildings/residence.glb",
        metadata: {
          sample: true,
          nodes: [
            "Exterior",
            "Lobby",
            "Roof",
            "Landscape",
            ...Array.from(
              { length: 12 },
              (_, i) => `Floor_${String(i + 1).padStart(2, "0")}`,
            ),
          ],
        },
      },
    });
    const b = await db.building.upsert({
      where: { projectId_slug: { projectId: p.id, slug: "building-a" } },
      update: {},
      create: {
        projectId: p.id,
        slug: "building-a",
        name: "Building A",
        description:
          "Twelve floors of considered living, framed by generous balconies.",
        floorCount: 12,
        modelAssetId: asset.id,
      },
    });
    for (let n = 1; n <= 12; n++) {
      const f = await db.floor.upsert({
        where: { buildingId_floorNumber: { buildingId: b.id, floorNumber: n } },
        update: {},
        create: {
          buildingId: b.id,
          floorNumber: n,
          name: `Floor ${String(n).padStart(2, "0")}`,
        },
      });
      await db.modelMapping.upsert({
        where: {
          assetId_nodeName: {
            assetId: asset.id,
            nodeName: `Floor_${String(n).padStart(2, "0")}`,
          },
        },
        update: {},
        create: {
          assetId: asset.id,
          nodeName: `Floor_${String(n).padStart(2, "0")}`,
          floorId: f.id,
        },
      });
      for (let r = 1; r <= 6; r++) {
        const roomNumber = `${String(n).padStart(2, "0")}${String(r).padStart(2, "0")}`;
        const status: RoomStatus =
          (n + r) % 7 === 0
            ? "SOLD"
            : (n + r) % 5 === 0
              ? "RESERVED"
              : "AVAILABLE";
        const room = await db.room.upsert({
          where: { floorId_roomNumber: { floorId: f.id, roomNumber } },
          update: {},
          create: {
            floorId: f.id,
            roomNumber,
            roomTypeId: types[(r - 1) % 3].id,
            price:
              data.startingPrice + ((r - 1) % 3) * 1400000 + (n - 1) * 45000,
            status,
            direction: r % 2 ? "East" : "West",
            viewDescription:
              r % 2 ? "Open city and garden views" : "Sunset over the skyline",
            panoramas: [
              {
                name: "Living Room",
                url: "/panoramas/sample-living.jpg",
                hotspots: [
                  { label: "Bedroom", target: "Bedroom", position: [3, 0, -3] },
                ],
              },
              {
                name: "Bedroom",
                url: "/panoramas/sample-bedroom.jpg",
                hotspots: [
                  {
                    label: "Living Room",
                    target: "Living Room",
                    position: [-3, 0, 3],
                  },
                ],
              },
            ],
          },
        });
        await db.modelMapping.upsert({
          where: {
            assetId_nodeName: {
              assetId: asset.id,
              nodeName: `Room_${roomNumber}`,
            },
          },
          update: {},
          create: {
            assetId: asset.id,
            nodeName: `Room_${roomNumber}`,
            roomId: room.id,
          },
        });
      }
    }
  }
  console.log(
    "Seed complete: 5 projects, 60 floors, 360 rooms. Existing records were preserved.",
  );
}
main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
