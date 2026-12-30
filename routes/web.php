<?php

use App\Enums\UserRole;
use App\Http\Controllers\Admin\CategoryController;
use App\Http\Controllers\Admin\DashboardController;
use App\Http\Controllers\Admin\OrderController;
use App\Http\Controllers\Admin\PaymentSettingController;
use App\Http\Controllers\Admin\TenantController;
use App\Http\Controllers\Admin\UserController;
use App\Http\Controllers\Api\MidtransCallbackController;
use App\Http\Controllers\AppReleaseController;
use App\Http\Controllers\Auth\RegisteredTenantController;
use App\Http\Controllers\Customer\CatalogController;
use App\Http\Controllers\Customer\CheckoutController;
use App\Http\Controllers\Customer\FavoriteController;
use App\Http\Controllers\Customer\OrderController as CustomerOrderController;
use App\Http\Controllers\FcmTokenController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\PushSubscriptionController;
use App\Http\Controllers\Tenant\CategoryController as TenantCategoryController;
use App\Http\Controllers\Tenant\DashboardController as TenantDashboardController;
use App\Http\Controllers\Tenant\MenuController as TenantMenuController;
use App\Http\Controllers\Tenant\OrderController as TenantOrderController;
use App\Http\Controllers\Tenant\RatingController as TenantRatingController;
use App\Http\Controllers\Tenant\SettingsController as TenantSettingsController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::get('/', [CatalogController::class, 'index'])->name('home');
Route::post('api/midtrans/callback', [MidtransCallbackController::class, 'handleCallback'])
    ->middleware('throttle:120,1')
    ->name('midtrans.callback');

Route::get('api/app/version', [AppReleaseController::class, 'versionCheck'])
    ->middleware('throttle:60,1')
    ->name('api.app.version');
Route::get('download/app', [AppReleaseController::class, 'downloadPage'])->name('app.download');
Route::get('download/app/latest.apk', [AppReleaseController::class, 'downloadLatest'])
    ->middleware('throttle:30,1')
    ->name('app.download.latest');

Route::middleware('guest')->group(function () {
    Route::get('register/tenant', [RegisteredTenantController::class, 'create'])->name('register.tenant');
    Route::post('register/tenant', [RegisteredTenantController::class, 'store'])
        ->middleware('throttle:10,1')
        ->name('register.tenant.store');
});

Route::middleware('auth')->group(function () {
    Route::post('user/fcm-token', [FcmTokenController::class, 'updateToken'])->name('fcm-token.update');
    Route::delete('user/fcm-token', [FcmTokenController::class, 'removeToken'])->name('fcm-token.destroy');
    Route::post('user/fcm-token/test', [FcmTokenController::class, 'testNotification'])->name('fcm-token.test');
});

