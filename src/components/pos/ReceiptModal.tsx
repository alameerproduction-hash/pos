import React, { useState } from 'react';
import { Printer, X } from 'lucide-react';
import { Order, RestaurantSettings, ThermalWidth } from '../../types';
import { formatCurrency, formatDateTime } from '../../lib/format';
import { btnPrimaryClass, btnSecondaryClass } from '../ui/Primitives';

export function ReceiptModal({
  order,
  settings,
  onClose,
}: {
  order: Order | null;
  settings: RestaurantSettings;
  onClose: () => void;
}) {
  const [width, setWidth] = useState<ThermalWidth>(settings.thermalWidth || '80mm');

  if (!order) return null;

  const isA4 = width === 'a4';
  const currency = settings.currency || 'PKR';

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/70 glass-panel overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border border-black/10 dark:border-white/12 bg-white dark:bg-[#141418] shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-black/[0.08] dark:border-white/[0.08]">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-black/5 dark:bg-white/5">
            {(['80mm', '58mm', 'a4'] as ThermalWidth[]).map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => setWidth(w)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  width === w
                    ? 'bg-white dark:bg-[#1E1E24] text-[#111114] dark:text-[#E8C96A] shadow-sm'
                    : 'text-neutral-600 dark:text-neutral-400 hover:text-[#111114] dark:hover:text-white'
                }`}
              >
                {w.toUpperCase()}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => window.print()} className={btnPrimaryClass}>
              <Printer className="h-4 w-4" />
              Print Receipt
            </button>
            <button type="button" onClick={onClose} className={btnSecondaryClass} aria-label="Close receipt">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 bg-neutral-100 dark:bg-[#0B0B0D] flex justify-center">
          <div
            id="printable-receipt"
            data-width={width}
            className={`bg-white text-black shadow-lg border border-black/10 ${
              width === '80mm'
                ? 'w-[302px] p-5 text-[11px]'
                : width === '58mm'
                  ? 'w-[228px] p-3.5 text-[10px]'
                  : 'w-full max-w-[680px] p-10 text-sm'
            }`}
          >
            <div className={`${isA4 ? 'flex justify-between items-start border-b-2 border-black pb-5 mb-6' : 'text-center border-b border-dashed border-black/40 pb-3 mb-3'}`}>
              <div>
                <h2 className={`font-display font-bold tracking-wider uppercase ${isA4 ? 'text-3xl' : 'text-lg'}`}>
                  {settings.name || 'MUDASSAR KITCHEN'}
                </h2>
                {settings.address && <p className="text-neutral-700 mt-0.5">{settings.address}</p>}
                {settings.phone && <p className="text-neutral-700">Tel: {settings.phone}</p>}
              </div>
              {isA4 && (
                <div className="text-right font-mono text-xs space-y-0.5">
                  <p className="font-bold text-base">TAX INVOICE</p>
                  <p>{order.invoiceNumber}</p>
                  <p>{formatDateTime(order.createdAt, settings.timezone)}</p>
                </div>
              )}
            </div>

            <div className={`space-y-1 font-mono ${isA4 ? 'grid grid-cols-2 gap-x-8 gap-y-1 mb-6 text-xs' : 'mb-3 pb-3 border-b border-dashed border-black/40'}`}>
              {!isA4 && (
                <>
                  <div className="flex justify-between">
                    <span>Invoice</span>
                    <span className="font-semibold">{order.invoiceNumber}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Date</span>
                    <span>{formatDateTime(order.createdAt, settings.timezone)}</span>
                  </div>
                </>
              )}
              <div className="flex justify-between">
                <span>Order #</span>
                <span className="font-semibold">{order.orderNumber}</span>
              </div>
              <div className="flex justify-between">
                <span>Type</span>
                <span className="uppercase">{order.orderType.replace('_', '-')}</span>
              </div>
              {order.tableName && (
                <div className="flex justify-between">
                  <span>Table</span>
                  <span>{order.tableName}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Cashier</span>
                <span>{order.cashierName}</span>
              </div>
              {order.customerName && (
                <div className="flex justify-between">
                  <span>Customer</span>
                  <span>{order.customerName}</span>
                </div>
              )}
              {order.deliveryAddress && (
                <div className="pt-1 text-[10px] text-neutral-700 col-span-2">
                  <span className="font-semibold">Address: </span>
                  <span>{order.deliveryAddress}</span>
                </div>
              )}
            </div>

            <table className="w-full border-collapse font-mono">
              <thead>
                <tr className="border-b border-black/40 text-left">
                  <th className="py-1.5 font-semibold">Item</th>
                  <th className="py-1.5 text-center font-semibold">Qty</th>
                  <th className="py-1.5 text-right font-semibold">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/10">
                {order.items.map((item) => (
                  <tr key={item.lineId}>
                    <td className="py-1.5 pr-2">
                      <div className="font-sans font-medium">{item.name}</div>
                      {item.variantName && (
                        <div className="text-[10px] text-neutral-600">{item.variantName}</div>
                      )}
                      {item.addOns && item.addOns.length > 0 && (
                        <div className="text-[10px] text-neutral-600">
                          + {item.addOns.map((a) => a.name).join(', ')}
                        </div>
                      )}
                      {item.note && (
                        <div className="text-[10px] italic text-neutral-600">Note: {item.note}</div>
                      )}
                    </td>
                    <td className="py-1.5 text-center align-top tabular-nums">{item.quantity}</td>
                    <td className="py-1.5 text-right align-top tabular-nums whitespace-nowrap">
                      {formatCurrency(item.lineTotal, currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="mt-3 pt-3 border-t border-dashed border-black/40 space-y-1 font-mono tabular-nums">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>{formatCurrency(order.subtotal, currency)}</span>
              </div>
              {((order.itemDiscountTotal ?? 0) + (order.orderDiscount ?? 0)) > 0 && (
                <div className="flex justify-between">
                  <span>{order.discountLabel || 'Discount'}</span>
                  <span>
                    -{formatCurrency((order.itemDiscountTotal ?? 0) + (order.orderDiscount ?? 0), currency)}
                  </span>
                </div>
              )}
              {(order.serviceChargeAmount ?? 0) > 0 && (
                <div className="flex justify-between">
                  <span>Service Charge</span>
                  <span>{formatCurrency(order.serviceChargeAmount ?? 0, currency)}</span>
                </div>
              )}
              {(order.deliveryChargeAmount ?? 0) > 0 && (
                <div className="flex justify-between">
                  <span>Delivery Charge</span>
                  <span>{formatCurrency(order.deliveryChargeAmount ?? 0, currency)}</span>
                </div>
              )}
              {(order.taxAmount ?? 0) > 0 && (
                <div className="flex justify-between">
                  <span>Tax ({order.taxRate ?? 0}%)</span>
                  <span>{formatCurrency(order.taxAmount ?? 0, currency)}</span>
                </div>
              )}
              <div className={`flex justify-between font-bold border-t border-black pt-2 mt-2 ${isA4 ? 'text-lg' : 'text-sm'}`}>
                <span>GRAND TOTAL</span>
                <span>{formatCurrency(order.grandTotal, currency)}</span>
              </div>
            </div>

            {order.payments && order.payments.length > 0 && (
              <div className="mt-3 pt-2.5 border-t border-dashed border-black/40 space-y-1 font-mono tabular-nums">
                {order.payments.map((p, idx) => (
                  <div key={idx} className="flex justify-between">
                    <span className="uppercase">{p.method.replace('_', ' ')}</span>
                    <span>{formatCurrency(p.amount, currency)}</span>
                  </div>
                ))}
                {(order.cashReceived ?? 0) > 0 && (
                  <>
                    <div className="flex justify-between">
                      <span>Cash Tendered</span>
                      <span>{formatCurrency(order.cashReceived ?? 0, currency)}</span>
                    </div>
                    <div className="flex justify-between font-semibold">
                      <span>Change Due</span>
                      <span>{formatCurrency(order.changeDue ?? 0, currency)}</span>
                    </div>
                  </>
                )}
              </div>
            )}

            <div className="mt-5 pt-3 border-t border-dashed border-black/40 text-center text-neutral-700 leading-relaxed">
              <p>{settings.receiptFooter || 'Thank you for dining with MUDASSAR KITCHEN.'}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
