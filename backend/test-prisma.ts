import prisma from './src/prisma';

async function test() {
  console.log('测试Prisma连接...');
  try {
    const userCount = await prisma.user.count();
    console.log('用户数量:', userCount);
    
    console.log('创建测试用户...');
    const user = await prisma.user.create({
      data: {
        email: 'prisma-test@example.com',
        passwordHash: 'test-hash',
        name: 'Prisma测试用户',
        role: 'OWNER',
      },
    });
    console.log('创建成功:', user);
    
    console.log('创建测试宠物...');
    const pet = await prisma.pet.create({
      data: {
        ownerId: user.id,
        name: '旺财',
        species: 'DOG',
        breed: '金毛',
        gender: 'MALE',
        birthDate: new Date('2023-01-15'),
      },
    });
    console.log('创建宠物成功:', pet);
    
    console.log('✅ Prisma测试通过!');
  } catch (error) {
    console.error('❌ Prisma测试失败:', error);
  } finally {
    await prisma.$disconnect();
  }
}

test();
