import { usePage } from '@inertiajs/react';
import { AppContent } from '@/components/app-content';
import { AppShell } from '@/components/app-shell';
import { AppSidebar } from '@/components/app-sidebar';
import { AppSidebarHeader } from '@/components/app-sidebar-header';
import { TenantMobileBottomNav } from '@/components/tenant-mobile-bottom-nav';
import { useTenantOrderNotifications } from '@/hooks/use-tenant-order-notifications';
import type { AppLayoutProps, User } from '@/types';

export default function AppSidebarLayout({
    children,
    breadcrumbs = [],
}: AppLayoutProps) {
    const page = usePage();
    const auth = page.props.auth as { user?: (User & { roles?: string[]; tenant_id?: number | null }) | null } | undefined;
    const isTenant = Boolean(auth?.user?.roles?.includes('tenant'));
    const tenantId = auth?.user?.tenant_id ?? null;

    useTenantOrderNotifications(isTenant, tenantId);

    return (
        <AppShell variant="sidebar">
            <AppSidebar />
            <AppContent
                variant="sidebar"
                className={`min-w-0 overflow-x-clip ${isTenant ? 'pb-20 md:pb-0' : ''}`}
            >
                <AppSidebarHeader breadcrumbs={breadcrumbs} />
                {children}
            </AppContent>
            {isTenant && <TenantMobileBottomNav />}
        </AppShell>
    );
}
