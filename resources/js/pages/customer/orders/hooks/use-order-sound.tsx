import React, { useEffect, useRef } from 'react';
import { ChefHat, PartyPopper, CheckCircle2, Receipt } from 'lucide-react';
import { toast } from 'sonner';
import {
    playExtendedOrderSound,
    registerNotificationServiceWorker,
    showBrowserNotification,
} from '@/lib/browser-notifications';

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
        registerNotificationServiceWorker();
    }, []);

    useEffect(() => {
        const currentMap = new Map<number, string>();
        orders.forEach((o) => currentMap.set(o.id, o.status));

        if (prevStatusMapRef.current !== null) {
            orders.forEach((o) => {
                const prevStatus = prevStatusMapRef.current?.get(o.id);
                if (prevStatus && prevStatus !== o.status) {
                    const orderNum = o.order_number ? `#${o.order_number}` : '';
                    const orderUrl = `/orders/${o.id}`;

                    if (o.status === 'paid') {
                        void playExtendedOrderSound('student_paid');
                        toast.success(`Pesanan ${orderNum} Diterima!`, {
                            icon: <Receipt className="size-5 text-emerald-500 shrink-0" />,
                            description: 'Pembayaran terkonfirmasi, menunggu stand mulai menyiapkan pesananmu.',
                            duration: 5000,
                        });
                        void showBrowserNotification({
                            title: `Pesanan ${orderNum} Diterima`,
                            body: 'Pembayaran terkonfirmasi, menunggu stand mulai menyiapkan pesananmu.',
                            tag: `student-order-${o.id}-paid`,
                            url: orderUrl,
                        });
                    } else if (o.status === 'processing') {
                        void playExtendedOrderSound('student_processing');
                        toast.info(`Pesanan ${orderNum} Diterima & Sedang Dimasak!`, {
                            icon: <ChefHat className="size-5 text-amber-500 shrink-0" />,
                            description: 'Stand kantin sedang menyiapkan hidanganmu.',
                            duration: 5000,
                        });
                        void showBrowserNotification({
                            title: `Pesanan ${orderNum} Sedang Dimasak`,
                            body: 'Stand kantin sedang menyiapkan hidanganmu.',
                            tag: `student-order-${o.id}-processing`,
                            url: orderUrl,
                        });
                    } else if (o.status === 'ready') {
                        void playExtendedOrderSound('student_ready');
                        toast.success(`Pesanan ${orderNum} Sudah Siap Diambil!`, {
                            icon: <PartyPopper className="size-5 text-emerald-500 shrink-0" />,
                            description: 'Silakan tunjukkan QR Code atau nomor pesanan ke stand kantin.',
                            duration: 7000,
                        });
                        void showBrowserNotification({
                            title: `Pesanan ${orderNum} Siap Diambil!`,
                            body: 'Silakan tunjukkan QR Code atau nomor pesanan ke stand kantin.',
                            tag: `student-order-${o.id}-ready`,
                            url: orderUrl,
                            requireInteraction: true,
                        });
                    } else if (o.status === 'completed') {
                        void playExtendedOrderSound('student_completed');
                        toast.success(`Pesanan ${orderNum} Selesai!`, {
                            icon: <CheckCircle2 className="size-5 text-emerald-500 shrink-0" />,
                            description: 'Terima kasih telah memesan di Smart Canteen FEB.',
                            duration: 4000,
                        });
                        void showBrowserNotification({
                            title: `Pesanan ${orderNum} Selesai`,
                            body: 'Terima kasih telah memesan di Smart Canteen FEB.',
                            tag: `student-order-${o.id}-completed`,
                            url: orderUrl,
                        });
                    }
                }
            });
        }

        prevStatusMapRef.current = currentMap;
    }, [orders]);
}