Route::middleware(['auth', 'verified'])->group(function () {
    // Mahasiswa / General routes
    Route::get('catalog', [CatalogController::class, 'index'])->name('catalog');
    Route::get('menu/{menu}', [CatalogController::class, 'showMenu'])->name('catalog.menu');
    Route::get('checkout', [CheckoutController::class, 'index'])->name('checkout.index');
    Route::post('checkout', [CheckoutController::class, 'store'])
        ->middleware('throttle:20,1')
        ->name('checkout.store');
    Route::get('orders/{order}/payment', [CheckoutController::class, 'payment'])->name('orders.payment');
    Route::get('orders', [CustomerOrderController::class, 'index'])->name('orders.index');
    Route::get('orders/history', [CustomerOrderController::class, 'history'])->name('orders.history');
    Route::get('orders/{order}', [CustomerOrderController::class, 'show'])->name('orders.show');
    Route::get('orders/{order}/status', [CustomerOrderController::class, 'status'])
        ->middleware('throttle:60,1')
        ->name('orders.status');
    Route::get('orders/{order}/success', [CustomerOrderController::class, 'success'])->name('orders.success');
    Route::get('favorites', [FavoriteController::class, 'index'])->name('favorites.index');
    Route::post('favorites/{menu}/toggle', [FavoriteController::class, 'toggle'])
        ->middleware('throttle:30,1')
        ->name('favorites.toggle');
    Route::post('orders/{order}/rate', [CustomerOrderController::class, 'rate'])
        ->middleware('throttle:10,1')
        ->name('orders.rate');
    Route::get('notifications/poll', [NotificationController::class, 'poll'])
        ->middleware('throttle:60,1')
        ->name('notifications.poll');
    Route::get('push/public-key', [PushSubscriptionController::class, 'publicKey'])
        ->middleware('throttle:60,1')
        ->name('push.public-key');
    Route::post('push/subscribe', [PushSubscriptionController::class, 'store'])
        ->middleware('throttle:30,1')
        ->name('push.subscribe');
    Route::delete('push/unsubscribe', [PushSubscriptionController::class, 'destroy'])
        ->middleware('throttle:30,1')
        ->name('push.unsubscribe');

    Route::get('dashboard', function (Request $request) {
        $user = $request->user();
        if ($user?->hasRole(UserRole::Admin->value)) {
            return redirect()->route('admin.dashboard');
        }
        if ($user?->hasRole(UserRole::Tenant->value)) {
            return redirect()->route('tenant.dashboard');
        }

        return redirect()->route('catalog');
    })->name('dashboard');

    // Admin routes
    Route::middleware('role:admin')->prefix('admin')->name('admin.')->group(function () {
        Route::get('dashboard', [DashboardController::class, 'index'])->name('dashboard');

        Route::get('tenants', [TenantController::class, 'index'])->name('tenants');
        Route::post('tenants', [TenantController::class, 'store'])->name('tenants.store');
        Route::put('tenants/{tenant}', [TenantController::class, 'update'])->name('tenants.update');
        Route::delete('tenants/{tenant}', [TenantController::class, 'destroy'])->name('tenants.destroy');
        Route::post('tenants/{tenant}/restore', [TenantController::class, 'restore'])->withTrashed()->name('tenants.restore');
        Route::patch('tenants/{tenant}/toggle-status', [TenantController::class, 'toggleStatus'])->name('tenants.toggle-status');

        Route::get('users', [UserController::class, 'index'])->name('users');
        Route::post('users', [UserController::class, 'store'])->name('users.store');
        Route::put('users/{user}', [UserController::class, 'update'])->name('users.update');
        Route::delete('users/{user}', [UserController::class, 'destroy'])->name('users.destroy');
        Route::post('users/{user}/restore', [UserController::class, 'restore'])->withTrashed()->name('users.restore');
        Route::patch('users/{user}/toggle-verify', [UserController::class, 'toggleVerify'])->name('users.toggle-verify');

        Route::get('categories', [CategoryController::class, 'index'])->name('categories');
        Route::post('categories', [CategoryController::class, 'store'])->name('categories.store');
        Route::put('categories/{category}', [CategoryController::class, 'update'])->name('categories.update');
        Route::delete('categories/{category}', [CategoryController::class, 'destroy'])->name('categories.destroy');

        Route::get('orders', [OrderController::class, 'index'])->name('orders');
        Route::patch('orders/{order}/status', [OrderController::class, 'updateStatus'])->name('orders.update-status');
        Route::delete('orders/{order}', [OrderController::class, 'destroy'])->name('orders.destroy');

        Route::get('payment-settings', [PaymentSettingController::class, 'index'])->name('payment-settings.index');
        Route::patch('payment-settings/methods/{paymentMethod}', [PaymentSettingController::class, 'updateMethod'])->name('payment-settings.update-method');
        Route::post('payment-settings/app-fee', [PaymentSettingController::class, 'updateAppFee'])->name('payment-settings.update-app-fee');

        Route::get('app-releases', [AppReleaseController::class, 'adminIndex'])->name('app-releases.index');
        Route::post('app-releases', [AppReleaseController::class, 'store'])->name('app-releases.store');
        Route::delete('app-releases/{appRelease}', [AppReleaseController::class, 'destroy'])->name('app-releases.destroy');
    });

    // Tenant routes
    Route::middleware('role:tenant')->prefix('tenant')->name('tenant.')->group(function () {
        Route::get('dashboard', [TenantDashboardController::class, 'index'])->name('dashboard');
        Route::get('orders', [TenantOrderController::class, 'index'])->name('orders');
        Route::patch('orders/{order}/status', [TenantOrderController::class, 'updateStatus'])->name('orders.update-status');
        Route::get('verify-payment', [TenantOrderController::class, 'verifyPaymentIndex'])->name('verify-payment');
        Route::post('orders/{order}/confirm-cash', [TenantOrderController::class, 'confirmCashPayment'])
            ->middleware('throttle:30,1')
            ->name('orders.confirm-cash');
        Route::get('menus', [TenantMenuController::class, 'index'])->name('menus');
        Route::get('menus/create', [TenantMenuController::class, 'create'])->name('menus.create');
        Route::post('menus', [TenantMenuController::class, 'store'])->name('menus.store');
        Route::post('menus/{menu}/restore', [TenantMenuController::class, 'restore'])->withTrashed()->name('menus.restore');
        Route::get('menus/{menu}/edit', [TenantMenuController::class, 'edit'])->name('menus.edit');
        Route::put('menus/{menu}', [TenantMenuController::class, 'update'])->name('menus.update');
        Route::patch('menus/{menu}/toggle-availability', [TenantMenuController::class, 'toggleAvailability'])->name('menus.toggle-availability');
        Route::patch('menus/{menu}/toggle-recommendation', [TenantMenuController::class, 'toggleRecommendation'])->name('menus.toggle-recommendation');
        Route::delete('menus/{menu}', [TenantMenuController::class, 'destroy'])->name('menus.destroy');
        Route::get('categories', [TenantCategoryController::class, 'index'])->name('categories');
        Route::post('categories', [TenantCategoryController::class, 'store'])->name('categories.store');
        Route::put('categories/{category}', [TenantCategoryController::class, 'update'])->name('categories.update');
        Route::delete('categories/{category}', [TenantCategoryController::class, 'destroy'])->name('categories.destroy');

        Route::get('settings', [TenantSettingsController::class, 'edit'])->name('settings');
        Route::post('settings', [TenantSettingsController::class, 'update'])->name('settings.update');
        Route::post('settings/toggle-open', [TenantSettingsController::class, 'toggleOpen'])->name('settings.toggle-open');

        Route::get('ratings', [TenantRatingController::class, 'index'])->name('ratings');
    });
});

