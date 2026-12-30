import { Link, usePage } from '@inertiajs/react';
import {
    ChefHat,
    LayoutDashboard,
    MoreHorizontal,
    QrCode,
    Settings,
    Star,
    Tags,
    Utensils,
} from 'lucide-react';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    categories as tenantCategoriesRoute,
    dashboard as tenantDashboardRoute,
    menus as tenantMenusRoute,
    orders as tenantOrdersRoute,
    ratings as tenantRatingsRoute,
    settings as tenantSettingsRoute,
    verifyPayment as tenantVerifyPaymentRoute,
} from '@/routes/tenant';

export function TenantMobileBottomNav() {
    const page = usePage();
    const url = page.url || '';
    const queueCount = Number(page.props.queueCount ?? 0);
    const verifyPaymentCount = Number(page.props.verifyPaymentCount ?? 0);

    const isActive = (path: string) => url === path || url.startsWith(`${path}?`) || url.startsWith(`${path}/`);
    const isMoreActive =
        isActive('/tenant/categories') ||
        isActive('/tenant/ratings') ||
        isActive('/tenant/settings');

    const items = [
        {
            label: 'Beranda',
            href: tenantDashboardRoute.url(),
            icon: LayoutDashboard,
            active: isActive('/tenant/dashboard'),
            badge: 0,
            badgeClass: '',
        },
        {
            label: 'Antrean',
            href: tenantOrdersRoute.url(),
            icon: ChefHat,
            active: isActive('/tenant/orders'),
            badge: queueCount,
            badgeClass: 'bg-amber-500 text-white',
        },
        {
            label: 'QR',
            href: tenantVerifyPaymentRoute.url(),
            icon: QrCode,
            active: isActive('/tenant/verify-payment'),
            badge: verifyPaymentCount,
            badgeClass: 'bg-emerald-600 text-white',
        },
        {
            label: 'Menu',
            href: tenantMenusRoute.url(),
            icon: Utensils,
            active: isActive('/tenant/menus'),
            badge: 0,
            badgeClass: '',
        },
    ];

    return (
        <nav
            aria-label="Navigasi Mobile Tenant"
            className="fixed inset-x-0 bottom-0 z-40 border-t border-border/80 bg-card/95 backdrop-blur-xl pb-[env(safe-area-inset-bottom)] md:hidden shadow-[0_-6px_24px_rgba(0,0,0,0.08)]"
        >
            <div className="grid grid-cols-5 h-16 items-center px-1">
                {items.map((item) => {
                    const Icon = item.icon;
                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            className={`relative flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl transition-all active:scale-95 ${
                                item.active
                                    ? 'text-primary'
                                    : 'text-muted-foreground hover:text-foreground'
                            }`}
                        >
                            <div
                                className={`relative flex h-7 w-11 items-center justify-center rounded-full transition-colors ${
                                    item.active ? 'bg-primary/12' : ''
                                }`}
                            >
                                <Icon className="h-4.5 w-4.5" />
                                {item.badge > 0 && (
                                    <span
                                        className={`absolute -top-1 -right-0.5 min-w-[17px] h-[17px] px-1 rounded-full text-[9px] font-black leading-none flex items-center justify-center shadow-xs ${item.badgeClass}`}
                                    >
                                        {item.badge > 99 ? '99+' : item.badge}
                                    </span>
                                )}
                            </div>
                            <span
                                className={`text-[10px] leading-none truncate max-w-full ${
                                    item.active ? 'font-extrabold' : 'font-semibold'
                                }`}
                            >
                                {item.label}
                            </span>
                        </Link>
                    );
                })}

                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <button
                            type="button"
                            className={`relative flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl transition-all active:scale-95 ${
                                isMoreActive
                                    ? 'text-primary'
                                    : 'text-muted-foreground hover:text-foreground'
                            }`}
                        >
                            <div
                                className={`flex h-7 w-11 items-center justify-center rounded-full transition-colors ${
                                    isMoreActive ? 'bg-primary/12' : ''
                                }`}
                            >
                                <MoreHorizontal className="h-4.5 w-4.5" />
                            </div>
                            <span
                                className={`text-[10px] leading-none ${
                                    isMoreActive ? 'font-extrabold' : 'font-semibold'
                                }`}
                            >
                                Lainnya
                            </span>
                        </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" side="top" sideOffset={10} className="w-52 rounded-xl">
                        <DropdownMenuItem asChild>
                            <Link href={tenantCategoriesRoute.url()} className="flex items-center gap-2.5 cursor-pointer py-2">
                                <Tags className="h-4 w-4 text-primary" />
                                <span className="font-semibold text-xs">Kategori Stand</span>
                            </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild>
                            <Link href={tenantRatingsRoute.url()} className="flex items-center gap-2.5 cursor-pointer py-2">
                                <Star className="h-4 w-4 text-amber-500" />
                                <span className="font-semibold text-xs">Rating &amp; Ulasan</span>
                            </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild>
                            <Link href={tenantSettingsRoute.url()} className="flex items-center gap-2.5 cursor-pointer py-2">
                                <Settings className="h-4 w-4 text-muted-foreground" />
                                <span className="font-semibold text-xs">Pengaturan Stand</span>
                            </Link>
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>
        </nav>
    );
}
