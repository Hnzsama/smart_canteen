<?php

namespace App\Http\Controllers;

use App\Models\AppRelease;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AppReleaseController extends Controller
{
    private function serialize(AppRelease $release): array
    {
        return [
            'id' => $release->id,
            'version_name' => $release->version_name,
            'version_code' => $release->version_code,
            'release_notes' => $release->release_notes,
            'file_size' => $release->file_size,
            'file_size_mb' => $release->file_size ? number_format($release->file_size / 1048576, 1) : null,
            'is_force_update' => $release->is_force_update,
            'is_active' => $release->is_active,
            'downloads_count' => $release->downloads_count,
            'download_url' => route('app.download.latest'),
            'created_at' => $release->created_at?->toIso8601String(),
        ];
    }

    /**
     * Public JSON endpoint for Flutter app version checking.
     */
    public function versionCheck(): JsonResponse
    {
        $latest = AppRelease::latestActive();

        if (! $latest || ! Storage::disk('public')->exists($latest->apk_path)) {
            return response()->json([
                'available' => false,
                'message' => 'Belum ada rilis APK aktif.',
            ]);
        }

        return response()->json(array_merge(
            ['available' => true],
            $this->serialize($latest),
        ));
    }

    /**
     * Public download landing page (Inertia).
     */
    public function downloadPage(): Response
    {
        $latest = AppRelease::latestActive();
        $releases = AppRelease::query()
            ->orderByDesc('version_code')
            ->take(10)
            ->get()
            ->map(fn (AppRelease $r) => $this->serialize($r))
            ->values()
            ->all();

        return Inertia::render('download-app', [
            'latest' => $latest ? $this->serialize($latest) : null,
            'releases' => $releases,
        ]);
    }

    /**
     * Stream the latest active APK from public storage.
     */
    public function downloadLatest(): StreamedResponse
    {
        $latest = AppRelease::latestActive();

        abort_unless($latest && Storage::disk('public')->exists($latest->apk_path), 404, 'File APK belum tersedia.');

        $latest->increment('downloads_count');

        $downloadName = "smart-canteen-v{$latest->version_name}.apk";

        return Storage::disk('public')->download($latest->apk_path, $downloadName, [
            'Content-Type' => 'application/vnd.android.package-archive',
        ]);
    }

    /**
     * Admin page for managing APK releases.
     */
    public function adminIndex(): Response
    {
        $releases = AppRelease::query()
            ->orderByDesc('version_code')
            ->get()
            ->map(fn (AppRelease $r) => $this->serialize($r))
            ->values()
            ->all();

        return Inertia::render('admin/app-releases', [
            'releases' => $releases,
        ]);
    }

    /**
     * Upload a new APK release.
     */
    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'version_name' => ['required', 'string', 'max:50'],
            'version_code' => ['required', 'integer', 'min:1'],
            'release_notes' => ['nullable', 'string', 'max:2000'],
            'is_force_update' => ['boolean'],
            'is_active' => ['boolean'],
            'apk_file' => ['required', 'file', 'max:204800'],
        ]);

        $file = $request->file('apk_file');
        $filename = "smart-canteen-v{$validated['version_name']}-b{$validated['version_code']}.apk";
        $path = $file->storeAs('app-releases', $filename, 'public');

        AppRelease::create([
            'version_name' => $validated['version_name'],
            'version_code' => (int) $validated['version_code'],
            'release_notes' => $validated['release_notes'] ?? null,
            'apk_path' => $path,
            'file_size' => $file->getSize(),
            'is_force_update' => (bool) ($validated['is_force_update'] ?? false),
            'is_active' => (bool) ($validated['is_active'] ?? true),
        ]);

        return back()->with('toast', [
            'type' => 'success',
            'message' => "Rilis v{$validated['version_name']} (build {$validated['version_code']}) berhasil diunggah.",
        ]);
    }

    /**
     * Delete an APK release.
     */
    public function destroy(AppRelease $appRelease): RedirectResponse
    {
        if ($appRelease->apk_path && Storage::disk('public')->exists($appRelease->apk_path)) {
            Storage::disk('public')->delete($appRelease->apk_path);
        }

        $appRelease->delete();

        return back()->with('toast', [
            'type' => 'success',
            'message' => 'Rilis APK berhasil dihapus.',
        ]);
    }
}
