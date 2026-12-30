import { Head, Link } from '@inertiajs/react';
import {
    ArrowLeft,
    BellRing,
    CheckCircle2,
    Download,
    RefreshCw,
    ShieldCheck,
    Smartphone,
    Sparkles,
    Volume2,
    Zap,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

type LatestRelease = {
    id: number;
    version_name: string;
    version_code: number;
    release_notes: string | null;
    file_size: number;
    is_force_update: boolean;
    downloads_count: number;
    published_at: string | null;
    download_url: string;
};

type Props = {
    latestRelease: LatestRelease | null;
};

const formatSize = (bytes: number) => {
    if (!bytes || bytes <= 0) return '-';
    const mb = bytes / (1024 * 1024);
    return `${mb.toFixed(1)} MB`;
};

const advantages = [
    {
        icon: Volume2,
        title: 'Suara Notifikasi Custom Native',
        desc: 'Setiap status pesanan punya suara khas sendiri — tetap berbunyi meski HP terkunci atau aplikasi ditutup total.',
        color: 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20',
    },
    {
        icon: BellRing,
        title: 'Progress Notifikasi Live',
        desc: 'Pantau status pesanan langsung di notification bar Android tanpa harus bolak-balik membuka browser.',
        color: 'text-amber-500 bg-amber-500/10 border-amber-500/20',
    },
    {
        icon: RefreshCw,
        title: 'Update Tanpa Hapus & Install Ulang',
        desc: 'Saat ada versi baru, aplikasi otomatis mendeteksi dari server. Cukup unduh & perbarui — akun tetap login.',
        color: 'text-sky-500 bg-sky-500/10 border-sky-500/20',
    },
    {
        icon: Zap,
        title: 'Akses 1-Ketukan Lebih Cepat',
        desc: 'Buka langsung dari ikon Smart Canteen di layar utama HP tanpa perlu mengetik alamat website.',
        color: 'text-violet-500 bg-violet-500/10 border-violet-500/20',
    },
];

export default function DownloadAppPage({ latestRelease }: Props) {
    return (
        <>
            <Head title="Download Aplikasi Android - Smart Canteen FEB" />

            <div className="min-h-screen bg-background text-foreground">
                <div className="mx-auto max-w-2xl px-4 py-6 sm:py-10 space-y-6">
                    {/* Back link */}
                    <div className="flex items-center justify-between">
                        <Link
                            href="/"
                            className="inline-flex items-center gap-1.5 text-xs font-bold text-muted-foreground hover:text-foreground transition-colors"
                        >
                            <ArrowLeft className="h-4 w-4" />
                            <span>Kembali ke Katalog</span>
                        </Link>
                        <Badge variant="outline" className="text-[10px] font-bold gap-1">
                            <Smartphone className="h-3 w-3 text-emerald-500" />
                            Android APK
                        </Badge>
                    </div>

                    {/* Hero Download Card */}
                    <div className="rounded-3xl border border-border/80 bg-card p-6 sm:p-8 shadow-sm space-y-5">
                        <div className="flex items-start gap-4">
                            <img
                                src="/web-app-manifest-192x192.png"
                                alt="Smart Canteen FEB"
                                className="h-16 w-16 rounded-2xl border border-border/70 shadow-xs shrink-0"
                            />
                            <div className="min-w-0 flex-1 space-y-1">
                                <h1 className="text-xl sm:text-2xl font-black tracking-tight">
                                    Smart Canteen FEB
                                </h1>
                                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                                    Aplikasi resmi Android untuk mahasiswa &amp; tenant stand Kantin FEB.
                                    Dapatkan notifikasi pesanan lebih cepat &amp; update langsung dari server.
                                </p>
                            </div>
                        </div>

                        {latestRelease ? (
                            <div className="space-y-4">
                                <div className="grid grid-cols-3 gap-2 rounded-2xl bg-muted/50 border border-border/60 p-3 text-center">
                                    <div>
                                        <p className="text-[10px] text-muted-foreground uppercase font-semibold">Versi</p>
                                        <p className="text-sm font-black font-mono mt-0.5">v{latestRelease.version_name}</p>
                                    </div>
                                    <div>
                                        <p className="text-[10px] text-muted-foreground uppercase font-semibold">Ukuran</p>
                                        <p className="text-sm font-black font-mono mt-0.5">{formatSize(latestRelease.file_size)}</p>
                                    </div>
                                    <div>
                                        <p className="text-[10px] text-muted-foreground uppercase font-semibold">Unduhan</p>
                                        <p className="text-sm font-black font-mono mt-0.5">{latestRelease.downloads_count}</p>
                                    </div>
                                </div>

                                {latestRelease.release_notes && (
                                    <div className="rounded-xl border border-border/60 bg-muted/30 p-3.5 space-y-1">
                                        <p className="text-[11px] font-bold text-foreground flex items-center gap-1.5">
                                            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                                            Catatan Rilis (Build {latestRelease.version_code})
                                        </p>
                                        <p className="text-xs text-muted-foreground whitespace-pre-line leading-relaxed">
                                            {latestRelease.release_notes}
                                        </p>
                                    </div>
                                )}

                                <a href={latestRelease.download_url} className="block">
                                    <Button className="w-full h-12 rounded-2xl text-sm font-black gap-2 shadow-md">
                                        <Download className="h-4.5 w-4.5" />
                                        <span>Download APK v{latestRelease.version_name}</span>
                                    </Button>
                                </a>

                                <p className="text-[11px] text-center text-muted-foreground">
                                    Diperbarui: {latestRelease.published_at ?? '-'}
                                </p>
                            </div>
                        ) : (
                            <div className="rounded-2xl border border-dashed border-border p-6 text-center space-y-1">
                                <p className="text-sm font-bold text-foreground">File APK belum diunggah</p>
                                <p className="text-xs text-muted-foreground">
                                    Admin dapat mengunggah file rilis terbaru melalui menu <strong>Rilis Aplikasi (APK)</strong>.
                                </p>
                            </div>
                        )}
                    </div>

                    {/* Kelebihan Mobile vs Web */}
                    <div className="space-y-3">
                        <h2 className="text-sm font-black uppercase tracking-wider text-muted-foreground px-1">
                            Keunggulan Aplikasi Android vs Website
                        </h2>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {advantages.map((item) => {
                                const Icon = item.icon;
                                return (
                                    <div
                                        key={item.title}
                                        className="rounded-2xl border border-border/70 bg-card p-4 space-y-2 shadow-2xs"
                                    >
                                        <div className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border ${item.color}`}>
                                            <Icon className="h-4.5 w-4.5" />
                                        </div>
                                        <h3 className="text-sm font-bold text-foreground leading-snug">{item.title}</h3>
                                        <p className="text-xs text-muted-foreground leading-relaxed">{item.desc}</p>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Install / Update Guide */}
                    <div className="rounded-2xl border border-border/70 bg-card p-5 space-y-3">
                        <h3 className="text-sm font-bold flex items-center gap-2">
                            <ShieldCheck className="h-4 w-4 text-emerald-500" />
                            <span>Cara Install &amp; Update (Tanpa Hapus Aplikasi Lama)</span>
                        </h3>
                        <ol className="space-y-2 text-xs text-muted-foreground">
                            <li className="flex items-start gap-2">
                                <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                                <span>Klik tombol <strong>Download APK</strong> di atas untuk mengunduh file terbaru langsung dari server.</span>
                            </li>
                            <li className="flex items-start gap-2">
                                <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                                <span>Buka file APK. Jika diminta, izinkan <em>&ldquo;Install dari sumber tidak dikenal&rdquo;</em> untuk browser Anda.</span>
                            </li>
                            <li className="flex items-start gap-2">
                                <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                                <span><strong>Untuk update:</strong> cukup install langsung tanpa uninstall aplikasi lama — data &amp; login Anda tetap aman.</span>
                            </li>
                        </ol>
                    </div>
                </div>
            </div>
        </>
    );
}