require __DIR__.'/settings.php';

Route::get('docs', function () {
    $html = file_get_contents(base_path('docs/index.html'));
    if ($html !== false && ! str_contains($html, '<base ')) {
        $html = preg_replace('/<head([^>]*)>/i', '<head$1><base href="/docs/">', $html, 1) ?? $html;
    }

    return response($html ?: '', 200, [
        'Content-Type' => 'text/html; charset=utf-8',
    ]);
})->name('docs.index');

Route::get('docs/{path}', function (string $path) {
    $docsRoot = realpath(base_path('docs'));
    $fullPath = realpath($docsRoot.DIRECTORY_SEPARATOR.$path);

    if (! $docsRoot || ! $fullPath || ! str_starts_with($fullPath, $docsRoot.DIRECTORY_SEPARATOR) || ! is_file($fullPath)) {
        abort(404);
    }

    $ext = strtolower(pathinfo($fullPath, PATHINFO_EXTENSION));
    $mime = match ($ext) {
        'html' => 'text/html; charset=utf-8',
        'md' => 'text/markdown; charset=utf-8',
        'css' => 'text/css; charset=utf-8',
        'js' => 'application/javascript; charset=utf-8',
        'json' => 'application/json; charset=utf-8',
        'svg' => 'image/svg+xml',
        'png' => 'image/png',
        'jpg', 'jpeg' => 'image/jpeg',
        default => mime_content_type($fullPath) ?: 'application/octet-stream',
    };

    return response()->file($fullPath, ['Content-Type' => $mime]);
})->where('path', '.*')->name('docs.show');

Route::get('{tenant:slug}', [CatalogController::class, 'showTenant'])->name('catalog.tenant');
