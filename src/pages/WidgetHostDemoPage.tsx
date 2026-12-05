import { useState } from 'react';
import { VeriFlowModalWidget } from '../widget/VeriFlowModalWidget';

/**
 * Clean standalone host showcase page illustrating the React VeriFlowModalWidget
 * floating over an untouched host layout without any Kraven navbar/footer.
 */
export function WidgetHostDemoPage() {
  const [open, setOpen] = useState(false);

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 p-6 sm:p-10">
      <div className="mx-auto max-w-5xl rounded-2xl border border-slate-200 bg-white p-6 sm:p-10 shadow-xs space-y-8">
        <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-5">
          <div className="h-5 w-28 rounded-full bg-slate-200" />
          <div className="flex items-center gap-3">
            <div className="h-3 w-14 rounded-full bg-slate-200" />
            <div className="h-3 w-14 rounded-full bg-slate-200" />
            <div className="h-3 w-14 rounded-full bg-slate-200" />
          </div>
        </div>

        <div className="space-y-4 py-6">
          <div className="h-4 w-48 rounded-full bg-slate-200" />
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Partner portal
          </h1>
          <p className="text-sm text-slate-600 max-w-xl">
            Use the button below to open the request form.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="inline-flex h-11 items-center justify-center rounded-xl bg-slate-900 px-6 text-sm font-semibold text-white hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Review request
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4">
          <div className="h-24 rounded-xl bg-slate-100 border border-slate-200/70" />
          <div className="h-24 rounded-xl bg-slate-100 border border-slate-200/70" />
          <div className="h-24 rounded-xl bg-slate-100 border border-slate-200/70" />
        </div>
      </div>

      <VeriFlowModalWidget
        open={open}
        onOpen={() => setOpen(true)}
        onClose={() => setOpen(false)}
        brandName="Kraven"
        maxWidth="400px"
        borderRadius="24px"
        blurIntensity={8}
        theme="light"
      />
    </div>
  );
}
