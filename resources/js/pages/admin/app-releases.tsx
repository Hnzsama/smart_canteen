import { useState, type FormEvent } from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import { Copy, Download, ExternalLink, Smartphone, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type ReleaseItem = {
    id: number;
    version_name: string;
    version_code: number;
    release_notes: string | null;
    file_size: number;
    is_force_update: boolean;
    is_active: boolean;
    downloads_count: number;
    created_at: string | null;
    download_url: string;
};

type Props = {
    releases: ReleaseItem[];
};

const formatSize = (bytes: number) => {
    if (!bytes || bytes <= 0) return '-';
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

export default function AdminAppReleases({ releases }: Props) {
    const [deletingId, setDeletingId] = useState<number | null>(null);
    const { data, setData, post, processing, errors, reset } = useForm<{
        version_name: string;
        version_code: string;
        release_notes: string;
        is_force_update: boolean;
        apk: File | null;
    }>({
        version_name: '',
        version_code: String((releases[0]?.version_code ?? 0) + 1),
        release_notes: '',
        is_force_update: false,
        apk: null,
    });

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        post('/admin/app-releases', {
            forceFormData: true,
            onSuccess: () => {
                reset('version_name', 'release_notes', 'apk', 'is_force_update');
                toast.success('Rilis APK berhasil diunggah.');
            },
        });
    };

    const handleDelete = (id: number) => {
        if (!window.confirm('Hapus rilis APK ini?')) return;
        setDeletingId(id);
        router.delete(`/admin/app-releases/${id}`, {
            onFinish: () => setDeletingId(null),
        });
    };

    const copyDownloadLink = () => {
        const url = `${window.location.origin}/download/app`;
        void navigator.clipboard.writeText(url);
        toast.success('Link halaman download disalin.');
    };

    return (
        <>
            <Head title="Rilis Aplikasi (APK) - Admin Smart Canteen" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-border/50 pb-4">
                    <div className="flex items-start gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 shrink-0">
                            <Smartphone className="h-5 w-5" />
                        </div>
                        <div>
                            <h1 className="text-lg sm:text-xl font-black tracking-tight">Rilis Aplikasi Android (APK)</h1>
                            <p className="text-xs text-muted-foreground">
                                Upload APK baru langsung ke server. Aplikasi Android otomatis mengecek versi lewat <code>/api/app/version</code>.
                            </p>
                        </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <Button variant="outline" size="sm" onClick={copyDownloadLink} className="gap-1.5 text-xs">
                            <Copy className="h-3.5 w-3.5" />
                            <span>Salin Link Download</span>
                        </Button>
                        <a href="/download/app" target="_blank" rel="noreferrer">
                            <Button size="sm" variant="secondary" className="gap-1.5 text-xs">
                                <ExternalLink className="h-3.5 w-3.5" />
                                <span>Lihat Halaman</span>
                            </Button>
                        </a>
                    </div>
                </div>

                {/* Upload Form */}
                <form onSubmit={handleSubmit} className="rounded-xl border border-border/70 bg-card p-4 sm:p-6 space-y-4 shadow-xs">
                    <h2 className="text-sm font-bold flex items-center gap-2">
                        <Upload className="h-4 w-4 text-primary" />
                        <span>Upload Versi APK Baru</span>
                    </h2>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                            <Label htmlFor="version_name" className="text-xs font-semibold">Nama Versi (cth: 1.0.1)</Label>
                            <Input
                                id="version_name"
                                placeholder="1.0.1"
                                value={data.version_name}
                                onChange={(e) => setData('version_name', e.target.value)}
                                required
                            />
                            {errors.version_name && <p className="text-xs text-destructive">{errors.version_name}</p>}
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="version_code" className="text-xs font-semibold">Build Code (integer, harus naik)</Label>
                            <Input
                                id="version_code"
                                type="number"
                                min={1}
                                value={data.version_code}
                                onChange={(e) => setData('version_code', e.target.value)}
                                required
                            />
                            {errors.version_code && <p className="text-xs text-destructive">{errors.version_code}</p>}
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="release_notes" className="text-xs font-semibold">Catatan Perubahan (Release Notes)</Label>
                        <textarea
                            id="release_notes"
                            rows={3}
                            placeholder="- Perbaikan notifikasi pembayaran&#10;- Tampilan antrean mobile lebih cepat"
                            value={data.release_notes}
                            onChange={(e) => setData('release_notes', e.target.value)}
                            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                        />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                        <div className="space-y-1.5">
                            <Label htmlFor="apk" className="text-xs font-semibold">File APK (.apk, maks 150 MB)</Label>
                            <Input
                                id="apk"
                                type="file"
                                accept=".apk"
                                onChange={(e) => setData('apk', e.target.files?.[0] ?? null)}
                                required
                            />
                            {errors.apk && <p className="text-xs text-destructive">{errors.apk}</p>}
                        </div>

                        <label className="flex items-center gap-2 text-xs font-medium cursor-pointer pb-2">
                            <input
                                type="checkbox"
                                checked={data.is_force_update}
                                onChange={(e) => setData('is_force_update', e.target.checked)}
                                className="h-4 w-4 rounded border-border"
                            />
                            <span>Wajibkan update (Force Update)</span>
                        </label>
                    </div>

                    <Button type="submit" disabled={processing} className="w-full sm:w-auto gap-2 font-bold">
                        <Upload className="h-4 w-4" />
                        <span>{processing ? 'Mengunggah...' : 'Publish Rilis APK'}</span>
                    </Button>
                </form>

                {/* History List */}
                <div className="rounded-xl border border-border/70 bg-card p-4 sm:p-5 space-y-3 shadow-xs">
                    <h2 className="text-sm font-bold">Daftar Versi Tersimpan ({releases.length})</h2>
                    {releases.length === 0 ? (
                        <p className="text-xs text-muted-foreground py-6 text-center">Belum ada file APK yang diunggah.</p>
                    ) : (
                        <div className="divide-y divide-border/50">
                            {releases.map((r, idx) => (
                                <div key={r.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3">
                                    <div className="space-y-1 min-w-0">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="font-mono font-black text-sm">v{r.version_name}</span>
                                            <Badge variant="outline" className="text-[10px] font-mono">Build {r.version_code}</Badge>
                                            {idx === 0 && <Badge className="text-[10px] bg-emerald-600 text-white">Terbaru</Badge>}
                                            {r.is_force_update && <Badge variant="destructive" className="text-[10px]">Force Update</Badge>}
                                        </div>
                                        {r.release_notes && (
                                            <p className="text-xs text-muted-foreground line-clamp-2">{r.release_notes}</p>
                                        )}
                                        <p className="text-[11px] text-muted-foreground font-mono">
                                            {formatSize(r.file_size)} • {r.downloads_count} unduhan • {r.created_at}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-2 shrink-0">
                                        {idx === 0 && (
                                            <a href={r.download_url}>
                                                <Button variant="outline" size="sm" className="gap-1.5 text-xs">
                                                    <Download className="h-3.5 w-3.5" />
                                                    <span>Download</span>
                                                </Button>
                                            </a>
                                        )}
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            disabled={deletingId === r.id}
                                            onClick={() => handleDelete(r.id)}
                                            className="text-destructive hover:text-destructive"
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </Button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </>
    );
}

AdminAppReleases.layout = {
    breadcrumbs: [
        { title: 'Admin Dashboard', href: '/admin/dashboard' },
        { title: 'Rilis Aplikasi (APK)', href: '/admin/app-releases' },
    ],
};
