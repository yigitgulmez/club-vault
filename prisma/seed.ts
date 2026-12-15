// ClubVault seed script — idempotent (upsert). Çalıştırma: `bun run db:seed`
import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaClient } from "@prisma/client";

// Bun runtime global'i (ayrı @types/bun bağımlılığı gerektirmemesi için minimal tip).
declare const Bun: {
  password: {
    hash(
      password: string,
      options: { algorithm: "argon2id" | "argon2i" | "argon2d" },
    ): Promise<string>;
  };
};

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL ortam değişkeni tanımlı değil.");
}

const prisma = new PrismaClient({
  adapter: new PrismaNeon({ connectionString }),
});

const ADMIN_EMAIL = "admin@clubvault.edu.tr";
// Üretimde mutlaka SEED_ADMIN_PASSWORD ile değiştirin.
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD ?? "Admin123!ChangeMe";

const clubs = [
  {
    name: "Yazılım Kulübü",
    description: "Yazılım geliştirme ve donanım projeleri kulübü.",
    equipment: [
      { name: "Raspberry Pi 5", serialNumber: "YZL-RPI-001", description: "8GB RAM geliştirme kartı" },
      { name: "Arduino Uno R4", serialNumber: "YZL-ARD-001", description: "Mikrodenetleyici kartı" },
      { name: "Logitech Web Kamerası", serialNumber: "YZL-CAM-001", description: "1080p USB kamera" },
    ],
  },
  {
    name: "Robotik Kulübü",
    description: "Robot tasarımı ve otomasyon kulübü.",
    equipment: [
      { name: "3D Yazıcı (Ender 3)", serialNumber: "ROB-3DP-001", description: "FDM 3D yazıcı" },
      { name: "Servo Motor Seti", serialNumber: "ROB-SRV-001", description: "10'lu SG90 servo seti" },
      { name: "Lehim İstasyonu", serialNumber: "ROB-SLD-001", description: "Sıcaklık ayarlı lehim istasyonu" },
    ],
  },
];

async function main() {
  const passwordHash = await Bun.password.hash(ADMIN_PASSWORD, {
    algorithm: "argon2id",
  });

  // update boş: tekrar çalıştırmada mevcut admin şifresi ezilmez.
  const admin = await prisma.user.upsert({
    where: { email: ADMIN_EMAIL },
    update: {},
    create: {
      firstName: "Sistem",
      lastName: "Yöneticisi",
      email: ADMIN_EMAIL,
      passwordHash,
      role: "ADMIN",
    },
  });
  console.log(`Admin hazır: ${admin.email}`);

  for (const { equipment, ...clubData } of clubs) {
    const club = await prisma.club.upsert({
      where: { name: clubData.name },
      update: { description: clubData.description },
      create: clubData,
    });

    for (const item of equipment) {
      // Ödünçteki ekipmanın status'ü tekrar çalıştırmada bozulmasın diye update'te status yok.
      await prisma.equipment.upsert({
        where: { serialNumber: item.serialNumber },
        update: { name: item.name, description: item.description, clubId: club.id },
        create: { ...item, clubId: club.id },
      });
    }
    console.log(`Kulüp hazır: ${club.name} (${equipment.length} ekipman)`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
