import prisma from '../prisma';
import { NotificationType } from '@prisma/client';

export async function sendNotification(
  userId: number,
  type: NotificationType,
  title: string,
  message: string,
  relatedId?: number,
  relatedType?: string
) {
  return prisma.notification.create({
    data: {
      userId,
      type,
      title,
      message,
      relatedId,
      relatedType,
    },
  });
}

export async function broadcastToAdmins(
  type: NotificationType,
  title: string,
  message: string,
  relatedId?: number
) {
  const admins = await prisma.user.findMany({
    where: { role: 'ADMIN' },
    select: { id: true },
  });

  return Promise.all(
    admins.map((admin) =>
      sendNotification(admin.id, type, title, message, relatedId, 'ADMIN')
    )
  );
}
