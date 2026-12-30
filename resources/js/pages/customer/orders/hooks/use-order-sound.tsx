import React, { useEffect, useRef } from 'react';
import { ChefHat, PartyPopper, CheckCircle2, Receipt } from 'lucide-react';
import { toast } from 'sonner';
import { playExtendedOrderSound } from '@/lib/browser-notifications';

export type SimpleOrderSummary = {
    id: number;
    order_number: string;
    status: string;
};

export const playCookingNotificationSound = () => {
    void playExtendedOrderSound('student_processing');
};

export const playPickupNotificationSound = () => {
    void playExtendedOrderSound('student_ready');
};

export function useOrderSound(orders: SimpleOrderSummary[]) {
    const prevStatusMapRef = useRef<Map<number, string> | null>(null);

    useEffect(() => {
        const currentMap = new Map<number, string>();
        orders.forEach((o) => currentMap.set(o.id, o.status));

        if (prevStatusMapRef.current !== null) {
            orders.forEach((o) => {
                const prevStatus = prevStatusMapRef.current?.get(o.id);
                if (prevStatus && prevStatus !== o.status) {
                    const orderNum = o.order_number ? `#${o.order_number}` : '';

                    // Push notification & suara sudah ditangani terpusat oleh FCM (fcm.ts)
                    // Di sini cukup tampilkan in-app toast agar tidak terjadi notifikasi/suara ganda.
                    if (o.status === 'paid') {
                        toast.success(`Pesanan ${orderNum} Diterima!`, {
                            icon: <Receipt className="size-5 text-emerald-500 shrink-0" />,
                            description: 'Pembayaran terkonfirmasi, menunggu stand mulai menyiapkan pesananmu.',
                            duration: 5000,
                        });
                    } else if (o.status === 'processing') {
                        toast.info(`Pesanan ${orderNum} Diterima & Sedang Dimasak!`, {
                            icon: <ChefHat className="size-5 text-amber-500 shrink-0" />,
                            description: 'Stand kantin sedang menyiapkan hidanganmu.',
                            duration: 5000,
                        });
                    } else if (o.status === 'ready') {
                        toast.success(`Pesanan ${orderNum} Sudah Siap Diambil!`, {
                            icon: <PartyPopper className="size-5 text-emerald-500 shrink-0" />,
                            description: 'Silakan tunjukkan QR Code atau nomor pesanan ke stand kantin.',
                            duration: 7000,
                        });
                    } else if (o.status === 'completed') {
                        toast.success(`Pesanan ${orderNum} Selesai!`, {
                            icon: <CheckCircle2 className="size-5 text-emerald-500 shrink-0" />,
                            description: 'Terima kasih telah memesan di Smart Canteen FEB.',
                            duration: 4000,
                        });
                    }
                }
            });
        }

        prevStatusMapRef.current = currentMap;
    }, [orders]);
}
