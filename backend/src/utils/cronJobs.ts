import cron from 'node-cron';
import prisma from '../prisma';
import { sendNotification } from './notification';
import { addDays, differenceInDays, isAfter, isBefore, startOfDay } from 'date-fns';

const REMINDER_DAYS_BEFORE = 15;

export async function checkUpcomingHealthPlans() {
  console.log('🔍 检查即将到期的疫苗和体检计划...');
  
  const today = startOfDay(new Date());
  const reminderDate = addDays(today, REMINDER_DAYS_BEFORE);
  
  try {
    const upcomingVaccinations = await prisma.vaccination.findMany({
      where: {
        status: { in: ['PENDING', 'SCHEDULED'] },
        reminderSent: false,
        scheduledDate: {
          gte: today,
          lte: reminderDate,
        },
      },
      include: {
        pet: {
          include: {
            owner: { select: { id: true, name: true } },
          },
        },
      },
    });

    for (const vac of upcomingVaccinations) {
      if (!vac.pet.ownerId) continue;
      
      const daysLeft = differenceInDays(vac.scheduledDate, today);
      
      await sendNotification(
        vac.pet.ownerId,
        'VACCINE_REMINDER',
        '疫苗接种提醒',
        `您的宠物 ${vac.pet.name} 的 ${vac.vaccineName} 疫苗还有 ${daysLeft} 天到期，请及时预约接种。`,
        vac.petId,
        'PET'
      );
      
      await prisma.vaccination.update({
        where: { id: vac.id },
        data: { reminderSent: true },
      });
      
      console.log(`✅ 已发送疫苗提醒: ${vac.pet.name} - ${vac.vaccineName}`);
    }

    const upcomingCheckups = await prisma.checkup.findMany({
      where: {
        status: { in: ['PENDING', 'SCHEDULED'] },
        reminderSent: false,
        scheduledDate: {
          gte: today,
          lte: reminderDate,
        },
      },
      include: {
        pet: {
          include: {
            owner: { select: { id: true, name: true } },
          },
        },
      },
    });

    for (const checkup of upcomingCheckups) {
      if (!checkup.pet.ownerId) continue;
      
      const daysLeft = differenceInDays(checkup.scheduledDate, today);
      
      await sendNotification(
        checkup.pet.ownerId,
        'CHECKUP_REMINDER',
        '体检提醒',
        `您的宠物 ${checkup.pet.name} 的 ${checkup.checkupType} 体检还有 ${daysLeft} 天到期，请及时预约。`,
        checkup.petId,
        'PET'
      );
      
      await prisma.checkup.update({
        where: { id: checkup.id },
        data: { reminderSent: true },
      });
      
      console.log(`✅ 已发送体检提醒: ${checkup.pet.name} - ${checkup.checkupType}`);
    }

    console.log(`📊 本次检查完成：发送了 ${upcomingVaccinations.length} 条疫苗提醒和 ${upcomingCheckups.length} 条体检提醒`);
    
  } catch (error) {
    console.error('❌ 检查健康计划时出错:', error);
  }
}

export function startCronJobs() {
  console.log('⏰ 定时任务已启动');
  
  cron.schedule('0 9 * * *', () => {
    console.log('🌅 每日健康检查任务开始执行 (09:00)');
    checkUpcomingHealthPlans();
  });

  console.log('✅ 每日疫苗/体检提醒已设置 (每天 09:00 执行)');
}
