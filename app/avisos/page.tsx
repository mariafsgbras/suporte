import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { hasPermission } from '@/config/permissions';
import AvisosClient from './AvisosClient';

export default async function AvisosPage() {
  const session = await getServerSession(authOptions);

  if (!session) {
    redirect('/login');
  }

  if (!hasPermission(session.user.role, 'avisos')) {
    redirect('/chamados');
  }

  return <AvisosClient />;
}
