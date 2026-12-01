import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';
const db = new PrismaClient();
async function main() {
  const password = await bcrypt.hash('Admin@123',12);
  await db.user.upsert({where:{email:'admin@example.com'},update:{},create:{
    name:'System Administrator Account',email:'admin@example.com',password,
    address:'Administration Office',role:'ADMIN'
  }});
}
main().finally(()=>db.$disconnect());
